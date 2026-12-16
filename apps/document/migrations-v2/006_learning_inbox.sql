CREATE TABLE document_inbox (
 event_id CHAR(36) NOT NULL, consumer_name VARCHAR(50) NOT NULL,
 event_type VARCHAR(100) NOT NULL, source_hash CHAR(64) NOT NULL,
 processed_at DATETIME(3), PRIMARY KEY(event_id,consumer_name)
);
CREATE TABLE document_learning_log (
 log_id CHAR(36) PRIMARY KEY, event_time DATETIME(3) NOT NULL,
 user_id VARCHAR(20) NOT NULL, content_id VARCHAR(20) NOT NULL,
 event_name VARCHAR(30) NOT NULL, progress_status INT NOT NULL, score INT,
 schema_version VARCHAR(10) NOT NULL, batch_id VARCHAR(20), device_os VARCHAR(20) NOT NULL,
 content_type VARCHAR(20) NOT NULL, track_id VARCHAR(20) NOT NULL,
 received_at DATETIME(3) NOT NULL, source_hash CHAR(64) NOT NULL,
 copied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 INDEX document_learning_user(user_id,event_time), INDEX document_learning_track(track_id,event_time),
 CHECK(progress_status BETWEEN 0 AND 100), CHECK(score IS NULL OR score BETWEEN 0 AND 100)
);
-- No FK to the log: separate queues may deliver detail before its log.
CREATE TABLE document_learning_detail (
 log_id CHAR(36) PRIMARY KEY, playback JSON, answers JSON, source_hash CHAR(64) NOT NULL,
 copied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);
