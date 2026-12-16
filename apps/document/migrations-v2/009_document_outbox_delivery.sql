ALTER TABLE document_outbox
 ADD COLUMN attempts INT NOT NULL DEFAULT 0,
 ADD COLUMN available_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 ADD COLUMN lease_token CHAR(36),
 ADD COLUMN leased_until DATETIME(3),
 ADD COLUMN blocked_at DATETIME(3),
 ADD COLUMN last_error_code VARCHAR(40),
 ADD INDEX document_outbox_delivery(published_at,blocked_at,available_at,leased_until);
