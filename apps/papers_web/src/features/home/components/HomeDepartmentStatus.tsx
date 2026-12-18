'use client';
import Link from 'next/link';
import {
  ArrowUpRight,
  ChartNoAxesCombined,
  FlaskConical,
  Mail,
} from 'lucide-react';
import type { DepartmentDocument } from '@/features/department/schemas/board';
import { departmentStatus } from '../utils/departmentStatus';

// 홈의 다른 문서 목록과 같은 MM.DD 형식
const shortDate = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
};

function Tile({
  label,
  value,
  hint,
}: {
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <div className="min-w-0 rounded-lg bg-white p-3">
      <p className="m-0 truncate text-[11px] text-muted-foreground">{label}</p>
      <p className="m-0 mt-1 text-xl font-semibold tabular-nums">
        {value}
        <span className="ml-0.5 text-xs font-normal text-muted-foreground">
          건
        </span>
      </p>
      {hint && (
        <p className="m-0 mt-1 truncate text-[11px] text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

/** 홈 우측 위젯: 부서 고유 업무(서비스팀 학습 로그, LAB팀 AI LAB)의 현재 상태 */
export function HomeDepartmentStatus({
  department,
  documents,
}: {
  department: 'service' | 'lab';
  documents: DepartmentDocument[];
}) {
  const status = departmentStatus(department, documents);
  const service = status.department === 'service';
  return (
    <section
      aria-labelledby="department-status-title"
      className="rounded-xl bg-[#f7f7f9] p-5"
    >
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2
          id="department-status-title"
          className="m-0 text-base font-semibold"
        >
          부서 업무 현황
        </h2>
        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-[#5e5b69]">
          {service ? (
            <ChartNoAxesCombined size={12} />
          ) : (
            <FlaskConical size={12} />
          )}
          {service ? '서비스팀' : 'LAB팀'}
        </span>
      </header>

      {status.department === 'service' ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Tile label="학습 로그 통합본" value={status.summaries} />
            <Tile
              label="학부모용 리포트"
              value={status.parentReports}
              hint={`확정 ${status.parentConfirmed}건`}
            />
          </div>
          {status.latest && (
            <Link
              href={`/documents/${status.latest.id}`}
              className="mt-2 flex items-center gap-2 rounded-lg bg-white px-3 py-2.5 text-xs text-foreground no-underline transition-colors hover:bg-white/70"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] text-muted-foreground">
                  최근 통합본 · {shortDate(status.latest.updatedAt)}
                </span>
                <strong className="mt-1 block truncate font-medium">
                  {status.latest.title}
                </strong>
              </span>
              <ArrowUpRight size={13} className="shrink-0" />
            </Link>
          )}
          <p className="m-0 mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
            <Mail size={12} className="mt-0.5 shrink-0" />
            학부모 메일 발송 현황은 아직 볼 수 없어요.
          </p>
          <Link
            href="/departments/service/learning-logs/students"
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary no-underline"
          >
            학생 로그 보기
            <ArrowUpRight size={13} />
          </Link>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Tile label="AI LAB 보고서" value={status.reports} />
            <Tile label="검토 중" value={status.reviewing} />
          </div>
          {status.latest && (
            <Link
              href={`/documents/${status.latest.id}`}
              className="mt-2 block rounded-lg bg-white px-3 py-3 text-xs text-foreground no-underline transition-colors hover:bg-white/70"
            >
              <span className="flex items-center gap-2">
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] text-muted-foreground">
                    최근 보고서 · {shortDate(status.latest.updatedAt)}
                  </span>
                  <strong className="mt-1 block truncate font-medium">
                    {status.latest.title}
                  </strong>
                </span>
                <ArrowUpRight size={13} className="shrink-0" />
              </span>
              {status.ranking.length > 0 && (
                <span
                  className="mt-3 grid gap-1.5"
                  aria-label="모델별 기본 정확도"
                >
                  {status.ranking.map((m, i) => (
                    <span key={m.name} className="flex items-center gap-2">
                      <span className="w-12 shrink-0 truncate text-[11px] font-medium">
                        {m.name}
                      </span>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#f0eff3]">
                        <span
                          className={`block h-full rounded-full ${i === 0 ? 'bg-primary' : 'bg-[#c9c4cf]'}`}
                          style={{ width: `${m.accuracy}%` }}
                        />
                      </span>
                      <span className="w-8 shrink-0 text-right text-[11px] tabular-nums">
                        {m.accuracy}%
                      </span>
                    </span>
                  ))}
                </span>
              )}
            </Link>
          )}
          <Link
            href="/ai-lab"
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary no-underline"
          >
            새 모델 비교 시작
            <ArrowUpRight size={13} />
          </Link>
        </>
      )}
    </section>
  );
}
