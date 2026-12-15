CREATE TABLE department (
  dept_key VARCHAR(20) NOT NULL PRIMARY KEY,
  name VARCHAR(40) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO department (dept_key,name) VALUES ('service','서비스팀'),('lab','LAB팀');

CREATE TABLE app_user (
  id CHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(40) NOT NULL,
  login_id VARCHAR(80) NOT NULL,
  role VARCHAR(10) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  version INT NOT NULL DEFAULT 1,
  dept_key VARCHAR(20) NULL,
  password_hash VARCHAR(255) NOT NULL,
  must_change_password TINYINT(1) NOT NULL DEFAULT 1,
  login_id_norm VARCHAR(80) GENERATED ALWAYS AS (LOWER(login_id)) STORED,
  admin_guard CHAR(1) GENERATED ALWAYS AS (CASE WHEN role='ADMIN' AND is_active=1 THEN 'Y' ELSE NULL END) STORED,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY app_user_login (login_id_norm),
  UNIQUE KEY app_user_admin (admin_guard),
  CONSTRAINT app_user_role CHECK (role IN ('ADMIN','LEAD','STAFF')),
  CONSTRAINT app_user_department CHECK ((role='ADMIN' AND dept_key IS NULL) OR (role IN ('LEAD','STAFF') AND dept_key IS NOT NULL)),
  CONSTRAINT app_user_department_fk FOREIGN KEY (dept_key) REFERENCES department(dept_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE login_session (
  id CHAR(36) NOT NULL PRIMARY KEY,
  session_id_hash VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id CHAR(36) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at DATETIME(3) NOT NULL,
  revoked_at DATETIME(3) NULL,
  UNIQUE KEY login_session_hash (session_id_hash),
  KEY login_session_user (user_id,revoked_at),
  KEY login_session_expiry (expires_at),
  CONSTRAINT login_session_user_fk FOREIGN KEY (user_id) REFERENCES app_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS auth_rate_buckets (
  scope VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  key_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  window_start DATETIME(3) NOT NULL,
  count INT UNSIGNED NOT NULL DEFAULT 0,
  expires_at DATETIME(3) NOT NULL,
  PRIMARY KEY (scope,key_hash),
  KEY auth_rate_expiry (expires_at)
) ENGINE=InnoDB;
