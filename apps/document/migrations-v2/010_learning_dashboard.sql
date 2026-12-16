-- Materialized query tables. Replaced atomically by the daily aggregation worker.
CREATE TABLE document_learning_period (
 kind VARCHAR(10) PRIMARY KEY,
 from_at DATETIME(3) NOT NULL, to_at DATETIME(3) NOT NULL,
 refreshed_at DATETIME(3) NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
);
CREATE TABLE document_learning_user_rollup (
 period_kind VARCHAR(10) NOT NULL, user_id VARCHAR(20) NOT NULL,
 name VARCHAR(100) NOT NULL, consent_granted BOOLEAN NOT NULL,
 events BIGINT UNSIGNED NOT NULL, video_views BIGINT UNSIGNED NOT NULL,
 quiz_attempts BIGINT UNSIGNED NOT NULL, score_sum BIGINT UNSIGNED NOT NULL,
 score_count BIGINT UNSIGNED NOT NULL, last_event_at DATETIME(3) NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 PRIMARY KEY(period_kind,user_id)
);
CREATE TABLE document_learning_progress_rollup (
 period_kind VARCHAR(10) NOT NULL, user_id VARCHAR(20) NOT NULL, track_id VARCHAR(20) NOT NULL,
 title VARCHAR(200) NOT NULL, progress INT UNSIGNED NOT NULL,
 completed BOOLEAN NOT NULL, in_cohort BOOLEAN NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 PRIMARY KEY(period_kind,user_id,track_id),
 INDEX learning_progress_track(period_kind,track_id,in_cohort),
 CHECK(progress BETWEEN 0 AND 100)
);
-- Preserve completion once observed, even if the current curriculum grows later.
CREATE TABLE document_learning_track_completion (
 user_id VARCHAR(20) NOT NULL, track_id VARCHAR(20) NOT NULL,
 completed_at DATETIME(3) NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 PRIMARY KEY(user_id,track_id)
);
ALTER TABLE document_learning_log
 ADD INDEX document_learning_time(event_time,log_id),
 ADD INDEX document_learning_completion(user_id,track_id,content_id,event_name,event_time);
