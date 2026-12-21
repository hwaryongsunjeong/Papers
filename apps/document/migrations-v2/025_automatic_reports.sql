-- Durable receipts survive completion. Remove the aggregate snapshot on either terminal state.
CREATE TABLE document_automatic_report (
 id CHAR(36) PRIMARY KEY,
 actor_user_id CHAR(36) NOT NULL,
 request_id CHAR(36) NOT NULL,
 request_hash CHAR(64) NOT NULL,
 kind VARCHAR(20) NOT NULL,
 state VARCHAR(10) NOT NULL DEFAULT 'queued',
 snapshot JSON NULL,
 attempts INT UNSIGNED NOT NULL DEFAULT 0,
 available_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 error_code VARCHAR(32) NULL,
 document_id CHAR(36) NULL,
 UNIQUE(actor_user_id,request_id), UNIQUE(document_id),
 INDEX automatic_pending(state,available_at,created_at),
 CHECK(kind IN ('lms_course','lms_summary','lms_parent')),
 CHECK((state='confirmed' AND document_id IS NOT NULL AND snapshot IS NULL AND error_code IS NULL)
    OR (state='failed' AND document_id IS NULL AND snapshot IS NULL AND error_code IS NOT NULL)
    OR (state IN ('queued','running') AND document_id IS NULL AND snapshot IS NOT NULL AND error_code IS NULL))
);
