-- Papers v8: ailab schema (docs/product/db-schema-v8.md)

CREATE TABLE IF NOT EXISTS candidate_model (
    id CHAR(36) NOT NULL PRIMARY KEY,
    display_name VARCHAR(100) NOT NULL,
    model_id VARCHAR(200) NOT NULL,
    model_revision VARCHAR(100) NOT NULL,
    runtime_image_digest VARCHAR(200) NOT NULL,
    default_inference_options JSON NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS prompt_dataset (
    id CHAR(36) NOT NULL PRIMARY KEY,
    source VARCHAR(10) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    prompt_count INT UNSIGNED NOT NULL,
    storage_location VARCHAR(500) NOT NULL,
    created_by CHAR(36) NULL,
    uploaded_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT chk_prompt_dataset_source CHECK (source IN ('prepared', 'uploaded')),
    CONSTRAINT chk_prompt_dataset_size CHECK (file_size_bytes > 0),
    CONSTRAINT chk_prompt_dataset_count CHECK (prompt_count > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS lab_run (
    id CHAR(36) NOT NULL PRIMARY KEY,
    dataset_id CHAR(36) NOT NULL,
    guardrail TINYINT(1) NOT NULL,
    rps INT NOT NULL,
    context_mode VARCHAR(8) NOT NULL,
    status VARCHAR(8) NOT NULL,
    created_by CHAR(36) NOT NULL,
    dept_key VARCHAR(20) NOT NULL,
    is_simulation TINYINT(1) NOT NULL DEFAULT 0,
    started_at DATETIME(3) NOT NULL,
    finished_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_lab_run_created_by (created_by),
    CONSTRAINT fk_lab_run_dataset FOREIGN KEY (dataset_id) REFERENCES prompt_dataset(id),
    CONSTRAINT chk_lab_run_rps CHECK (rps BETWEEN 1 AND 100),
    CONSTRAINT chk_lab_run_context CHECK (context_mode IN ('keep', 'none')),
    CONSTRAINT chk_lab_run_status CHECK (status IN ('running', 'done', 'failed'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS lab_run_slot (
    id CHAR(36) NOT NULL PRIMARY KEY,
    lab_run_id CHAR(36) NOT NULL,
    slot_order TINYINT NOT NULL,
    candidate_model_id CHAR(36) NOT NULL,
    status VARCHAR(12) NOT NULL,
    started_at DATETIME(3) NULL,
    finished_at DATETIME(3) NULL,
    exec_model_id VARCHAR(200) NULL,
    exec_model_revision VARCHAR(100) NULL,
    exec_runtime_image_digest VARCHAR(200) NULL,
    exec_inference_options JSON NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_lab_run_slot_order (lab_run_id, slot_order),
    CONSTRAINT fk_lab_run_slot_run FOREIGN KEY (lab_run_id) REFERENCES lab_run(id),
    CONSTRAINT fk_lab_run_slot_model FOREIGN KEY (candidate_model_id) REFERENCES candidate_model(id),
    CONSTRAINT chk_lab_run_slot_order CHECK (slot_order IN (0, 1, 2)),
    CONSTRAINT chk_lab_run_slot_status CHECK (status IN ('waiting', 'running', 'interrupted', 'done', 'failed'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS model_load_record (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    slot_id CHAR(36) NOT NULL,
    load_attempt_no INT NOT NULL,
    model_loading_sec DOUBLE NOT NULL,
    warmup_sec DOUBLE NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_model_load_record_slot FOREIGN KEY (slot_id) REFERENCES lab_run_slot(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS lab_response (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    slot_id CHAR(36) NOT NULL,
    prompt_no INT NOT NULL,
    prompt_text MEDIUMTEXT NOT NULL,
    conversation_id VARCHAR(40) NOT NULL,
    turn_no INT NOT NULL,
    response_text MEDIUMTEXT NOT NULL,
    response_ms INT NOT NULL,
    input_tokens INT NOT NULL,
    output_tokens INT NOT NULL,
    guardrail_result VARCHAR(8) NULL,
    error_code VARCHAR(50) NULL,
    score DOUBLE NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_lab_response_slot_prompt (slot_id, prompt_no),
    CONSTRAINT fk_lab_response_slot FOREIGN KEY (slot_id) REFERENCES lab_run_slot(id),
    CONSTRAINT chk_lab_response_guardrail CHECK (guardrail_result IS NULL OR guardrail_result IN ('passed', 'blocked'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS metric_result (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    slot_id CHAR(36) NOT NULL,
    metric_name VARCHAR(100) NOT NULL,
    metric_group VARCHAR(8) NOT NULL,
    value DOUBLE NOT NULL,
    unit VARCHAR(10) NOT NULL,
    direction VARCHAR(13) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_metric_result_slot_name (slot_id, metric_name),
    CONSTRAINT fk_metric_result_slot FOREIGN KEY (slot_id) REFERENCES lab_run_slot(id),
    CONSTRAINT chk_metric_result_group CHECK (metric_group IN ('core', 'detail')),
    CONSTRAINT chk_metric_result_direction CHECK (direction IS NULL OR direction IN ('higher_better', 'lower_better')),
    CONSTRAINT chk_metric_result_core_dir CHECK (metric_group = 'detail' OR direction IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS lab_owner_lock (
    created_by CHAR(36) NOT NULL PRIMARY KEY,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS report_request (
    id CHAR(36) NOT NULL PRIMARY KEY,
    lab_run_id CHAR(36) NOT NULL,
    scope VARCHAR(4) NOT NULL,
    created_by CHAR(36) NOT NULL,
    author_name VARCHAR(40) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_report_request_run_scope (lab_run_id, scope),
    CONSTRAINT fk_report_request_run FOREIGN KEY (lab_run_id) REFERENCES lab_run(id),
    CONSTRAINT chk_report_request_scope CHECK (scope IN ('all', '0', '1', '2'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ailab_outbox (
    event_id CHAR(36) NOT NULL PRIMARY KEY,
    event_type VARCHAR(50) NOT NULL,
    envelope_version INT UNSIGNED NOT NULL,
    occurred_at DATETIME(3) NOT NULL,
    producer VARCHAR(30) NOT NULL,
    traceparent VARCHAR(255) NULL,
    aggregate_type VARCHAR(50) NOT NULL,
    aggregate_id VARCHAR(40) NOT NULL,
    payload JSON NOT NULL,
    aggregate_version BIGINT NULL,
    source_updated_at DATETIME(3) NULL,
    publish_status VARCHAR(10) NOT NULL DEFAULT 'pending',
    publish_attempts INT NOT NULL DEFAULT 0,
    published_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT chk_ailab_outbox_status CHECK (publish_status IN ('pending', 'published'))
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
    CONSTRAINT chk_ailab_idempotency_status CHECK (status IN ('processing', 'completed'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
