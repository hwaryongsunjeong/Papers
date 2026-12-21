CREATE TABLE calendar_events (
  id CHAR(36) PRIMARY KEY,
  company_id CHAR(36) NOT NULL,
  space_id CHAR(36) NOT NULL,
  author_id CHAR(36) NOT NULL,
  title VARCHAR(300) NOT NULL,
  starts_at DATETIME(3) NOT NULL,
  ends_at DATETIME(3) NOT NULL,
  kind ENUM('report','review','team') NOT NULL,
  document_id CHAR(36) NULL,
  version INT NOT NULL DEFAULT 1,
  deleted_at DATETIME(3) NULL,
  INDEX calendar_space (space_id, starts_at),
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
);
CREATE TABLE notifications (
  id CHAR(36) PRIMARY KEY,
  recipient_id CHAR(36) NOT NULL,
  company_id CHAR(36) NOT NULL,
  space_id CHAR(36) NOT NULL,
  document_id CHAR(36) NOT NULL,
  kind ENUM('review-request','approve','reject','comment') NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  read_at TIMESTAMP(3) NULL,
  INDEX notification_recipient (recipient_id, created_at),
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
);
