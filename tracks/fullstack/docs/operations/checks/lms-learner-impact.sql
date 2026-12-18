-- Run in the LMS database with @learner_id set in this session.
-- This is a partial inventory, not proof of erasure. No row for unknown IDs.
SELECT /*+ MAX_EXECUTION_TIME(5000) */
  (SELECT COUNT(*) FROM guardian_consent WHERE user_id = l.user_id) AS consent,
  (SELECT COUNT(*) FROM guardian_consent_history WHERE user_id = l.user_id) AS consent_history,
  (SELECT COUNT(*) FROM enrollment WHERE user_id = l.user_id) AS enrollments,
  (SELECT COUNT(*) FROM completion WHERE user_id = l.user_id) AS completions,
  (SELECT COUNT(*) FROM content_progress WHERE user_id = l.user_id) AS progress_rows,
  (SELECT COUNT(*) FROM learning_log WHERE user_id = l.user_id) AS learning_logs,
  (SELECT COUNT(*) FROM learning_log g JOIN quiz_response q ON q.log_id = g.log_id WHERE g.user_id = l.user_id) AS quiz_answers,
  (SELECT COUNT(*) FROM course_review WHERE user_id = l.user_id) AS reviews,
  (SELECT COUNT(*) FROM review_request WHERE user_id = l.user_id) AS review_requests,
  (SELECT COUNT(*) FROM course_review WHERE user_id = l.user_id AND analysis_status = 'pending') AS pending_reviews,
  (SELECT COUNT(*) FROM lms_outbox o LEFT JOIN learning_log g ON g.log_id = o.log_id
   WHERE g.user_id = l.user_id OR BINARY o.payload->>'$.user_id' = BINARY l.user_id
      OR BINARY o.payload->>'$.data.user_id' = BINARY l.user_id) AS outbox_rows
FROM learner l
WHERE l.user_id = @learner_id AND BINARY l.user_id = BINARY @learner_id;
