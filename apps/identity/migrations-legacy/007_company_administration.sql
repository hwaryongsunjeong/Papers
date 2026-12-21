ALTER TABLE companies ADD COLUMN owner_user_id CHAR(36) NULL,
  ADD COLUMN employee_range VARCHAR(16) NULL,
  ADD COLUMN policy_version INT NOT NULL DEFAULT 1,
  ADD COLUMN version INT NOT NULL DEFAULT 1,
  ADD COLUMN creation_request_id CHAR(36) NULL,
  ADD COLUMN creation_request_hash CHAR(64) NULL,
  ADD CONSTRAINT company_owner FOREIGN KEY(owner_user_id) REFERENCES users(id);
ALTER TABLE memberships ADD COLUMN is_administrator BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN employee_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN employee_role ENUM('executive','leader','member') NULL,
  ADD COLUMN version INT NOT NULL DEFAULT 1;
UPDATE memberships SET is_administrator=(role='admin'), employee_enabled=(role<>'admin'), employee_role=IF(role='admin',NULL,role);
CREATE TABLE company_creation_claims (
  normalized_email VARCHAR(254) PRIMARY KEY, founder_user_id CHAR(36) NOT NULL UNIQUE,
  company_id CHAR(36) NOT NULL UNIQUE, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY(founder_user_id) REFERENCES users(id), FOREIGN KEY(company_id) REFERENCES companies(id)
);
CREATE TABLE account_agreements (
  user_id CHAR(36) PRIMARY KEY, terms_version VARCHAR(32) NOT NULL, privacy_version VARCHAR(32) NOT NULL,
  accepted_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE admin_invite_batches (
  id CHAR(36) PRIMARY KEY, company_id CHAR(36) NOT NULL, owner_user_id CHAR(36) NOT NULL,
  request_id CHAR(36) NOT NULL, request_hash CHAR(64) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY batch_request(company_id,request_id), FOREIGN KEY(company_id) REFERENCES companies(id)
);
CREATE TABLE admin_invitations (
  id CHAR(36) PRIMARY KEY, batch_id CHAR(36) NOT NULL, company_id CHAR(36) NOT NULL,
  email VARCHAR(254) NOT NULL, token_hash CHAR(64) NOT NULL UNIQUE, token_cipher TEXT NULL,
  expires_at DATETIME(3) NOT NULL, accepted_at DATETIME(3) NULL, revoked_at DATETIME(3) NULL,
  revoked_by CHAR(36) NULL, delivery_status VARCHAR(16) NOT NULL DEFAULT 'queued',
  attempt_count INT NOT NULL DEFAULT 0, next_attempt_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  lease_id CHAR(36) NULL, lease_until DATETIME(3) NULL, last_error VARCHAR(32) NULL,
  resend_request_id CHAR(36) NULL, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX invitation_company(company_id,email,accepted_at,revoked_at),
  INDEX invitation_delivery(delivery_status,next_attempt_at),
  FOREIGN KEY(batch_id) REFERENCES admin_invite_batches(id), FOREIGN KEY(company_id) REFERENCES companies(id)
);
CREATE TABLE company_permission_audit (
  id CHAR(36) PRIMARY KEY, company_id CHAR(36) NOT NULL, actor_user_id CHAR(36) NOT NULL,
  target_user_id CHAR(36) NULL, action VARCHAR(64) NOT NULL, detail_json JSON NOT NULL,
  request_id CHAR(36) NULL, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY permission_request(company_id,actor_user_id,request_id)
);
