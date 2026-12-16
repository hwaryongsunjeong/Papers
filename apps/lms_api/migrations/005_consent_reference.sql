ALTER TABLE guardian_consent ADD COLUMN version INT UNSIGNED NOT NULL DEFAULT 1;
CREATE TABLE guardian_consent_history (
 request_id CHAR(36) PRIMARY KEY, user_id VARCHAR(20) NOT NULL,
 granted BOOLEAN NOT NULL, previous_granted BOOLEAN NOT NULL,
 expected_version INT UNSIGNED NOT NULL, version INT UNSIGNED NOT NULL,
 changed_at DATETIME(3) NOT NULL,
 FOREIGN KEY(user_id) REFERENCES learner(user_id), UNIQUE(user_id,version),
 CHECK(granted IN (0,1)), CHECK(previous_granted IN (0,1))
);
ALTER TABLE lms_outbox MODIFY log_id CHAR(36) NULL;
CREATE TABLE lms_reference_state (
 entity_kind VARCHAR(20) NOT NULL, entity_id VARCHAR(20) NOT NULL,
 revision INT UNSIGNED NOT NULL DEFAULT 0, source_hash CHAR(64) NOT NULL DEFAULT '',
 PRIMARY KEY(entity_kind,entity_id)
);
