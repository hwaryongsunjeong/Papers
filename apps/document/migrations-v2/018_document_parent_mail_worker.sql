ALTER TABLE document_parent_mail
 ADD COLUMN attempts INT UNSIGNED NOT NULL DEFAULT 0,
 ADD COLUMN available_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 ADD COLUMN lease_token CHAR(36) NULL,
 ADD COLUMN leased_until DATETIME(3) NULL,
 ADD COLUMN dispatch_version INT UNSIGNED NOT NULL DEFAULT 0,
 ADD COLUMN dispatch_after DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 ADD COLUMN send_started_at DATETIME(3) NULL,
 ADD COLUMN provider_message_id VARCHAR(200) NULL,
 ADD COLUMN last_error_code VARCHAR(32) NULL,
 ADD COLUMN last_consent_version INT UNSIGNED NULL,
 ADD COLUMN last_consent_checked_at DATETIME(3) NULL,
 ADD INDEX parent_mail_dispatch(status,dispatch_after,available_at),
 ADD INDEX parent_mail_lease(status,leased_until);
