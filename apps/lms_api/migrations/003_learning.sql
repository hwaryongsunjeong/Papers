ALTER TABLE enrollment ADD COLUMN last_event_time DATETIME(3);
CREATE TABLE learning_log (
 log_id CHAR(36) PRIMARY KEY, event_time DATETIME(3) NOT NULL,
 user_id VARCHAR(20) NOT NULL, content_id VARCHAR(20) NOT NULL,
 event_name VARCHAR(30) NOT NULL, progress_status INT NOT NULL, score INT,
 schema_version VARCHAR(10) NOT NULL, batch_id VARCHAR(20), device_os VARCHAR(20) NOT NULL,
 content_type VARCHAR(20) NOT NULL, track_id VARCHAR(20) NOT NULL,
 position_sec DOUBLE, previous_position_sec DOUBLE, playback_rate DOUBLE,
 received_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 request_hash CHAR(64) NOT NULL, result JSON NOT NULL,
 FOREIGN KEY(user_id) REFERENCES learner(user_id), FOREIGN KEY(content_id) REFERENCES content(content_id),
 INDEX(user_id,track_id,event_time), CHECK(progress_status BETWEEN 0 AND 100), CHECK(score IS NULL OR score BETWEEN 0 AND 100)
);
CREATE TABLE content_progress (
 user_id VARCHAR(20) NOT NULL, content_id VARCHAR(20) NOT NULL,
 position_sec DOUBLE NOT NULL DEFAULT 0, watched_sec DOUBLE NOT NULL DEFAULT 0,
 event_time DATETIME(3) NOT NULL, PRIMARY KEY(user_id,content_id),
 FOREIGN KEY(user_id) REFERENCES learner(user_id), FOREIGN KEY(content_id) REFERENCES content(content_id)
);
CREATE TABLE quiz_response (
 log_id CHAR(36) NOT NULL, question_id VARCHAR(20) NOT NULL,
 choice_index INT, correct BOOLEAN NOT NULL,
 PRIMARY KEY(log_id,question_id), FOREIGN KEY(log_id) REFERENCES learning_log(log_id),
 FOREIGN KEY(question_id) REFERENCES question(question_id)
);
CREATE TABLE lms_outbox (
 event_id CHAR(36) PRIMARY KEY, log_id CHAR(36) NOT NULL, event_type VARCHAR(50) NOT NULL,
 payload JSON NOT NULL, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), published_at DATETIME(3),
 UNIQUE(log_id,event_type), FOREIGN KEY(log_id) REFERENCES learning_log(log_id)
);

CREATE TABLE learning_lock (user_id VARCHAR(20) PRIMARY KEY, FOREIGN KEY(user_id) REFERENCES learner(user_id));
