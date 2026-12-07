import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import '@/styles/report-announcement.css';

export function ReportAnnouncement({
  space,
  name,
  score,
  change,
}: {
  space: string;
  name: string;
  score: number;
  change: number;
}) {
  return (
    <Link
      className="reportAnnouncement"
      href={`/spaces/${encodeURIComponent(space)}/reports/week4`}
    >
      <span className="announcementNew">NEW</span>
      <b className="announcementTitle">{name} 유저 반응 보고서가 도착했어요</b>
      <span className="announcementWeek">11월 4주</span>
      <span className="announcementMetrics">
        <span className="announcementMetric">
          추천
          <span className="announcementMeter" aria-hidden="true">
            <i style={{ width: `${score}%` }} />
          </span>
          <b>{score}%</b>
        </span>
        <span className="announcementMetric">
          지난주 대비
          <b className={change < 0 ? 'announcementDown' : 'announcementUp'}>
            {change < 0 ? '▼' : '▲'} {Math.abs(change)}%p
          </b>
        </span>
        <span className="announcementMetric">
          주목할 속성 <b>최적화 · 버그</b>
        </span>
      </span>
      <ChevronRight
        size={16}
        className="announcementArrow"
        aria-hidden="true"
      />
    </Link>
  );
}
