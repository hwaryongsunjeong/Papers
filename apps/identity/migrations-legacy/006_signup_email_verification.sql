ALTER TABLE users ADD COLUMN email_verified_at DATETIME(3) NULL;
CREATE TABLE signup_email_verifications (
  flow_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  challenge_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  email VARCHAR(254) NOT NULL,
  code_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  status ENUM('sending','pending','failed','verified','consumed') NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  resend_after DATETIME(3) NOT NULL,
  verified_at DATETIME(3) NULL,
  verified_until DATETIME(3) NULL,
  consumed_at DATETIME(3) NULL,
  updated_at DATETIME(3) NOT NULL,
  KEY verification_email (email),
  KEY verification_cleanup (updated_at)
) ENGINE=InnoDB;
