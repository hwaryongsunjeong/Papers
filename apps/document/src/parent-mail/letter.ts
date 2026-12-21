import { learningDates } from '../reports/parent-layout.js';
import type { MailInput } from './runtime.js';

// No learner identifiers, marks, remote images or tracking links in the message.
export function parentLetter(period: MailInput['period']) {
  const dates = period ? learningDates(period) : '';
  const suffix = dates ? '_' + dates.slice(-10).replaceAll('.', '-') : '';
  const filename = '에듀페이퍼스_학습리포트' + suffix + '.pdf';
  const subject = '[에듀페이퍼스] 자녀의 학습 리포트를 보내드립니다';
  const intro =
    '학부모님, 안녕하세요. 자녀가 어떤 강좌를 공부했고 얼마나 진도를 나갔는지 정리했습니다.';
  const guide =
    '이 메일에 첨부된 PDF를 열어 강좌별 진도와 퀴즈 결과를 확인해 주세요.';
  const privacy =
    '자녀의 학습 정보가 담겨 있습니다. 잘못 받으셨다면 첨부파일을 열지 말고 메일을 삭제해 주세요.';
  const text = [
    intro,
    dates && '학습 기간  ' + dates,
    guide,
    filename,
    '에듀페이퍼스 드림',
    privacy,
  ]
    .filter(Boolean)
    .join('\r\n\r\n');
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>@media(max-width:480px){.pad{padding:24px 20px!important}.headline{font-size:24px!important}.outer{padding:12px 6px!important}}</style></head>
<body style="margin:0;background:#f6f3f3;color:#30262b;font-family:Apple SD Gothic Neo,Malgun Gothic,Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f6f3f3"><tr><td class="outer" align="center" style="padding:36px 14px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="width:100%;max-width:580px;border-radius:18px;border:1px solid #ece3e5">
<tr><td class="pad" style="padding:32px 40px 24px">
<table role="presentation" cellspacing="0" cellpadding="0"><tr>
<td width="11" height="22" bgcolor="#a22346" style="border-radius:2px 5px 0 2px"></td><td width="2"></td><td width="11" bgcolor="#cc4260" style="border-radius:5px 2px 2px 0"></td>
<td style="padding-left:9px;font-size:19px;font-weight:bold;letter-spacing:-1px;color:#30262b">에듀페이퍼스</td></tr></table></td></tr>
<tr><td class="pad" bgcolor="#fff0f2" style="padding:30px 40px;background:#fff0f2">
<div style="font-size:13px;color:#962041;font-weight:bold;letter-spacing:1px">학습 리포트</div>
<h1 class="headline" style="font-size:29px;letter-spacing:-1px;line-height:1.4;margin:9px 0 0;color:#411e2b;word-break:keep-all">자녀의 학습 소식을<br>전해 드립니다.</h1>
${dates ? `<div style="margin-top:18px;color:#70444f;font-size:14px;line-height:1.6">학습 기간 &nbsp; ${dates}</div>` : ''}
</td></tr>
<tr><td class="pad" style="padding:28px 40px 34px;font-size:16px;line-height:1.85;word-break:keep-all;color:#3b3235">
<p style="margin:0 0 12px">${intro}</p><p style="margin:0 0 22px">${guide}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e9dfe2;border-radius:10px"><tr>
<td width="44" style="padding:15px 10px 15px 16px"><div style="background:#a22346;color:#fff;border-radius:5px;font-size:12px;text-align:center;line-height:32px;font-weight:bold">PDF</div></td>
<td style="padding:15px 12px 15px 0;font-size:14px;line-height:1.6;font-weight:bold;word-break:keep-all;color:#412a32">에듀페이퍼스 학습 리포트<br><span style="font-size:12px;color:#72656b;font-weight:normal">첨부파일 1개${dates ? ' · ' + dates.slice(-10) + ' 기준' : ''}</span></td></tr></table>
<p style="margin:24px 0 0;font-size:15px">에듀페이퍼스 드림</p></td></tr>
<tr><td class="pad" style="padding:20px 40px;border-top:1px solid #eee6e9;color:#72656b;font-size:12px;line-height:1.75;word-break:keep-all">${privacy}</td></tr>
</table></td></tr></table></body></html>`;
  return { html, text, subject, filename };
}
