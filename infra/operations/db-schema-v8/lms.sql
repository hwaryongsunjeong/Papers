-- Papers v8: lms schema (docs/product/db-schema-v8.md)

CREATE TABLE IF NOT EXISTS category (
    id VARCHAR(20) NOT NULL PRIMARY KEY,
    name VARCHAR(40) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_category_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT IGNORE INTO category (id, name) VALUES
    ('math', '수학'),
    ('english', '영어'),
    ('science', '과학'),
    ('coding', '코딩'),
    ('korean', '국어'),
    ('social', '사회');

CREATE TABLE IF NOT EXISTS track (
    track_id VARCHAR(20) NOT NULL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    category_id VARCHAR(20) NOT NULL,
    difficulty VARCHAR(12) NOT NULL,
    instructor_name VARCHAR(200) NULL,
    subtitle VARCHAR(200) NULL,
    instructor_bio VARCHAR(2000) NULL,
    description JSON NULL,
    goals JSON NULL,
    audience JSON NULL,
    tags JSON NULL,
    thumbnail_theme VARCHAR(20) NULL,
    badge VARCHAR(20) NULL,
    grade_label VARCHAR(100) NULL,
    updated_label VARCHAR(100) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_track_category FOREIGN KEY (category_id) REFERENCES category(id),
    CONSTRAINT chk_track_difficulty CHECK (difficulty IN ('basic', 'intermediate', 'advanced'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS section (
    section_id VARCHAR(20) NOT NULL PRIMARY KEY,
    track_id VARCHAR(20) NOT NULL,
    title VARCHAR(200) NOT NULL,
    position INT NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_section_track_position (track_id, position),
    CONSTRAINT fk_section_track FOREIGN KEY (track_id) REFERENCES track(track_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS content (
    content_id VARCHAR(20) NOT NULL PRIMARY KEY,
    content_type VARCHAR(20) NOT NULL,
    difficulty VARCHAR(12) NOT NULL,
    track_name VARCHAR(200) NOT NULL,
    title VARCHAR(200) NOT NULL,
    duration_sec INT NULL,
    track_id VARCHAR(20) NOT NULL,
    section_id VARCHAR(20) NULL,
    position INT NULL,
    summary VARCHAR(2000) NULL,
    track_content_guard VARCHAR(20) GENERATED ALWAYS AS (CASE WHEN content_type = 'track' THEN track_id ELSE NULL END) STORED NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_content_section_pos (section_id, position),
    UNIQUE KEY uk_content_track_guard (track_content_guard),
    CONSTRAINT fk_content_track FOREIGN KEY (track_id) REFERENCES track(track_id),
    CONSTRAINT fk_content_section FOREIGN KEY (section_id) REFERENCES section(section_id),
    CONSTRAINT chk_content_type CHECK (content_type IN ('track', 'video', 'quiz', 'reading', 'lab')),
    CONSTRAINT chk_content_duration CHECK (
        (content_type = 'video' AND duration_sec IS NOT NULL AND duration_sec > 0)
        OR (content_type <> 'video' AND (duration_sec IS NULL OR duration_sec > 0))
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS question (
    question_id VARCHAR(20) NOT NULL PRIMARY KEY,
    content_id VARCHAR(20) NOT NULL,
    position INT NOT NULL,
    prompt VARCHAR(2000) NOT NULL,
    correct_choice_index INT NOT NULL,
    explanation VARCHAR(2000) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_question_content_pos (content_id, position),
    CONSTRAINT fk_question_content FOREIGN KEY (content_id) REFERENCES content(content_id),
    CONSTRAINT chk_question_correct_idx CHECK (correct_choice_index >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS choice (
    question_id VARCHAR(20) NOT NULL,
    choice_index INT NOT NULL,
    text VARCHAR(1000) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (question_id, choice_index),
    CONSTRAINT fk_choice_question FOREIGN KEY (question_id) REFERENCES question(question_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS concept_segment (
    id VARCHAR(20) NOT NULL PRIMARY KEY,
    content_id VARCHAR(20) NOT NULL,
    start_sec INT NOT NULL,
    end_sec INT NOT NULL,
    label VARCHAR(200) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_concept_segment_content FOREIGN KEY (content_id) REFERENCES content(content_id),
    CONSTRAINT chk_concept_segment_range CHECK (start_sec >= 0 AND start_sec < end_sec)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS question_segment_link (
    question_id VARCHAR(20) NOT NULL PRIMARY KEY,
    segment_id VARCHAR(20) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_qsl_question FOREIGN KEY (question_id) REFERENCES question(question_id),
    CONSTRAINT fk_qsl_segment FOREIGN KEY (segment_id) REFERENCES concept_segment(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS learner (
    user_id VARCHAR(20) NOT NULL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    join_date DATETIME(3) NOT NULL,
    activity_level VARCHAR(4) NOT NULL,
    monthly_sessions INT NOT NULL,
    preferred_device_os VARCHAR(20) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT chk_learner_activity CHECK (activity_level IN ('low', 'mid', 'high')),
    CONSTRAINT chk_learner_sessions CHECK (monthly_sessions >= 0),
    CONSTRAINT chk_learner_os CHECK (preferred_device_os IN ('Windows', 'macOS', 'Linux', 'Android', 'iOS', 'Other'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS guardian_consent (
    user_id VARCHAR(20) NOT NULL PRIMARY KEY,
    guardian_email VARCHAR(254) NOT NULL,
    consent_flag TINYINT(1) NOT NULL,
    consent_updated_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_guardian_consent_learner FOREIGN KEY (user_id) REFERENCES learner(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS guardian_consent_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(20) NOT NULL,
    prev_value TINYINT(1) NOT NULL,
    new_value TINYINT(1) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_guardian_consent_history_learner FOREIGN KEY (user_id) REFERENCES learner(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS enrollment (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(20) NOT NULL,
    track_id VARCHAR(20) NOT NULL,
    enrolled_at DATETIME(3) NOT NULL,
    last_content_id VARCHAR(20) NULL,
    completed_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_enrollment_user_track (user_id, track_id),
    CONSTRAINT fk_enrollment_learner FOREIGN KEY (user_id) REFERENCES learner(user_id),
    CONSTRAINT fk_enrollment_track FOREIGN KEY (track_id) REFERENCES track(track_id),
    CONSTRAINT fk_enrollment_last_content FOREIGN KEY (last_content_id) REFERENCES content(content_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS completion (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(20) NOT NULL,
    content_id VARCHAR(20) NOT NULL,
    completed_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_completion_user_content (user_id, content_id),
    CONSTRAINT fk_completion_learner FOREIGN KEY (user_id) REFERENCES learner(user_id),
    CONSTRAINT fk_completion_content FOREIGN KEY (content_id) REFERENCES content(content_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS learning_log (
    log_id CHAR(36) NOT NULL PRIMARY KEY,
    event_time DATETIME(3) NOT NULL,
    user_id VARCHAR(20) NOT NULL,
    content_id VARCHAR(20) NOT NULL,
    event_name VARCHAR(50) NOT NULL,
    progress_status DOUBLE NOT NULL,
    score FLOAT NULL,
    schema_version VARCHAR(10) NOT NULL DEFAULT '1.0',
    batch_id VARCHAR(20) NULL,
    device_os VARCHAR(20) NOT NULL,
    content_type VARCHAR(20) NOT NULL,
    track_id VARCHAR(20) NOT NULL,
    position_sec DOUBLE NULL,
    prev_position_sec DOUBLE NULL,
    playback_rate FLOAT NULL,
    received_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY idx_learning_log_user_content_time (user_id, content_id, event_time),
    KEY idx_learning_log_content_event (content_id, event_name),
    KEY idx_learning_log_track (track_id),
    CONSTRAINT fk_learning_log_learner FOREIGN KEY (user_id) REFERENCES learner(user_id),
    CONSTRAINT fk_learning_log_content FOREIGN KEY (content_id) REFERENCES content(content_id),
    CONSTRAINT chk_learning_log_event CHECK (event_name IN (
        'course_start', 'video_start', 'video_pause', 'video_resume', 'video_seek',
        'video_rate_change', 'video_heartbeat', 'video_complete', 'video_replay',
        'progress_update', 'quiz_start', 'quiz_submit', 'quiz_retry'
    )),
    CONSTRAINT chk_learning_log_progress CHECK (progress_status BETWEEN 0 AND 100),
    CONSTRAINT chk_learning_log_score CHECK (score IS NULL OR score BETWEEN 0 AND 100),
    CONSTRAINT chk_learning_log_os CHECK (device_os IN ('Windows', 'macOS', 'Linux', 'Android', 'iOS', 'Other')),
    CONSTRAINT chk_learning_log_pos CHECK (position_sec IS NULL OR position_sec >= 0),
    CONSTRAINT chk_learning_log_rate CHECK (playback_rate IS NULL OR playback_rate IN (1, 1.5, 2, 8))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS quiz_answer_detail (
    log_id CHAR(36) NOT NULL,
    question_id VARCHAR(20) NOT NULL,
    selected_choice_index INT NULL,
    is_correct TINYINT(1) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (log_id, question_id),
    CONSTRAINT fk_qad_log FOREIGN KEY (log_id) REFERENCES learning_log(log_id),
    CONSTRAINT fk_qad_question FOREIGN KEY (question_id) REFERENCES question(question_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS review (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(20) NOT NULL,
    track_id VARCHAR(20) NOT NULL,
    rating TINYINT NOT NULL,
    text VARCHAR(2000) NOT NULL,
    completed_at_review TINYINT(1) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_review_user_track (user_id, track_id),
    CONSTRAINT fk_review_learner FOREIGN KEY (user_id) REFERENCES learner(user_id),
    CONSTRAINT fk_review_track FOREIGN KEY (track_id) REFERENCES track(track_id),
    CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT chk_review_completed CHECK (completed_at_review IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS aspect (
    aspect_key VARCHAR(20) NOT NULL PRIMARY KEY,
    label VARCHAR(100) NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT IGNORE INTO aspect (aspect_key, label) VALUES
    ('pace', '진도·속도'),
    ('length', '영상 길이'),
    ('example', '예시·실습'),
    ('quiz', '퀴즈·문제'),
    ('delivery', '전달력·설명'),
    ('quality', '콘텐츠 품질'),
    ('etc', '기타');

CREATE TABLE IF NOT EXISTS review_analysis (
    review_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
    status VARCHAR(10) NOT NULL,
    retry_count INT NOT NULL DEFAULT 0,
    model_name VARCHAR(100) NULL,
    model_version VARCHAR(50) NULL,
    analyzed_at DATETIME(3) NULL,
    sentiment VARCHAR(10) NULL,
    sentiment_score DOUBLE NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_review_analysis_review FOREIGN KEY (review_id) REFERENCES review(id),
    CONSTRAINT chk_review_analysis_status CHECK (status IN ('pending', 'completed', 'failed')),
    CONSTRAINT chk_review_analysis_sentiment CHECK (sentiment IS NULL OR sentiment IN ('positive', 'negative', 'neutral'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS review_mention (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    review_id BIGINT UNSIGNED NOT NULL,
    aspect_key VARCHAR(20) NOT NULL,
    polarity VARCHAR(10) NOT NULL,
    keyword VARCHAR(200) NOT NULL,
    content_id VARCHAR(20) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_review_mention_unique (review_id, aspect_key, keyword),
    CONSTRAINT fk_review_mention_review FOREIGN KEY (review_id) REFERENCES review(id),
    CONSTRAINT fk_review_mention_aspect FOREIGN KEY (aspect_key) REFERENCES aspect(aspect_key),
    CONSTRAINT fk_review_mention_content FOREIGN KEY (content_id) REFERENCES content(content_id),
    CONSTRAINT chk_review_mention_polarity CHECK (polarity IN ('positive', 'negative'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS source_entity_version (
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    version BIGINT UNSIGNED NOT NULL,
    deleted TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (entity_type, entity_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS lms_outbox (
    event_id CHAR(36) NOT NULL PRIMARY KEY,
    message_type VARCHAR(20) NOT NULL,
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
    CONSTRAINT chk_lms_outbox_msg_type CHECK (message_type IN ('learning_log', 'learning_detail', 'review', 'reference')),
    CONSTRAINT chk_lms_outbox_status CHECK (publish_status IN ('pending', 'published'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
