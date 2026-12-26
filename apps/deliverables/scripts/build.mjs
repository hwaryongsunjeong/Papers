import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
const app = fileURLToPath(new URL("../", import.meta.url));
const root = resolve(app, "../.."),
  folder = "tracks/fullstack/docs/deliverables";
const read = (path) => readFileSync(resolve(root, path), "utf8");
const asset = (path) => read(folder + "/" + path);
const pages = [];
const add = (key, title, body, group, path = "", track = "풀스택") =>
  pages.push({ key, title, body, group, path, track });
const readme = read("README.md");
const original = asset("inputs/contracts.html");
const contract = JSON.parse(
  original.match(/id="docs">([\s\S]*?)<\/script>/)[1],
);
const overview = original
  .split('id="overview" hidden>')[1]
  .split('<div class="page spec" id="specview"')[0]
  .trim()
  .replace(/<\/div>$/, "");
for (const [key, title] of [
  ["requirements", "서비스 요구사항 정의서"],
  ["repository", "서비스 코드 저장소"],
  ["api", "API 명세서"],
]) {
  const text = asset(key + ".md")
    .replace("{{setup}}", () =>
      readme
        .slice(readme.indexOf("~~~sh"), readme.indexOf("## 역할별 시연"))
        .trim(),
    )
    .replace("{{demo}}", () =>
      readme.split("## 역할별 시연")[1].split("## 상태 확인")[0].trim(),
    );
  add(key, title, text, "서비스 구현", "README.md");
}
add(
  "source-overview",
  "서비스 지도와 결정 사항",
  overview,
  "계약 명세",
  "",
  "계약 명세",
);
for (const item of contract)
  add("source-" + item.key, item.label, item.md, "계약 명세", "", "계약 명세");
for (const [key, title, path] of [
  ["current-spec", "SPEC", "docs/SPEC.md"],
  ["current-plan", "기획서 v8", "docs/product/Papers_기획서_v8.md"],
  ["current-db", "DB 설계서", "docs/product/db-schema-v8.md"],
  ["root", "README", "README.md"],
  ["environment", "환경 변수", ".env.example"],
  ["swagger", "Swagger UI", "contracts/openapi/README.md"],
  ["rules-current", "공통 규칙", "contracts/common-rules.md"],
  ...Object.entries({
    identity: "Identity",
    document: "Document",
    lms: "LMS",
    ailab: "AI Lab",
    omoki: "오목이",
    events: "이벤트",
  }).map(([id, t]) => [id + "-current", t, "contracts/specs/" + id + ".md"]),
  ["mail", "학부모 메일", "apps/document/PARENT_MAIL_API.md"],
  ["reports", "학습 보고서", "apps/document/LEARNING_REPORTS.md"],
]) {
  const body = read(path);
  add(
    key,
    title,
    key === "environment"
      ? "# 환경 변수 예시\n\n~~~sh\n" + body + "\n~~~"
      : body,
    "구현 상세와 운영 기준",
    path,
  );
}
for (const { key, title, file, tab, date, linkBase } of JSON.parse(
  asset("security/index.json"),
)) {
  if (!/^[a-z0-9-]+$/.test(key) || !/^[^/\\]+\.md$/.test(file))
    throw new Error("보안 보고서 키 또는 파일명 오류: " + key);
  const path = folder + "/security/" + file;
  pages.push({
    key,
    title,
    tab,
    date,
    path,
    linkBase: linkBase ?? "tracks/security/docs/reports/",
    body: read(path),
    group: "보안 검증",
    track: "보안",
  });
}
for (const [key, title, file] of [
  ["infra-code", "인프라 코드 저장소", "repository.md"],
  ["infra-grafana", "Grafana 모니터링 대시보드", "grafana.md"],
  [
    "infra-incidents",
    "인프라 운영 및 장애 대응 보고서",
    "operations-and-incident-report.md",
  ],
]) {
  const path = folder + "/infra/" + file;
  add(key, title, read(path), "인프라 산출물", path, "인프라");
}
for (const [key, title, file, group] of [
  ["architecture", "인프라 아키텍처", "architecture-v8", "설계와 구축"],
  [
    "platform",
    "클라우드 기반 구축",
    "stage2-verification-report",
    "설계와 구축",
  ],
  [
    "cluster",
    "EKS 기동과 복구",
    "stage3-4-recovery-report",
    "클러스터와 네트워크",
  ],
  [
    "edge",
    "외부 진입점과 Istio",
    "stage5-edge-istio-report",
    "클러스터와 네트워크",
  ],
  [
    "data",
    "데이터 · 시크릿 · Qdrant",
    "stage6-data-eso-qdrant-report",
    "데이터와 서비스",
  ],
  [
    "operations",
    "서비스 배포 · 관측 · AI",
    "stage7-8-services-observability-ai-report",
    "데이터와 서비스",
  ],
  [
    "gpu-architecture",
    "GPU와 LLM 추론 아키텍처",
    "gpu-llm-architecture",
    "데이터와 서비스",
  ],
  ["recovery", "재해 복구와 RTO · RPO", "dr-rto-rpo-report", "운영 연속성"],
  [
    "load-test",
    "부하 테스트와 오토스케일링",
    "load-test-autoscaling-report",
    "운영 연속성",
  ],
  [
    "resilience-experiments",
    "장애 격리와 성능 튜닝 실험",
    "resilience-and-tuning-experiments",
    "운영 연속성",
  ],
  [
    "infra-cost",
    "AWS 비용 절감 보고서",
    "presentation/cost",
    "운영 연속성",
  ],
  [
    "infra-automation",
    "인프라 자동화와 운영 공유",
    "presentation/automation",
    "운영 연속성",
  ],
]) {
  const path = "tracks/infra/docs/" + file + ".md";
  add(key, title, read(path), group, path, "인프라");
}
if (new Set(pages.map((p) => p.key)).size !== pages.length)
  throw new Error("산출물 문서 키가 중복됩니다.");
const moduleFile = (path) => read("apps/deliverables/node_modules/" + path);
const notices = [
  "marked/LICENSE.md",
  "dompurify/LICENSE",
  "dompurify/LICENSE-MPL",
  "mermaid/LICENSE",
].map((f) => "## " + f + "\n\n~~~text\n" + moduleFile(f) + "\n~~~");
add(
  "licenses",
  "오픈소스 고지",
  "# 오픈소스 고지\n\n" + notices.join("\n"),
  "부록",
);
const apis = Object.fromEntries(
  [
    "identity.v2",
    "document.v2",
    "lms.v1",
    "identity.internal.v2",
    "document.internal.v2",
    "lms.internal.v1",
  ].map((name) => [
    name + ".json",
    JSON.parse(read("contracts/openapi/" + name + ".json")),
  ]),
);
const screens = Object.fromEntries(
  readdirSync(resolve(root, folder, "screens"))
    .filter((f) => f.endsWith(".png"))
    .map((f) => [
      "screens/" + f,
      readFileSync(resolve(root, folder, "screens", f)).toString("base64"),
    ]),
);
for (const image of [
  "omok-profile.webp",
  "product/board.jpg",
  "product/review.jpg",
  "product/report.jpg",
]) {
  const path = "apps/papers_web/public/images/" + image;
  if (readme.includes(path))
    screens[path] = readFileSync(resolve(root, path)).toString("base64");
}
const data = {
  screens,
  pages,
  apis,
  original: Buffer.from(original).toString("base64"),
  sha: createHash("sha256").update(original).digest("hex"),
};
const wrap = (code) =>
  "<script>" + code.replace(/<\/script/gi, "<\\/script") + "</script>";
const libs = [
  "marked/lib/marked.umd.js",
  "dompurify/dist/purify.min.js",
  "mermaid/dist/mermaid.min.js",
]
  .map((f) => wrap(moduleFile(f)))
  .join("");
const logo = readFileSync(
  resolve(app, "../papers_web/public/images/papers-logo-mark.png"),
).toString("base64");
const template = (name) => readFileSync(resolve(app, "src", name), "utf8");
const out = template("index.html")
  .replace("/*CSS*/", () => template("style.css"))
  .replace("LOGO_DATA", logo)
  .replace(
    "<!--APP-->",
    () =>
      libs +
      wrap("const DATA=" + JSON.stringify(data).replaceAll("<", "\\u003c")) +
      wrap(template("app.js")),
  );
mkdirSync(resolve(app, "dist"), { recursive: true });
writeFileSync(resolve(app, "dist/index.html"), out);
console.log("Papers /deliverables", pages.length, "pages", data.sha);
