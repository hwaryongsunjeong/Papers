-- Quiz details switch atomically with the aggregate generation used by reports.
ALTER TABLE document_learning_period ADD COLUMN report_ready BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE document_learning_quiz_rollup (
 period_kind VARCHAR(10) NOT NULL, user_id VARCHAR(20) NOT NULL, log_id CHAR(36) NOT NULL,
 title VARCHAR(200) NOT NULL, track_title VARCHAR(200) NOT NULL,
 submitted_at DATETIME(3) NOT NULL, score INT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 PRIMARY KEY(period_kind,user_id,log_id), CHECK(score IS NULL OR score BETWEEN 0 AND 100)
);
-- No document FK: the claim is inserted before the document in the same transaction.
CREATE TABLE document_report_request (
 actor_user_id CHAR(36) NOT NULL, request_id CHAR(36) NOT NULL,
 request_hash CHAR(64) NOT NULL, document_id CHAR(36) NOT NULL,
 kind VARCHAR(20) NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 PRIMARY KEY(actor_user_id,request_id), UNIQUE(document_id),
 CHECK(kind IN ('lms_summary','lms_parent'))
);
