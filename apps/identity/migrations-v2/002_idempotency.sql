CREATE TABLE idempotency_record (
  actor_user_id CHAR(36) NOT NULL,
  operation VARCHAR(100) NOT NULL,
  idempotency_key CHAR(36) NOT NULL,
  request_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  status VARCHAR(12) NOT NULL,
  response_status SMALLINT UNSIGNED NULL,
  response_reference VARCHAR(200) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  expires_at DATETIME(3) NOT NULL,
  PRIMARY KEY (actor_user_id, operation, idempotency_key),
  CHECK (status IN ('processing', 'completed'))
);
