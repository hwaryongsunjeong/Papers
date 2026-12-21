import type { LearningReportData } from '@papers/schemas';

type Data = Extract<LearningReportData, { kind: 'lms_parent' }>['data'];
function date(iso: string, offset = 0) {
  return new Date(Date.parse(iso) + 9 * 3600000 + offset)
    .toISOString()
    .slice(0, 10)
    .replaceAll('-', '.');
}
export function learningDates(period: Data['period']) {
  return date(period.from) + ' – ' + date(period.to, -1);
}
const mark =
  '<svg width="28" height="28" viewBox="0 0 36 36" aria-hidden="true"><path d="M2 6L17 11V33L2 27Z" fill="#a22346"/><path d="M19 11L34 6V27L19 33Z" fill="#cc4260"/><path d="M18 9L7 4L21 1L30 4Z" fill="#f18b70"/></svg>';

export function parentHtml(data: Data, escape: (s: string) => string) {
  const { learner: l, quizzes, generated_at, period, narrative } = data;
  const done = l.progress.filter((t) => t.completed).length;
  const next =
    l.progress.find((t) => !t.completed && t.progress > 0) ??
    l.progress.find((t) => !t.completed);
  // Match the parent-report review threshold used in the learning dashboard.
  const review = quizzes.find((q) => q.score !== null && q.score < 70);
  const praise = done
    ? `강좌 ${done}개를 완강했습니다. 끝까지 공부한 노력을 칭찬해 주세요. `
    : '';
  const prompt = review
    ? `‘${escape(review.title)}’ 퀴즈에서 어려웠던 문제를 함께 다시 풀어 보세요.`
    : next
      ? `‘${escape(next.title)}’ 강좌를 ${next.progress ? '이어서 볼' : '시작할'} 시간을 자녀와 함께 정해 보세요.`
      : '가장 기억에 남은 내용을 자녀가 직접 설명해 볼 수 있도록 질문해 주세요.';
  const metrics = [
    ['수강 강좌', l.progress.length, '개'],
    ['영상 시청', l.video_views, '개'],
    ['퀴즈 응시', l.quiz_attempts, '회'],
    ['퀴즈 평균', l.average_score, '점'],
  ] as const;
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>에듀페이퍼스 학습 리포트</title><style>
@page{size:A4;margin:16mm 16mm 17mm;@bottom-right{content:counter(page)" / "counter(pages);font:9pt sans-serif;color:#706568}}
*{box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}
body{margin:0;background:white;color:#282127;font:10pt/1.6 "Noto Sans CJK KR","Apple SD Gothic Neo",sans-serif;word-break:keep-all;overflow-wrap:anywhere}
header,footer,.brand,.stats,h2,.row{display:flex;align-items:center}
header,footer,h2{justify-content:space-between}
header{padding-bottom:12px;border-bottom:2px solid #a22346}
.brand{gap:7px;font-size:14pt;letter-spacing:-.05em}
small,footer,.period,th,.track{color:#6e6267;font-size:9pt;font-weight:400}
h1{font-size:23pt;line-height:1.35;letter-spacing:-.05em;margin:25px 0 5px}
h1 span,h2 em,.score{color:#962041}
.stats{padding:19px 0;margin:20px 0 14px;background:#fcf2f3;border-radius:12px;text-align:center}
.stats div{width:25%;border-left:1px solid #ead9dd}.stats div:first-child{border:0}
.stats b{font-size:18pt;line-height:1.25;margin-right:3px}.stats small{display:block;margin-bottom:5px}
p{margin:0}h2{font-size:13pt;margin:25px 0 0;padding-bottom:9px;border-bottom:1.5px solid #59484e;break-after:avoid}
h2 em{font-size:10pt;font-style:normal;margin-right:9px}
.row{gap:14px}.row,.empty,td{padding:10px 0;border-bottom:1px solid #eee7e9}
.row strong{flex:1;min-width:0}.row span{width:52px;text-align:right;font-size:9pt}
.row b{width:46px;text-align:right}.bar{width:32%;border-radius:6px;background:#eee9ea;height:8px}
.bar i{display:block;height:100%;background:#a22346;border-radius:6px}
table{border-collapse:collapse;width:100%;table-layout:fixed;text-align:left;font-size:10pt}
th{padding:6px 0;border-bottom:1px solid #e6dce0}td{padding-right:10px}
th:last-child,td:last-child{text-align:right;padding-right:0}.track{display:block}
aside{margin:22px 0 0;background:#fff6ee;border-left:3px solid #ee8b6e;padding:14px 18px}
aside b{display:block;margin-bottom:5px;color:#883044}
footer{margin-top:22px;border-top:1px solid #eadfe2;padding-top:10px;font-size:8pt}
.row,tr,.closing,.stats,.intro{break-inside:avoid}
table.dense td{padding-top:6px;padding-bottom:6px}
thead{display:table-header-group}
</style></head><body>
<div class="intro"><header><strong class="brand">${mark}에듀페이퍼스</strong><small>발행일　${date(generated_at)}</small></header>
<h1><span>${escape(l.name)}</span>의 학습 리포트</h1>
<div class="period">학습 기간　${learningDates(period)}</div>
<div class="stats">${metrics.map(([label, value, unit]) => `<div><small>${label}</small><b>${value ?? '—'}</b>${value === null ? '' : unit}</div>`).join('')}</div>
<p>${escape(narrative)}</p></div>
<h2><span><em>01</em>강좌별 진도</span><small>완강 ${done} / ${l.progress.length}개</small></h2>
${l.progress.map((t) => `<div class="row"><strong>${escape(t.title)}</strong><div class="bar"><i style="width:${Math.min(100, Math.max(0, t.progress))}%"></i></div><b>${t.progress}%</b><span>${t.completed ? '완강' : t.progress ? '학습 중' : '시작 전'}</span></div>`).join('') || '<p class="empty">이 기간에 기록된 강좌가 없습니다.</p>'}
<h2><span><em>02</em>퀴즈 기록</span><small>재응시 포함</small></h2>
${quizzes.length ? `<table class="${quizzes.length > 8 ? 'dense' : ''}"><thead><tr><th>퀴즈 · 강좌</th><th style="width:108px">응시일</th><th style="width:76px">점수</th></tr></thead><tbody>${quizzes.map((q) => `<tr><td><strong>${escape(q.title)}</strong><span class="track">${escape(q.track_title)}</span></td><td>${date(q.submitted_at)}</td><td class="score"><b>${q.score === null ? '점수 없음' : q.score + '점'}</b></td></tr>`).join('')}</tbody></table>` : '<p class="empty">이 기간에 응시한 퀴즈가 없습니다.</p>'}
<div class="closing"><aside><b>가정에서 함께해 주세요</b>${praise}${prompt}</aside>
<footer>에듀페이퍼스　·　모든 날짜는 한국 시간 기준입니다.<span>개인정보가 포함된 자료입니다.</span></footer></div>
</body></html>`;
}
