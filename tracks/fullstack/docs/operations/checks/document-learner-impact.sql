-- Document database only. Also count orphaned copies when the reference is missing.
WITH target AS (
  SELECT @learner_id AS uid WHERE @learner_id IS NOT NULL AND CHAR_LENGTH(TRIM(@learner_id)) BETWEEN 1 AND 20
)
SELECT /*+ MAX_EXECUTION_TIME(5000) */
  (SELECT COUNT(*) FROM document_lms_reference WHERE entity_kind = 'learner' AND entity_id = BINARY t.uid) AS learner_references,
  (SELECT COUNT(*) FROM document_learning_log WHERE user_id = BINARY t.uid) AS learning_logs,
  (SELECT COUNT(*) FROM document_learning_log g JOIN document_learning_detail d ON d.log_id = g.log_id WHERE g.user_id = BINARY t.uid) AS details,
  (SELECT COUNT(*) FROM document_lms_review WHERE user_id = BINARY t.uid) AS reviews,
  (SELECT COUNT(*) FROM document_learning_user_rollup WHERE user_id = BINARY t.uid) AS user_rollups,
  (SELECT COUNT(*) FROM document_learning_progress_rollup WHERE user_id = BINARY t.uid) AS progress_rollups,
  (SELECT COUNT(*) FROM document_learning_quiz_rollup WHERE user_id = BINARY t.uid) AS quiz_rollups,
  (SELECT COUNT(*) FROM document_learning_track_completion WHERE user_id = BINARY t.uid) AS completions,
  (SELECT COUNT(*) FROM document WHERE kind = 'lms_parent' AND report_data->>'$.data.learner.user_id' = BINARY t.uid) AS parent_reports,
  (SELECT COUNT(*) FROM document WHERE kind = 'lms_summary' AND JSON_CONTAINS(report_data, JSON_OBJECT('user_id',t.uid), '$.data.learners')) AS summary_reports,
  (SELECT COUNT(*) FROM document_automatic_report
   WHERE state IN ('queued','running') AND kind = 'lms_parent'
     AND snapshot->>'$.data.learner.user_id' = BINARY t.uid) AS pending_parent_snapshots,
  (SELECT COUNT(*) FROM document_automatic_report
   WHERE state IN ('queued','running') AND kind = 'lms_summary'
     AND JSON_CONTAINS(snapshot, JSON_OBJECT('user_id',t.uid), '$.data.learners')) AS pending_summary_snapshots,
  (SELECT COUNT(*) FROM document_parent_mail WHERE learner_user_id = BINARY t.uid) AS mail_requests,
  (SELECT COUNT(*) FROM document_parent_mail WHERE learner_user_id = BINARY t.uid AND status IN ('queued','scheduled','processing')) AS active_mail_requests
FROM target t;
