ALTER TABLE document_parent_mail
 ADD COLUMN delivery_status VARCHAR(12) NULL,
 ADD COLUMN delivery_detail VARCHAR(40) NULL,
 ADD COLUMN delivery_updated_at DATETIME(3) NULL,
 ADD CHECK(delivery_status IS NULL OR delivery_status IN ('delayed','delivered','bounced','rejected','complained'));

CREATE TABLE document_parent_mail_delivery_event (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 mail_id CHAR(36) NOT NULL,
 provider_message_id VARCHAR(200) NOT NULL,
 event_type VARCHAR(12) NOT NULL,
 occurred_at DATETIME(3) NOT NULL,
 detail VARCHAR(40) NULL,
 dedup_key CHAR(64) NOT NULL UNIQUE,
 received_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 INDEX parent_mail_delivery_time(mail_id,occurred_at,id),
 FOREIGN KEY(mail_id) REFERENCES document_parent_mail(id),
 CHECK(event_type IN ('send','delivery','delay','bounce','complaint','reject'))
);
