CREATE TABLE document (
 id CHAR(36) PRIMARY KEY,
 dept_key VARCHAR(20) NOT NULL,
 kind VARCHAR(20) NOT NULL DEFAULT 'general',
 status VARCHAR(10) NOT NULL DEFAULT 'draft',
 title VARCHAR(120) NOT NULL,
 body_blocks JSON NULL,
 body_text MEDIUMTEXT NULL,
 priority VARCHAR(10) NULL,
 reviewer_user_id CHAR(36) NULL,
 reviewer_name VARCHAR(40) NULL,
 template_id BIGINT UNSIGNED NULL,
 author_user_id CHAR(36) NOT NULL,
 author_name VARCHAR(40) NOT NULL,
 confirmer_user_id CHAR(36) NULL,
 confirmer_name VARCHAR(40) NULL,
 confirmed_at DATETIME(3) NULL,
 rejection_reason VARCHAR(2000) NULL,
 version INT NOT NULL DEFAULT 1,
 report_data JSON NULL,
 deleted_at DATETIME(3) NULL,
 deleted_by CHAR(36) NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 INDEX document_department_status (dept_key,status,deleted_at),
 INDEX document_updated (updated_at,id),
 CHECK (dept_key IN ('service','lab')),
 CHECK (kind IN ('general','lms_summary','lms_parent','lms_course','lab_report')),
 CHECK (status IN ('draft','review','confirmed','rejected')),
 CHECK (priority IS NULL OR priority IN ('high','normal','low')),
 CHECK (version > 0)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE TABLE document_cc (
 document_id CHAR(36) NOT NULL,
 cc_user_id CHAR(36) NOT NULL,
 cc_name VARCHAR(40) NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 PRIMARY KEY(document_id,cc_user_id),
 FOREIGN KEY(document_id) REFERENCES document(id)
);
CREATE TABLE document_star (
 document_id CHAR(36) NOT NULL,
 user_id CHAR(36) NOT NULL,
 PRIMARY KEY(document_id,user_id),
 FOREIGN KEY(document_id) REFERENCES document(id)
);
CREATE TABLE library_item (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 item_type VARCHAR(10) NOT NULL,
 name VARCHAR(120) NOT NULL,
 scope VARCHAR(20) NOT NULL,
 author_user_id CHAR(36) NULL,
 content_blocks JSON NOT NULL,
 deleted_at DATETIME(3) NULL
);
CREATE TABLE library_recent_use (
 user_id CHAR(36) NOT NULL,
 library_item_id BIGINT UNSIGNED NOT NULL,
 used_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 PRIMARY KEY(user_id,library_item_id),
 FOREIGN KEY(library_item_id) REFERENCES library_item(id)
);
CREATE TABLE document_outbox (
 event_id CHAR(36) PRIMARY KEY,
 event_type VARCHAR(100) NOT NULL,
 aggregate_id CHAR(36) NOT NULL,
 payload JSON NOT NULL,
 occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 published_at DATETIME(3) NULL,
 INDEX document_outbox_pending(published_at,occurred_at)
);
