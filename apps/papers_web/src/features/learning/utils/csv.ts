// 기획서 v8 "CSV 저장" 규칙.
// DEFAULT: 파일명 learning_logs_YYYYMMDD_HHmm.csv, UTF-8 BOM, 첫 줄 헤더, 아래 열 순서.
export const csvColumns = [
  'log_id',
  'event_time',
  'user_id',
  'content_id',
  'event_name',
  'progress_status',
  'score',
  'schema_version',
  'batch_id',
  'device_os',
] as const;
export type CsvColumn = (typeof csvColumns)[number];
export type LearningLogRow = Record<CsvColumn, string | number | null>;

const BOM = '﻿';
const pad = (value: number) => String(value).padStart(2, '0');

export function csvFileName(now: Date) {
  return `learning_logs_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}.csv`;
}

const escapeCell = (value: string | number | null) => {
  if (value === null || value === undefined) return '';
  const raw = String(value);
  // Treat externally supplied text as data when opened by spreadsheet software.
  const text =
    typeof value === 'string' && /^[\s]*[=+@-]/.test(raw) ? "'" + raw : raw;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** 헤더 포함 CSV 문자열. score가 없는 행은 빈 칸으로 둔다. */
export function buildCsv(rows: readonly LearningLogRow[]) {
  const lines = [
    csvColumns.join(','),
    ...rows.map((row) =>
      csvColumns.map((key) => escapeCell(row[key])).join(','),
    ),
  ];
  return BOM + lines.join('\r\n') + '\r\n';
}
