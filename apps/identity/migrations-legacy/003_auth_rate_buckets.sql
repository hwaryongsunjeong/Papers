CREATE TABLE auth_rate_buckets (
  scope VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  key_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  window_start DATETIME(3) NOT NULL,
  count INT UNSIGNED NOT NULL DEFAULT 0,
  expires_at DATETIME(3) NOT NULL,
  PRIMARY KEY (scope, key_hash),
  KEY auth_rate_expiry (expires_at)
) ENGINE=InnoDB;
