import type { UploadReport } from '@papers/schemas';
import { Textarea } from '@/components/ui';

export function UploadReportEditor({
  report,
  onChange,
  disabled,
}: {
  report: UploadReport;
  onChange: (value: UploadReport) => void;
  disabled: boolean;
}) {
  return (
    <fieldset
      disabled={disabled}
      className="m-0 grid min-w-0 gap-4 border-0 p-0"
    >
      <label className="grid gap-2 font-semibold">
        핵심 요약
        <Textarea
          required
          maxLength={500}
          rows={4}
          className="font-normal leading-6"
          value={report.summary}
          onChange={(event) =>
            onChange({ ...report, summary: event.target.value })
          }
        />
      </label>
      {report.findings.map((item, index) => (
        <div className="grid min-w-0 gap-2" key={`${index}-${item.quote}`}>
          <label className="grid gap-2 font-semibold">
            주요 내용 {index + 1}
            <Textarea
              required
              maxLength={300}
              rows={2}
              className="min-h-16 font-normal leading-6"
              value={item.detail}
              onChange={(event) =>
                onChange({
                  ...report,
                  findings: report.findings.map((value, i) =>
                    i === index
                      ? { ...value, detail: event.target.value }
                      : value,
                  ),
                })
              }
            />
          </label>
          <div className="border-l-2 border-solid border-primary/40 border-y-0 border-r-0 pl-3 text-xs leading-5 text-muted-foreground [overflow-wrap:anywhere]">
            <span className="mr-2 font-semibold text-foreground">
              원문 근거
            </span>
            {item.quote}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
