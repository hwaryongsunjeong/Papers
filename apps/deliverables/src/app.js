const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const { pages, apis } = DATA,
  article = $("article"),
  base = "https://github.com/hwaryongsunjeong/Papers/blob/main/";
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const operations = Object.entries(apis).flatMap(([file, spec]) =>
  Object.entries(spec.paths).flatMap(([path, group]) =>
    Object.entries(group).map(([method, op]) => ({
      file,
      spec,
      path,
      method: method.toUpperCase(),
      op,
    })),
  ),
);
const files = Object.keys(apis);
const label = (f) =>
  f.split(".")[0] + " · " + (f.includes("internal") ? "내부" : "공개");
let seq = 0,
  current,
  anchors = [],
  timer;
mermaid.initialize({
  startOnLoad: false,
  securityLevel: "strict",
  theme: "base",
  themeVariables: {
    fontFamily: "system-ui",
    primaryColor: "#fbf1f2",
    primaryTextColor: "#252328",
    primaryBorderColor: "#ac5365",
    lineColor: "#88757b",
    secondaryColor: "#f8f5ed",
    tertiaryColor: "#e5f4ef",
  },
});
function save(data, name) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(
    new Blob([data], { type: "application/octet-stream" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function feedback(text) {
  $("#notice").textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#notice").textContent = ""), 2000);
}
function codeBox(pre) {
  const box = document.createElement("div");
  box.className = "codebox";
  pre.replaceWith(box);
  const copy = document.createElement("button");
  copy.textContent = "복사";
  copy.className = "copy";
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(pre.textContent);
      feedback("복사했습니다");
    } catch {
      const range = document.createRange();
      range.selectNodeContents(pre);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      feedback("선택한 내용을 복사해 주세요");
    }
  };
  box.append(pre, copy);
}
const viewer = $("#zoom"),
  stage = $("#stage"),
  canvas = $("#canvas");
let scale = 1,
  x = 0,
  y = 0,
  drag = null;
function draw() {
  canvas.style.transform =
    "translate(" + x + "px," + y + "px) scale(" + scale + ")";
  $("#scale").textContent = Math.round(scale * 100) + "%";
  $("#minus").disabled = scale <= 0.25;
  $("#plus").disabled = scale >= 12;
}
function fit() {
  scale = 1;
  x = y = 0;
  draw();
}
function magnify(factor, cx = 0, cy = 0) {
  const next = Math.max(0.25, Math.min(12, scale * factor));
  x = cx + ((x - cx) * next) / scale;
  y = cy + ((y - cy) * next) / scale;
  scale = next;
  draw();
}
$("#fit").onclick = fit;
$("#minus").onclick = () => magnify(1 / 1.25);
$("#plus").onclick = () => magnify(1.25);
$("#closeZoom").onclick = () => viewer.close();
viewer.onclose = () => {
  canvas.replaceChildren();
  drag = null;
};
viewer.onkeydown = (e) => {
  if (["+", "=", "-", "0"].includes(e.key)) {
    e.preventDefault();
    if (e.key === "0") fit();
    else magnify(e.key === "-" ? 0.8 : 1.25);
  }
};
stage.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    const r = stage.getBoundingClientRect();
    magnify(
      Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.002),
      e.clientX - r.left - r.width / 2,
      e.clientY - r.top - r.height / 2,
    );
  },
  { passive: false },
);
stage.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  stage.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX - x, y: e.clientY - y };
};
stage.onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return;
  x = e.clientX - drag.x;
  y = e.clientY - drag.y;
  draw();
};
stage.onlostpointercapture = () => {
  drag = null;
};
function makeExpandable(fig) {
  const media = fig.querySelector("svg,img");
  if (!media) return;
  fig.classList.add("diagram");
  const button = document.createElement("button");
  button.className = "expand";
  button.title = "확대 보기";
  button.setAttribute("aria-label", "확대 보기");
  button.innerHTML =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M3 3l6 6m12-6-6 6M3 21l6-6m12 6-6-6"/></svg>';
  fig.append(button);
  fig.onclick = (e) => {
    if (e.target.closest("a")) return;
    canvas.classList.toggle("map", fig.classList.contains("map"));
    canvas.replaceChildren(media.cloneNode(true));
    fit();
    viewer.showModal();
  };
}
async function diagram(pre) {
  const id = "chart" + ++seq;
  try {
    const { svg } = await mermaid.render(id, pre.textContent);
    if (!pre.isConnected) return;
    const fig = document.createElement("div");
    fig.innerHTML = svg;
    makeExpandable(fig);
    pre.replaceWith(fig);
  } catch {
    $("#d" + id)?.remove();
    codeBox(pre);
  }
}
function apiList() {
  const root = $("#operations");
  root.innerHTML =
    '<div class="filters"><select aria-label="서비스"><option value="">전체 서비스</option>' +
    files
      .map((f) => '<option value="' + f + '">' + label(f) + "</option>")
      .join("") +
    '</select><select aria-label="메서드"><option value="">모든 메서드</option>' +
    [...new Set(operations.map((x) => x.method))]
      .map((m) => "<option>" + m + "</option>")
      .join("") +
    '</select><input type="search" aria-label="API 필터" placeholder="경로 또는 기능 검색"></div><p role="status"></p><div id="rows"></div><h3>OpenAPI JSON 내려받기</h3><div class="actions"></div>';
  const [service, method, q] = root.querySelectorAll("select,input");
  files.forEach((file) => {
    const b = document.createElement("button");
    b.textContent = label(file);
    b.onclick = () => save(JSON.stringify(apis[file], null, 2), file);
    root.querySelector(".actions").append(b);
  });
  function filter() {
    const rows = operations.filter(
      (x) =>
        (!service.value || service.value === x.file) &&
        (!method.value || x.method === method.value) &&
        [x.path, x.method, x.op.description, x.op.summary, label(x.file)]
          .join(" ")
          .toLowerCase()
          .includes(q.value.trim().toLowerCase()),
    );
    root.querySelector("p").textContent =
      rows.length +
      " / " +
      operations.length +
      "개 작업 · 공개 API와 내부 API를 구분해 사용하세요.";
    $("#rows").innerHTML = rows
      .map(
        ({ file, path, method, op }) =>
          '<details class="op"><summary><span class="method ' +
          method +
          '">' +
          method +
          "</span><code>" +
          esc(path) +
          "</code><span>" +
          esc(op.summary) +
          "<small>" +
          label(file) +
          " · " +
          esc((op.description || "권한 조건 펼쳐 보기").split(".")[0]) +
          "</small></span></summary></details>",
      )
      .join("");
    all("details.op").forEach(
      (el, i) =>
        (el.ontoggle = () => {
          if (!el.open || el.children.length > 1) return;
          const { spec, op } = rows[i],
            div = document.createElement("div");
          const refs = new Map();
          function scan(obj) {
            if (!obj || typeof obj !== "object") return;
            if (obj.$ref?.startsWith("#/") && !refs.has(obj.$ref)) {
              const value = obj.$ref
                .slice(2)
                .split("/")
                .reduce((a, k) => a?.[k], spec);
              refs.set(obj.$ref, value);
              scan(value);
            }
            Object.values(obj).forEach(scan);
          }
          scan(op);
          const block = (name, value) =>
            "<details><summary>" +
            esc(name) +
            "</summary><pre>" +
            esc(JSON.stringify(value, null, 2)) +
            "</pre></details>";
          div.innerHTML =
            "<p>" +
            esc(op.description || op.summary) +
            "</p><strong>인증</strong> " +
            esc(
              (op.security ?? spec.security ?? [])
                .map((v) => Object.keys(v).join(" + "))
                .join(" / ") || "별도 보안 스키마 없음",
            ) +
            block("파라미터와 요청 본문", {
              parameters: op.parameters || [],
              requestBody: op.requestBody || null,
            }) +
            block(
              "응답 · " + Object.keys(op.responses).join(" / "),
              op.responses,
            ) +
            [...refs].map(([key, v]) => block(key, v)).join("") +
            block("작업 원문", op);
          el.append(div);
          div.querySelectorAll("pre").forEach(codeBox);
        }),
    );
  }
  root.querySelector(".filters").oninput = filter;
  filter();
}
function menu(open) {
  $("#sidebar").classList.toggle("open", open);
  $("#menu").setAttribute("aria-expanded", open);
}
$("#menu").onclick = () => menu(!$("#sidebar").classList.contains("open"));
const tracks = {
  풀스택: [
    ["requirements", "서비스 요구사항 정의서"],
    ["repository", "서비스 코드 저장소"],
    ["api", "API 명세서"],

    ["current-spec", "설계와 운영"],
  ],
  보안: pages
    .filter((p) => p.track === "보안")
    .map((p) => [p.key, p.tab ?? p.title]),
  인프라: [
    ["infra-code", "코드 저장소"],
    ["infra-grafana", "Grafana 대시보드"],
    ["infra-incidents", "운영 및 장애 대응 보고서"],
    ["architecture", "아키텍처"],
    ["platform", "기반 구축"],
    ["cluster", "EKS"],
    ["edge", "네트워크"],
    ["data", "데이터"],
    ["operations", "배포와 관측"],
    ["recovery", "재해 복구"],
  ],
  "계약 명세": pages
    .filter((p) => p.track === "계약 명세")
    .map((p) => [p.key, p.title]),
};
function navigation(page) {
  const track = page.track;
  const group = pages.filter((item) => item.track === track);
  const tab = (id, title, active) =>
    "<a " +
    (active ? 'aria-current="page" ' : "") +
    'href="#' +
    id +
    '">' +
    esc(title) +
    "</a>";
  $("#tracks").innerHTML = Object.entries(tracks)
    .map(([title, list]) => tab(list[0][0], title, track === title))
    .join("");
  const design = document.createElement("a");
  design.href =
    location.protocol === "file:" ||
    ["localhost", "127.0.0.1"].includes(location.hostname)
      ? "http://127.0.0.1:6006/"
      : "/storybook/";
  design.target = "_blank";
  design.rel = "noopener noreferrer";
  design.textContent = "디자인 시스템 ↗";
  $("#tracks").append(design);
  const active =
    page.group === "구현 상세와 운영 기준" ? "current-spec" : page.key;
  $("#sections").innerHTML = tracks[track]
    .map(([id, title]) => tab(id, title, id === active))
    .join("");
  $("#tracks [aria-current]")?.scrollIntoView({
    block: "nearest",
    inline: "nearest",
  });
  $("#sections [aria-current]")?.scrollIntoView({
    block: "nearest",
    inline: "nearest",
  });
  $("#sidebar").innerHTML = group
    .map(
      (p, i) =>
        (group[i - 1]?.group !== p.group ? "<b>" + esc(p.group) + "</b>" : "") +
        '<a href="#' +
        p.key +
        '"><i>' +
        String(i + 1).padStart(2, "0") +
        "</i>" +
        esc(p.title) +
        "</a>",
    )
    .join("");
  menu(false);
  return group;
}
$("#sidebar").onclick = () => menu(false);
$("#main").onclick = () => menu(false);
$("#print").onclick = () => window.print();
$("#up").onclick = (e) => {
  e.preventDefault();
  history.replaceState(null, "", "#" + current.key);
  window.scrollTo({
    top: 0,
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
};
function scrollActive() {
  $("#up").hidden = window.scrollY < 300;
  const pos =
    anchors.filter((a) => a.getBoundingClientRect().top < 140).at(-1) ||
    anchors[0];
  all("#toc a").forEach((a, i) =>
    a.classList.toggle("active", anchors[i] === pos),
  );
}
function route() {
  const [key, target] = location.hash.slice(1).split("/");
  const p = pages.find((x) => x.key === key) || pages[0];
  if (current !== p) {
    current = p;
    document.title = p.title + " · Papers";
    const siblings = navigation(p);
    const i = siblings.indexOf(p);
    const old = p.group === "계약 명세";
    $("#meta").innerHTML =
      p.track +
      (old ? "" : "　/　" + p.group) +
      "　/　" +
      String(i + 1).padStart(2, "0") +
      "<span>" +
      (old ? "2026.12.15 · 계약 기준" : esc(p.date ?? "2026.12.22")) +
      "</span>";
    article.innerHTML = DOMPurify.sanitize(
      p.key === "source-overview" ? p.body : marked.parse(p.body),
      { FORBID_TAGS: ["style", "form", "iframe"], FORBID_ATTR: ["style"] },
    );
    all("article img").forEach((img) => {
      const data = DATA.screens[img.getAttribute("src")];
      if (!data) return;
      const ext = img.getAttribute("src").split(".").pop();
      img.src =
        "data:image/" + (ext === "jpg" ? "jpeg" : ext) + ";base64," + data;
      if (ext === "webp") return;
      const fig = document.createElement("span");
      img.replaceWith(fig);
      fig.append(img);
      makeExpandable(fig);
    });
    all("article .map").forEach(makeExpandable);
    if (p.track === "보안" || p.key === "infra-incidents") {
      const button = document.createElement("button");
      button.textContent = "보고서 MD 저장";
      button.onclick = () => save(p.body, p.path.split("/").at(-1));
      $("#meta").append(button);
    }
    if (old) {
      const note = document.createElement("div");
      note.className = "note";
      note.innerHTML =
        '서비스 간 합의한 계약의 12월 15일 기록입니다. 이후 변경은 <a href="#api">현재 API 명세서</a>에서 확인하세요. <button>계약 명세 HTML 저장</button>';
      note.querySelector("button").onclick = () =>
        save(
          Uint8Array.from(atob(DATA.original), (c) => c.charCodeAt(0)),
          "Papers 계약 명세.html",
        );
      if (p.key !== "source-overview") {
        const md = document.createElement("button");
        md.textContent = "이 문서 MD 저장";
        md.onclick = () => save(p.body, p.key + ".md");
        note.append(" ", md);
      }
      article.prepend(note);
    }
    all("article a[href]").forEach((a) => {
      const h = a.getAttribute("href");
      if (
        ["infra-code", "infra-grafana"].includes(p.key) &&
        h.startsWith("https://")
      ) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      } else if (h.startsWith("#")) {
        if (old && pages.some((d) => d.key === "source-" + h.slice(1)))
          a.href = "#source-" + h.slice(1);
        else if (!pages.some((d) => d.key === h.slice(1)))
          a.dataset.anchor = h.slice(1);
      } else if (!/^[a-z]+:/i.test(h)) {
        const link = new URL(h, base + (p.linkBase ?? p.path));
        const resolved = decodeURI(link.href.split("#")[0]);
        const linked = pages.find(
          (x) =>
            x.path &&
            !["requirements", "repository", "api"].includes(x.key) &&
            (base + x.path === resolved ||
              (x.track === "보안" &&
                base +
                  "tracks/security/docs/reports/" +
                  x.path.split("/").at(-1) ===
                  resolved)),
        );
        a.href = linked ? "#" + linked.key : link.href;
      }
    });
    all("article table").forEach((t) => {
      const box = document.createElement("div");
      box.className = "scroll";
      t.replaceWith(box);
      box.append(t);
    });
    all("article pre").forEach((pre) =>
      pre.querySelector(".language-mermaid") ? diagram(pre) : codeBox(pre),
    );
    if (p.key === "api") apiList();
    anchors = all("article h2");
    if (!anchors.length) anchors = all("article h3");
    $("#toc").innerHTML = anchors
      .map((a, i) => {
        a.id = "section" + i;
        return (
          '<a href="#' + p.key + "/" + i + '">' + esc(a.textContent) + "</a>"
        );
      })
      .join("");
    $("#jump").innerHTML =
      '<option value="">이 페이지에서 이동</option>' +
      anchors
        .map(
          (a, i) =>
            '<option value="' + i + '">' + esc(a.textContent) + "</option>",
        )
        .join("");
    $("#jump").hidden = !anchors.length;
    $("#jump").onchange = (e) => {
      if (e.target.value !== "") location.hash = p.key + "/" + e.target.value;
    };
    all("article a[data-anchor]").forEach((a) => {
      const n = anchors.findIndex(
        (el) =>
          el.textContent
            .toLowerCase()
            .replace(/[^\p{L}\p{N}\s-]/gu, "")
            .replace(/\s+/g, "-") === decodeURIComponent(a.dataset.anchor),
      );
      a.href = "#" + p.key + (n >= 0 ? "/" + n : "");
    });
    all("nav a").forEach((a) =>
      a.classList.toggle("active", a.hash === "#" + p.key),
    );
    $("nav a.active").scrollIntoView({ block: "nearest" });
    $("footer").innerHTML = [siblings[i - 1], siblings[i + 1]]
      .map((x, i) =>
        x
          ? '<a href="#' +
            x.key +
            '">' +
            (i ? "" : "← ") +
            esc(x.title) +
            (i ? " →" : "") +
            "</a>"
          : "<span></span>",
      )
      .join("");
  }
  $("#jump").value = target ?? "";
  if (target !== undefined && anchors[target]) anchors[target].scrollIntoView();
  else window.scrollTo(0, 0);
  scrollActive();
}
const index = pages.flatMap((p) => {
  let n = -1;
  const body =
    p.key === "source-overview"
      ? new DOMParser().parseFromString(p.body, "text/html").body.textContent
      : p.body;
  return body
    .split(/(?=^## )/m)
    .map((s) => ({ p, n: s.startsWith("## ") ? ++n : -1, s }));
});
function search() {
  const term = $("#query").value.trim().toLowerCase();
  const results = [];
  if (term)
    for (const op of operations) {
      const s = [op.method, op.path, op.op.summary, op.op.description].join(
        " ",
      );
      if (s.toLowerCase().includes(term))
        results.push({
          href: "#api/1",
          title: op.method + " " + op.path,
          s: op.op.summary,
          filter: op.path,
        });
    }
  for (const { p, n, s } of index) {
    const pos = s.toLowerCase().indexOf(term);
    if (!term && n >= 0) continue;
    if (pos === -1 && !p.title.toLowerCase().includes(term)) continue;
    results.push({
      href: "#" + p.key + (n >= 0 ? "/" + n : ""),
      title: p.track + " · " + p.group + " · " + p.title,
      s: s.slice(Math.max(0, pos - 38), Math.max(0, pos) + 100),
    });
  }
  $("#matches").innerHTML =
    results
      .map(
        (r) =>
          '<a href="' +
          r.href +
          '">' +
          esc(r.title) +
          "<small>" +
          esc(r.s) +
          "</small></a>",
      )
      .join("") || "해당하는 문서가 없습니다.";
  all("#matches a").forEach(
    (a, i) =>
      (a.onclick = (e) => {
        e.preventDefault();
        $("#finder").close();
        location.hash = results[i].href;
        route();
        if (results[i].filter) {
          const q = $("#operations input");
          all("#operations select").forEach((s) => (s.value = ""));
          q.value = results[i].filter;
          q.dispatchEvent(new Event("input", { bubbles: true }));
          const row = all(".op").find(
            (x) =>
              x.querySelector("code").textContent === q.value &&
              results[i].title.startsWith(
                x.querySelector(".method").textContent,
              ),
          );
          if (row) row.open = true;
        }
      }),
  );
}
$("#query").oninput = search;
$("#search").onclick = () => {
  $("#finder").showModal();
  $("#query").value = "";
  search();
  $("#query").focus();
};
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    $("#search").click();
  }
  if (e.key === "Escape") menu(false);
  if (e.key === "Enter" && e.target === $("#query")) $("#matches a")?.click();
});
window.addEventListener("hashchange", route);
window.addEventListener("scroll", scrollActive, { passive: true });
route();
