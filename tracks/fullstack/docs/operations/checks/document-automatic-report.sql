-- Document 025. Active jobs of all ages and outcomes updated during the last hour.
SELECT /*+ MAX_EXECUTION_TIME(5000) */
  kinds.kind,
  COUNT(IF(j.state='queued',1,NULL)) AS queued,
  COUNT(IF(j.state='running',1,NULL)) AS running,
  COUNT(IF(j.state='queued' AND j.attempts>0,1,NULL)) AS retrying,
  COUNT(IF(j.state='running' AND j.available_at<=UTC_TIMESTAMP(3),1,NULL)) AS expired_leases,
  MAX(IF(j.state='queued' AND j.available_at<=UTC_TIMESTAMP(3),
         TIMESTAMPDIFF(SECOND,j.available_at,UTC_TIMESTAMP(3)),NULL)) AS oldest_due_seconds,
  COUNT(IF(j.state='confirmed',1,NULL)) AS confirmed_1h,
  COUNT(IF(j.state='failed',1,NULL)) AS failed_1h,
  COUNT(IF(j.error_code='FORBIDDEN',1,NULL)) AS forbidden_1h,
  COUNT(IF(j.error_code='REPORT_TOO_LARGE',1,NULL)) AS too_large_1h,
  COUNT(IF(j.error_code='GENERATION_FAILED',1,NULL)) AS generation_failed_1h
FROM (SELECT 'lms_course' AS kind UNION ALL SELECT 'lms_summary' UNION ALL SELECT 'lms_parent') kinds
LEFT JOIN document_automatic_report j
  ON j.kind=kinds.kind AND (j.state IN ('queued','running')
      OR j.updated_at>=UTC_TIMESTAMP(3)-INTERVAL 1 HOUR)
GROUP BY kinds.kind;
