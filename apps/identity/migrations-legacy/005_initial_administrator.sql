ALTER TABLE companies
  ADD COLUMN founder_user_id CHAR(36) NULL,
  ADD COLUMN administrator_initialized_at DATETIME(3) NULL,
  ADD CONSTRAINT company_founder FOREIGN KEY (founder_user_id) REFERENCES users(id);

-- Existing companies keep their current administrators. Never infer a founder.
UPDATE companies SET administrator_initialized_at=UTC_TIMESTAMP(3);

ALTER TABLE invites
  MODIFY COLUMN role ENUM('admin','member','leader','executive') NOT NULL,
  ADD COLUMN bootstrap_admin BOOLEAN NOT NULL DEFAULT FALSE,
  ADD INDEX company_bootstrap_invite (company_id,bootstrap_admin,accepted_at,expires_at);
