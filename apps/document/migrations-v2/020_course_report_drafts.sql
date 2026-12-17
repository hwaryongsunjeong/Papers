-- Separate durable receipts from expiring preview content. Receipt preserves ownership/idempotency.
CREATE TABLE document_course_report_receipt (
 id CHAR(36) PRIMARY KEY,
 actor_user_id CHAR(36) NOT NULL,
 reuse_key CHAR(64) NULL,
 expires_at DATETIME(3) NOT NULL,
 document_id CHAR(36) NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE(reuse_key), UNIQUE(document_id), INDEX(expires_at)
);
CREATE TABLE document_course_report_draft (
 id CHAR(36) PRIMARY KEY,
 title VARCHAR(120) NOT NULL,
 report_data JSON NOT NULL,
 body_blocks JSON NOT NULL,
 generator_model VARCHAR(50) NULL,
 sentence_generated_at DATETIME(3) NOT NULL,
 FOREIGN KEY(id) REFERENCES document_course_report_receipt(id)
);
ALTER TABLE document ADD COLUMN source_course_draft_id CHAR(36) NULL,
 ADD UNIQUE KEY document_course_draft(source_course_draft_id);
