CREATE TABLE document_course_report_job (
 id CHAR(36) PRIMARY KEY,
 state VARCHAR(10) NOT NULL DEFAULT 'queued',
 snapshot JSON NULL,
 attempts INT UNSIGNED NOT NULL DEFAULT 0,
 available_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 error_code VARCHAR(32) NULL,
 FOREIGN KEY(id) REFERENCES document_course_report_receipt(id),
 INDEX course_report_pending(state,available_at,created_at),
 CHECK(state IN ('queued','running','failed')),
 CHECK((state='failed' AND snapshot IS NULL AND error_code IS NOT NULL)
    OR (state<>'failed' AND snapshot IS NOT NULL AND error_code IS NULL))
);
