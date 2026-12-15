-- Papers v8: document schema (docs/product/db-schema-v8.md)

-- 1. Core document & workflow tables
CREATE TABLE IF NOT EXISTS document (
    id CHAR(36) NOT NULL PRIMARY KEY,
    dept_key VARCHAR(20) NOT NULL,
    kind VARCHAR(20) NOT NULL,
    status VARCHAR(10) NOT NULL,
    title VARCHAR(120) NOT NULL,
    body_blocks JSON NULL,
    body_text MEDIUMTEXT NULL,
    priority VARCHAR(10) NULL,
    reviewer_user_id CHAR(36) NULL,
    template_id BIGINT UNSIGNED NULL,
    author_user_id CHAR(36) NOT NULL,
    author_name VARCHAR(40) NOT NULL,
    confirmer_user_id CHAR(36) NULL,
    confirmed_at DATETIME(3) NULL,
    rejection_reason VARCHAR(2000) NULL,
    version INT NOT NULL DEFAULT 1,
    source_lab_run_id CHAR(36) NULL,
    source_request_id CHAR(36) NULL,
    report_data JSON NULL,
    report_data_version INT NULL,
    deleted_at DATETIME(3) NULL,
    deleted_by CHAR(36) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_document_source_request (source_request_id),
    KEY idx_document_dept_status_deleted (dept_key, status, deleted_at),
    CONSTRAINT chk_document_dept CHECK (dept_key IN ('service', 'lab')),
    CONSTRAINT chk_document_kind CHECK (kind IN ('general', 'lms_summary', 'lms_parent', 'lms_course', 'lab_report')),
    CONSTRAINT chk_document_status CHECK (status IN ('draft', 'review', 'confirmed', 'rejected')),
    CONSTRAINT chk_document_priority CHECK (priority IS NULL OR priority IN ('high', 'normal', 'low'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS document_cc (
    document_id CHAR(36) NOT NULL,
    cc_user_id CHAR(36) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (document_id, cc_user_id),
    CONSTRAINT fk_document_cc_doc FOREIGN KEY (document_id) REFERENCES document(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS report_draft_source (
    document_id CHAR(36) NOT NULL PRIMARY KEY,
    draft_id CHAR(36) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_report_draft_source_draft (draft_id),
    CONSTRAINT fk_report_draft_source_doc FOREIGN KEY (document_id) REFERENCES document(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS document_status_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    document_id CHAR(36) NOT NULL,
    prev_status VARCHAR(10) NULL,
    new_status VARCHAR(10) NOT NULL,
    actor_user_id CHAR(36) NOT NULL,
    rejection_reason VARCHAR(2000) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_doc_status_history_doc FOREIGN KEY (document_id) REFERENCES document(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS comment (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    document_id CHAR(36) NOT NULL,
    author_user_id CHAR(36) NOT NULL,
    author_name VARCHAR(40) NOT NULL,
    author_role_in_doc VARCHAR(8) NOT NULL,
    text VARCHAR(4000) NOT NULL,
    parent_comment_id BIGINT UNSIGNED NULL,
    comment_type VARCHAR(10) NOT NULL,
    edited_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_comment_doc FOREIGN KEY (document_id) REFERENCES document(id),
    CONSTRAINT fk_comment_parent FOREIGN KEY (parent_comment_id) REFERENCES comment(id),
    CONSTRAINT chk_comment_role CHECK (author_role_in_doc IN ('author', 'reviewer', 'cc')),
    CONSTRAINT chk_comment_type CHECK (comment_type IN ('general', 'rejection'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS library_item (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    item_type VARCHAR(10) NOT NULL,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(1000) NOT NULL DEFAULT '',
    scope VARCHAR(8) NOT NULL,
    content_blocks JSON NOT NULL,
    category_label VARCHAR(100) NOT NULL,
    is_readonly TINYINT(1) NOT NULL DEFAULT 0,
    author_user_id CHAR(36) NULL,
    owner_user_id CHAR(36) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    version INT NOT NULL DEFAULT 1,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT chk_library_item_type CHECK (item_type IN ('template', 'block')),
    CONSTRAINT chk_library_item_scope CHECK (scope IN ('common', 'service', 'lab', 'personal')),
    CONSTRAINT chk_library_item_personal_owner CHECK (scope <> 'personal' OR owner_user_id IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS library_favorite (
    user_id CHAR(36) NOT NULL,
    item_id BIGINT UNSIGNED NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (user_id, item_id),
    CONSTRAINT fk_library_favorite_item FOREIGN KEY (item_id) REFERENCES library_item(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS library_recent_use (
    user_id CHAR(36) NOT NULL,
    space VARCHAR(20) NOT NULL,
    item_type VARCHAR(10) NOT NULL,
    item_id BIGINT UNSIGNED NOT NULL,
    used_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (user_id, space, item_type, item_id),
    CONSTRAINT fk_library_recent_use_item FOREIGN KEY (item_id) REFERENCES library_item(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS document_star (
    user_id CHAR(36) NOT NULL,
    document_id CHAR(36) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (user_id, document_id),
    CONSTRAINT fk_document_star_doc FOREIGN KEY (document_id) REFERENCES document(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS notification (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    recipient_user_id CHAR(36) NOT NULL,
    document_id CHAR(36) NOT NULL,
    document_title VARCHAR(120) NOT NULL,
    type VARCHAR(16) NOT NULL,
    read_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY idx_notification_recipient_read (recipient_user_id, read_at),
    CONSTRAINT fk_notification_doc FOREIGN KEY (document_id) REFERENCES document(id),
    CONSTRAINT chk_notification_type CHECK (type IN ('review-request', 'approve', 'reject', 'comment'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS calendar (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    owner_user_id CHAR(36) NOT NULL,
    name VARCHAR(100) NOT NULL,
    color VARCHAR(20) NOT NULL,
    dept_key VARCHAR(20) NULL,
    built_in TINYINT(1) NOT NULL DEFAULT 0,
    scope VARCHAR(8) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT chk_calendar_scope CHECK (scope IN ('team', 'personal'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS calendar_member_favorite (
    user_id CHAR(36) NOT NULL,
    member_email VARCHAR(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (user_id, member_email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS facility (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS calendar_event (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    calendar_id BIGINT UNSIGNED NOT NULL,
    author_user_id CHAR(36) NOT NULL,
    title VARCHAR(300) NOT NULL,
    start_at DATETIME(3) NOT NULL,
    end_at DATETIME(3) NOT NULL,
    all_day TINYINT(1) NOT NULL DEFAULT 0,
    kind VARCHAR(8) NOT NULL,
    document_id CHAR(36) NULL,
    description VARCHAR(2000) NULL,
    location VARCHAR(200) NULL,
    meeting_url VARCHAR(1000) NULL,
    facility_id BIGINT UNSIGNED NULL,
    series_id CHAR(36) NULL,
    repeat_rule VARCHAR(8) NULL,
    repeat_count INT NULL,
    version INT NOT NULL DEFAULT 1,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_calendar_event_calendar FOREIGN KEY (calendar_id) REFERENCES calendar(id),
    CONSTRAINT fk_calendar_event_facility FOREIGN KEY (facility_id) REFERENCES facility(id),
    CONSTRAINT chk_calendar_event_time CHECK (end_at >= start_at),
    CONSTRAINT chk_calendar_event_kind CHECK (kind IN ('report', 'review', 'general')),
    CONSTRAINT chk_calendar_event_repeat_rule CHECK (repeat_rule IS NULL OR repeat_rule IN ('daily', 'weekly', 'monthly')),
    CONSTRAINT chk_calendar_event_repeat_count CHECK (repeat_count IS NULL OR repeat_count BETWEEN 1 AND 52)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS calendar_event_attendee (
    event_id BIGINT UNSIGNED NOT NULL,
    email VARCHAR(254) NOT NULL,
    user_id CHAR(36) NULL,
    response VARCHAR(10) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (event_id, email),
    CONSTRAINT fk_cea_event FOREIGN KEY (event_id) REFERENCES calendar_event(id),
    CONSTRAINT chk_cea_response CHECK (response IS NULL OR response IN ('accepted', 'declined', 'tentative'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS improvement_record (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    track_id VARCHAR(20) NOT NULL,
    content_id VARCHAR(20) NULL,
    segment_id VARCHAR(20) NULL,
    record_date DATE NOT NULL,
    action_text VARCHAR(2000) NOT NULL,
    status VARCHAR(8) NOT NULL,
    source_insight_title VARCHAR(200) NULL,
    created_by CHAR(36) NOT NULL,
    author_name VARCHAR(40) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT chk_improvement_record_status CHECK (status IN ('done', 'planned'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS improvement_effect (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    record_id BIGINT UNSIGNED NOT NULL,
    metric_label VARCHAR(200) NOT NULL,
    before_value DECIMAL(18, 4) NOT NULL,
    after_value DECIMAL(18, 4) NOT NULL,
    unit VARCHAR(20) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_improvement_effect_record FOREIGN KEY (record_id) REFERENCES improvement_record(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS checklist_state (
    user_id CHAR(36) NOT NULL,
    note_slug VARCHAR(20) NOT NULL,
    item_key VARCHAR(100) NOT NULL,
    checked TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (user_id, note_slug, item_key),
    CONSTRAINT chk_checklist_note_slug CHECK (note_slug IN ('weekly-report', 'review-ready', 'model-comparison', 'reading-reports'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 2. LMS copy tables (no cross-copy FKs to allow out-of-order event delivery)
CREATE TABLE IF NOT EXISTS learner_copy (
    user_id VARCHAR(20) NOT NULL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    source_version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    source_updated_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS guardian_consent_copy (
    user_id VARCHAR(20) NOT NULL PRIMARY KEY,
    guardian_email VARCHAR(254) NOT NULL,
    consent_flag TINYINT(1) NOT NULL,
    source_version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    source_updated_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS category_copy (
    id VARCHAR(20) NOT NULL PRIMARY KEY,
    name VARCHAR(40) NOT NULL,
    source_version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    source_updated_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS track_copy (
    track_id VARCHAR(20) NOT NULL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    category_id VARCHAR(20) NOT NULL,
    difficulty VARCHAR(12) NOT NULL,
    instructor_name VARCHAR(200) NULL,
    source_version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    source_updated_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    KEY idx_track_copy_category (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS section_copy (
    section_id VARCHAR(20) NOT NULL PRIMARY KEY,
    track_id VARCHAR(20) NOT NULL,
    title VARCHAR(200) NOT NULL,
    position INT NOT NULL,
    source_version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    source_updated_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    KEY idx_section_copy_track (track_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS content_copy (
    content_id VARCHAR(20) NOT NULL PRIMARY KEY,
    content_type VARCHAR(20) NOT NULL,
    title VARCHAR(200) NOT NULL,
    duration_sec INT NULL,
    track_id VARCHAR(20) NOT NULL,
    section_id VARCHAR(20) NULL,
    position INT NULL,
    source_version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    source_updated_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    KEY idx_content_copy_track (track_id),
    KEY idx_content_copy_section (section_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS question_copy (
    question_id VARCHAR(20) NOT NULL PRIMARY KEY,
    content_id VARCHAR(20) NOT NULL,
    position INT NOT NULL,
    prompt VARCHAR(2000) NOT NULL,
    correct_choice_index INT NOT NULL,
    source_version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    source_updated_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    KEY idx_question_copy_content (content_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS choice_copy (
    question_id VARCHAR(20) NOT NULL,
    choice_index INT NOT NULL,
    text VARCHAR(1000) NOT NULL,
    source_version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    source_updated_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (question_id, choice_index)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS concept_segment_copy (
    id VARCHAR(20) NOT NULL PRIMARY KEY,
    content_id VARCHAR(20) NOT NULL,
    start_sec INT NOT NULL,
    end_sec INT NOT NULL,
    label VARCHAR(200) NOT NULL,
    source_version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    source_updated_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    KEY idx_concept_segment_copy_content (content_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS question_segment_link_copy (
    question_id VARCHAR(20) NOT NULL PRIMARY KEY,
    segment_id VARCHAR(20) NOT NULL,
    source_version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    source_updated_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    KEY idx_qsl_copy_segment (segment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS aspect_copy (
    aspect_key VARCHAR(20) NOT NULL PRIMARY KEY,
    label VARCHAR(100) NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    source_version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    source_updated_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS learning_log_copy (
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
    received_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY idx_llc_user_time (user_id, event_time),
    KEY idx_llc_track_time (track_id, event_time),
    KEY idx_llc_content_event_time (content_id, event_name, event_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS playback_copy (
    log_id CHAR(36) NOT NULL PRIMARY KEY,
    position_sec DOUBLE NULL,
    prev_position_sec DOUBLE NULL,
    playback_rate FLOAT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS quiz_answer_detail_copy (
    log_id CHAR(36) NOT NULL,
    question_id VARCHAR(20) NOT NULL,
    selected_choice_index INT NULL,
    is_correct TINYINT(1) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (log_id, question_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS review_copy (
    review_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
    user_id VARCHAR(20) NOT NULL,
    track_id VARCHAR(20) NOT NULL,
    rating TINYINT NOT NULL,
    text VARCHAR(2000) NOT NULL,
    completed_at_review TINYINT(1) NOT NULL,
    status VARCHAR(10) NOT NULL,
    sentiment VARCHAR(10) NULL,
    sentiment_score DOUBLE NULL,
    model_name VARCHAR(100) NULL,
    model_version VARCHAR(50) NULL,
    analyzed_at DATETIME(3) NULL,
    source_created_at DATETIME(3) NOT NULL,
    source_version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    source_updated_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_review_copy_user_track (user_id, track_id),
    KEY idx_review_copy_track_updated (track_id, source_updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS review_mention_copy (
    id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
    review_id BIGINT UNSIGNED NOT NULL,
    aspect_key VARCHAR(20) NOT NULL,
    polarity VARCHAR(10) NOT NULL,
    keyword VARCHAR(200) NOT NULL,
    content_id VARCHAR(20) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY idx_rmc_review (review_id),
    KEY idx_rmc_aspect_polarity (aspect_key, polarity)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 3. Dashboard aggregation tables
CREATE TABLE IF NOT EXISTS agg_refresh (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    period_kind VARCHAR(8) NOT NULL,
    period_from DATE NOT NULL,
    period_to DATE NOT NULL,
    refreshed_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_agg_refresh_period (period_kind, period_from, period_to),
    CONSTRAINT chk_agg_refresh_kind CHECK (period_kind IN ('d7', 'd30', 'term')),
    CONSTRAINT chk_agg_refresh_range CHECK (period_from <= period_to)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS agg_track_period (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    track_id VARCHAR(20) NOT NULL,
    period_kind VARCHAR(8) NOT NULL,
    period_from DATE NOT NULL,
    period_to DATE NOT NULL,
    started_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    completed_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    review_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    rating_dist_1 BIGINT UNSIGNED NOT NULL DEFAULT 0,
    rating_dist_2 BIGINT UNSIGNED NOT NULL DEFAULT 0,
    rating_dist_3 BIGINT UNSIGNED NOT NULL DEFAULT 0,
    rating_dist_4 BIGINT UNSIGNED NOT NULL DEFAULT 0,
    rating_dist_5 BIGINT UNSIGNED NOT NULL DEFAULT 0,
    positive_mention_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    total_mention_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    avg_rating DOUBLE NULL,
    positive_review_share DOUBLE NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_agg_track_period (track_id, period_kind, period_from, period_to),
    CONSTRAINT chk_agg_track_kind CHECK (period_kind IN ('d7', 'd30', 'term')),
    CONSTRAINT chk_agg_track_range CHECK (period_from <= period_to)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS agg_content_funnel (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    content_id VARCHAR(20) NOT NULL,
    period_kind VARCHAR(8) NOT NULL,
    period_from DATE NOT NULL,
    period_to DATE NOT NULL,
    started_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    finished_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_agg_content_funnel (content_id, period_kind, period_from, period_to),
    CONSTRAINT chk_agg_funnel_kind CHECK (period_kind IN ('d7', 'd30', 'term')),
    CONSTRAINT chk_agg_funnel_range CHECK (period_from <= period_to)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS agg_watch_bin (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    content_id VARCHAR(20) NOT NULL,
    bin_start_sec INT UNSIGNED NOT NULL,
    bin_len_sec INT UNSIGNED NOT NULL DEFAULT 30,
    period_kind VARCHAR(8) NOT NULL,
    period_from DATE NOT NULL,
    period_to DATE NOT NULL,
    viewer_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    leave_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    rewind_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_agg_watch_bin (content_id, bin_start_sec, bin_len_sec, period_kind, period_from, period_to),
    CONSTRAINT chk_agg_watch_bin_len CHECK (bin_len_sec > 0),
    CONSTRAINT chk_agg_watch_kind CHECK (period_kind IN ('d7', 'd30', 'term')),
    CONSTRAINT chk_agg_watch_range CHECK (period_from <= period_to)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS agg_question (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    question_id VARCHAR(20) NOT NULL,
    period_kind VARCHAR(8) NOT NULL,
    period_from DATE NOT NULL,
    period_to DATE NOT NULL,
    response_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    correct_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    unanswered_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_agg_question (question_id, period_kind, period_from, period_to),
    CONSTRAINT chk_agg_question_kind CHECK (period_kind IN ('d7', 'd30', 'term')),
    CONSTRAINT chk_agg_question_range CHECK (period_from <= period_to)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS agg_question_choice (
    agg_question_id BIGINT UNSIGNED NOT NULL,
    choice_index INT NOT NULL,
    selection_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (agg_question_id, choice_index),
    CONSTRAINT fk_agg_question_choice_q FOREIGN KEY (agg_question_id) REFERENCES agg_question(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS agg_aspect (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    track_id VARCHAR(20) NOT NULL,
    aspect_key VARCHAR(20) NOT NULL,
    period_kind VARCHAR(8) NOT NULL,
    period_from DATE NOT NULL,
    period_to DATE NOT NULL,
    positive_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    negative_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    avg_rating_pos DOUBLE NULL,
    avg_rating_neg DOUBLE NULL,
    completed_review_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    not_completed_review_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    neg_review_completed_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    neg_review_not_completed_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_agg_aspect (track_id, aspect_key, period_kind, period_from, period_to),
    CONSTRAINT chk_agg_aspect_kind CHECK (period_kind IN ('d7', 'd30', 'term')),
    CONSTRAINT chk_agg_aspect_range CHECK (period_from <= period_to)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS agg_learner (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(20) NOT NULL,
    period_kind VARCHAR(8) NOT NULL,
    period_from DATE NOT NULL,
    period_to DATE NOT NULL,
    event_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    video_view_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    quiz_attempt_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    avg_quiz_score DOUBLE NULL,
    progress_json JSON NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_agg_learner (user_id, period_kind, period_from, period_to),
    CONSTRAINT chk_agg_learner_kind CHECK (period_kind IN ('d7', 'd30', 'term')),
    CONSTRAINT chk_agg_learner_range CHECK (period_from <= period_to)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS agg_category (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    scope_key VARCHAR(20) NOT NULL,
    period_kind VARCHAR(8) NOT NULL,
    period_from DATE NOT NULL,
    period_to DATE NOT NULL,
    track_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    sum_started BIGINT UNSIGNED NOT NULL DEFAULT 0,
    sum_completed BIGINT UNSIGNED NOT NULL DEFAULT 0,
    mean_completion_rate DOUBLE NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_agg_category (scope_key, period_kind, period_from, period_to),
    CONSTRAINT chk_agg_category_kind CHECK (period_kind IN ('d7', 'd30', 'term')),
    CONSTRAINT chk_agg_category_range CHECK (period_from <= period_to)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 4. Report drafts, AI Lab report creation, parent mail, export, outbox/inbox, idempotency
CREATE TABLE IF NOT EXISTS lab_report_creation (
    request_id CHAR(36) NOT NULL PRIMARY KEY,
    requested_by CHAR(36) NOT NULL,
    status VARCHAR(12) NOT NULL,
    document_id CHAR(36) NULL,
    attempt_count INT UNSIGNED NOT NULL DEFAULT 0,
    last_error_code VARCHAR(100) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_lab_report_creation_doc (document_id),
    CONSTRAINT fk_lab_report_creation_doc FOREIGN KEY (document_id) REFERENCES document(id),
    CONSTRAINT chk_lab_report_creation_status CHECK (status IN ('processing', 'completed', 'failed', 'cancelled'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS report_draft (
    id CHAR(36) NOT NULL PRIMARY KEY,
    created_by CHAR(36) NOT NULL,
    track_id VARCHAR(20) NOT NULL,
    period_kind VARCHAR(8) NOT NULL,
    period_from DATE NOT NULL,
    period_to DATE NOT NULL,
    agg_refreshed_at DATETIME(3) NOT NULL,
    report_data JSON NOT NULL,
    report_data_version INT NOT NULL,
    generator_model VARCHAR(50) NULL,
    sentence_generated_at DATETIME(3) NOT NULL,
    text_source VARCHAR(8) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_report_draft_user_track_period (created_by, track_id, period_kind),
    CONSTRAINT chk_report_draft_period CHECK (period_kind IN ('d7', 'd30', 'term')),
    CONSTRAINT chk_report_draft_source CHECK (text_source IN ('model', 'template'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS parent_mail_request (
    id CHAR(36) NOT NULL PRIMARY KEY,
    document_id CHAR(36) NOT NULL,
    learner_user_id VARCHAR(20) NOT NULL,
    recipient_email VARCHAR(254) NOT NULL,
    mode VARCHAR(10) NOT NULL,
    scheduled_at DATETIME(3) NULL,
    requested_by CHAR(36) NOT NULL,
    idempotency_key VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL,
    delivery_status VARCHAR(20) NOT NULL DEFAULT 'unknown',
    next_attempt_at DATETIME(3) NULL,
    claim_token CHAR(36) NULL,
    claim_expires_at DATETIME(3) NULL,
    completed_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_parent_mail_idempotency (idempotency_key),
    KEY idx_parent_mail_status_sched (status, scheduled_at),
    KEY idx_parent_mail_status_next (status, next_attempt_at),
    CONSTRAINT fk_parent_mail_doc FOREIGN KEY (document_id) REFERENCES document(id),
    CONSTRAINT chk_parent_mail_mode CHECK (mode IN ('manual', 'scheduled')),
    CONSTRAINT chk_parent_mail_status CHECK (status IN (
        'requested', 'scheduled', 'checking_consent', 'sending',
        'sent', 'blocked_no_consent', 'deferred', 'failed', 'result_unknown'
    )),
    CONSTRAINT chk_parent_mail_delivery CHECK (delivery_status IN ('unknown', 'delivered', 'bounced'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS parent_mail_attempt (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    request_id CHAR(36) NOT NULL,
    attempt_no INT NOT NULL,
    consent_result VARCHAR(11) NOT NULL,
    ses_message_id VARCHAR(255) NULL,
    error_code VARCHAR(100) NULL,
    attempted_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_parent_mail_attempt_req_no (request_id, attempt_no),
    CONSTRAINT fk_parent_mail_attempt_req FOREIGN KEY (request_id) REFERENCES parent_mail_request(id),
    CONSTRAINT chk_parent_mail_consent CHECK (consent_result IN ('granted', 'denied', 'unavailable'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS export_job (
    id CHAR(36) NOT NULL PRIMARY KEY,
    job_type VARCHAR(20) NOT NULL,
    target_document_id CHAR(36) NULL,
    csv_filter JSON NULL,
    requested_by CHAR(36) NOT NULL,
    idempotency_key VARCHAR(100) NOT NULL,
    status VARCHAR(10) NOT NULL,
    s3_object_key VARCHAR(500) NULL,
    file_name VARCHAR(200) NOT NULL,
    error_code VARCHAR(50) NULL,
    completed_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_export_job_idempotency (idempotency_key),
    CONSTRAINT chk_export_job_type CHECK (job_type IN ('document_pdf', 'learning_log_csv')),
    CONSTRAINT chk_export_job_status CHECK (status IN ('requested', 'running', 'completed', 'failed'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS document_outbox (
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
    CONSTRAINT chk_document_outbox_status CHECK (publish_status IN ('pending', 'published'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS document_inbox (
    event_id CHAR(36) NOT NULL,
    consumer_name VARCHAR(30) NOT NULL,
    event_type VARCHAR(50) NOT NULL,
    source_service VARCHAR(30) NOT NULL,
    status VARCHAR(10) NOT NULL,
    failure_count INT NOT NULL DEFAULT 0,
    last_error_code VARCHAR(50) NULL,
    aggregate_version BIGINT NULL,
    source_updated_at DATETIME(3) NULL,
    received_at DATETIME(3) NOT NULL,
    processed_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (event_id, consumer_name),
    CONSTRAINT chk_document_inbox_status CHECK (status IN ('processing', 'completed', 'failed'))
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
    CONSTRAINT chk_document_idempotency_status CHECK (status IN ('processing', 'completed'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
