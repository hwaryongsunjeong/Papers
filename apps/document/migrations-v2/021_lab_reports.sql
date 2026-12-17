CREATE TABLE document_lab_report (
 request_id CHAR(36) PRIMARY KEY,
 lab_run_id CHAR(36) NOT NULL,
 scope VARCHAR(3) NOT NULL,
 actor_user_id CHAR(36) NOT NULL,
 status VARCHAR(12) NOT NULL,
 document_id CHAR(36) NULL UNIQUE,
 event_id CHAR(36) NULL,
 attempt_count INT NOT NULL DEFAULT 0,
 last_error_code VARCHAR(80) NULL,
 lease_token CHAR(36) NULL,
 lease_until DATETIME(3) NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 UNIQUE KEY lab_report_run_scope(lab_run_id,scope),
 FOREIGN KEY(document_id) REFERENCES document(id),
 CHECK(scope IN ('all','0','1','2')),
 CHECK(status IN ('pending','processing','completed','failed','cancelled'))
);
CREATE TABLE document_lab_report_inbox (
 event_id CHAR(36) PRIMARY KEY,
 request_id CHAR(36) NOT NULL,
 payload_hash CHAR(64) NOT NULL,
 attempt_count INT NOT NULL DEFAULT 0,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 FOREIGN KEY(request_id) REFERENCES document_lab_report(request_id)
);
