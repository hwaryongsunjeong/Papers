-- Public edit version = event version minus analysis-only revisions.
ALTER TABLE course_review
 ADD COLUMN analysis_revisions INT UNSIGNED NOT NULL DEFAULT 0,
 ADD COLUMN analysis_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
 ADD COLUMN analysis_due_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 ADD COLUMN analysis_status VARCHAR(12) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(analysis,'$.status'))) STORED,
 ADD INDEX review_analysis_queue (analysis_status,analysis_due_at,review_id);
