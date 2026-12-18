-- Document 024. Completed jobs leave this table. A zero count is not evidence of success.
SELECT /*+ MAX_EXECUTION_TIME(5000) */
  COUNT(IF(state='queued',1,NULL)) AS queued,
  COUNT(IF(state='running',1,NULL)) AS running,
  COUNT(IF(state='failed',1,NULL)) AS failed,
  COUNT(IF(state='queued' AND available_at <= UTC_TIMESTAMP(3),1,NULL)) AS ready,
  COUNT(IF(state='running' AND available_at <= UTC_TIMESTAMP(3),1,NULL)) AS expired_leases,
  MAX(IF(state='queued' AND available_at <= UTC_TIMESTAMP(3),
         TIMESTAMPDIFF(SECOND,available_at,UTC_TIMESTAMP(3)),NULL)) AS oldest_overdue_seconds
FROM document_course_report_job j
JOIN document_course_report_receipt r ON r.id = j.id
WHERE r.expires_at > UTC_TIMESTAMP(3) AND r.document_id IS NULL;
