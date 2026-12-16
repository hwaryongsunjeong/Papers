CREATE TABLE learner (
 user_id VARCHAR(20) PRIMARY KEY, name VARCHAR(100) NOT NULL,
 join_date DATETIME(3) NOT NULL, activity_level VARCHAR(4) NOT NULL,
 monthly_sessions INT NOT NULL, preferred_device_os VARCHAR(20) NOT NULL,
 CHECK(activity_level IN ('low','mid','high')), CHECK(monthly_sessions >= 0),
 CHECK(preferred_device_os IN ('Windows','macOS','Linux','Android','iOS','Other'))
);
CREATE TABLE guardian_consent (
 user_id VARCHAR(20) PRIMARY KEY, guardian_email VARCHAR(254) NOT NULL,
 consent_flag BOOLEAN NOT NULL, consent_updated_at DATETIME(3) NOT NULL,
 FOREIGN KEY(user_id) REFERENCES learner(user_id), CHECK(consent_flag IN (0,1))
);
CREATE TABLE enrollment (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id VARCHAR(20) NOT NULL, track_id VARCHAR(20) NOT NULL,
 enrolled_at DATETIME(3) NOT NULL, last_content_id VARCHAR(20), completed_at DATETIME(3),
 UNIQUE(user_id,track_id), FOREIGN KEY(user_id) REFERENCES learner(user_id),
 FOREIGN KEY(track_id) REFERENCES track(track_id), FOREIGN KEY(last_content_id) REFERENCES content(content_id)
);
CREATE TABLE completion (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id VARCHAR(20) NOT NULL, content_id VARCHAR(20) NOT NULL, completed_at DATETIME(3) NOT NULL,
 UNIQUE(user_id,content_id), FOREIGN KEY(user_id) REFERENCES learner(user_id),
 FOREIGN KEY(content_id) REFERENCES content(content_id)
);
