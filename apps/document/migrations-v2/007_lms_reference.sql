CREATE TABLE document_lms_reference (
 entity_kind VARCHAR(20) NOT NULL, entity_id VARCHAR(20) NOT NULL,
 revision INT UNSIGNED NOT NULL, payload JSON NOT NULL, source_hash CHAR(64) NOT NULL,
 occurred_at DATETIME(3) NOT NULL,
 PRIMARY KEY(entity_kind,entity_id)
);
