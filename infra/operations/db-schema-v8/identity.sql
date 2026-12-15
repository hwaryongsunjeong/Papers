-- Papers v8: identity schema (docs/product/db-schema-v8.md)

CREATE TABLE IF NOT EXISTS department (
    dept_key VARCHAR(20) NOT NULL PRIMARY KEY,
    name VARCHAR(40) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT IGNORE INTO department (dept_key, name) VALUES
    ('service', '서비스팀'),
    ('lab', 'LAB팀');

CREATE TABLE IF NOT EXISTS app_user (
    id CHAR(36) NOT NULL PRIMARY KEY,
    name VARCHAR(40) NOT NULL,
    login_id VARCHAR(80) NOT NULL,
    role VARCHAR(10) NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    version INT NOT NULL DEFAULT 1,
    dept_key VARCHAR(20) NULL,
    password_hash VARCHAR(255) NOT NULL,
    must_change_password TINYINT(1) NOT NULL DEFAULT 1,
    login_id_norm VARCHAR(80) GENERATED ALWAYS AS (LOWER(login_id)) STORED NOT NULL,
    admin_guard CHAR(1) GENERATED ALWAYS AS (CASE WHEN role = 'ADMIN' AND is_active = 1 THEN 'Y' ELSE NULL END) STORED NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_app_user_login_id (login_id),
    UNIQUE KEY uk_app_user_login_id_norm (login_id_norm),
    UNIQUE KEY uk_app_user_admin_guard (admin_guard),
    CONSTRAINT fk_app_user_department FOREIGN KEY (dept_key) REFERENCES department(dept_key),
    CONSTRAINT chk_app_user_role CHECK (role IN ('ADMIN', 'LEAD', 'STAFF')),
    CONSTRAINT chk_app_user_dept_by_role CHECK (
        (role = 'ADMIN' AND dept_key IS NULL)
        OR (role IN ('LEAD', 'STAFF') AND dept_key IS NOT NULL)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS user_profile (
    user_id CHAR(36) NOT NULL PRIMARY KEY,
    display_name VARCHAR(40) NOT NULL,
    contact_email VARCHAR(254) NULL,
    intro VARCHAR(160) NOT NULL DEFAULT '',
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_user_profile_user FOREIGN KEY (user_id) REFERENCES app_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS notification_preference (
    user_id CHAR(36) NOT NULL PRIMARY KEY,
    comments TINYINT(1) NOT NULL DEFAULT 1,
    review TINYINT(1) NOT NULL DEFAULT 1,
    summary TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_notification_preference_user FOREIGN KEY (user_id) REFERENCES app_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS login_session (
    id CHAR(36) NOT NULL PRIMARY KEY,
    session_id_hash VARCHAR(255) NOT NULL,
    user_id CHAR(36) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    expires_at DATETIME(3) NOT NULL,
    revoked_at DATETIME(3) NULL,
    UNIQUE KEY uk_login_session_hash (session_id_hash),
    KEY idx_login_session_user_revoked (user_id, revoked_at),
    CONSTRAINT fk_login_session_user FOREIGN KEY (user_id) REFERENCES app_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS idempotency_record (
    actor_user_id CHAR(36) NOT NULL,
    operation VARCHAR(100) NOT NULL,
    idempotency_key CHAR(36) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    status VARCHAR(12) NOT NULL,
    response_status SMALLINT UNSIGNED NULL,
    response_reference VARCHAR(200) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    expires_at DATETIME(3) NOT NULL,
    PRIMARY KEY (actor_user_id, operation, idempotency_key),
    CONSTRAINT chk_identity_idempotency_status CHECK (status IN ('processing', 'completed'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
