-- Bounded retry and fencing for SQS duplicate delivery / process crashes.
ALTER TABLE document_export
 ADD COLUMN attempts INT UNSIGNED NOT NULL DEFAULT 0,
 ADD COLUMN lease_token CHAR(36) NULL,
 ADD COLUMN leased_until DATETIME(3) NULL,
 ADD COLUMN cleaned_at DATETIME(3) NULL,
 ADD INDEX export_cleanup(cleaned_at,expires_at);
