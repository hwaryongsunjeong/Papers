CREATE TABLE course_review (
 review_id CHAR(36) PRIMARY KEY, user_id VARCHAR(20) NOT NULL, track_id VARCHAR(20) NOT NULL,
 rating TINYINT UNSIGNED NOT NULL, text VARCHAR(2000) NOT NULL,
 completed_at_review BOOLEAN NOT NULL, version INT UNSIGNED NOT NULL, text_version INT UNSIGNED NOT NULL,
 analysis JSON NOT NULL, mentions JSON NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE(user_id,track_id), FOREIGN KEY(user_id) REFERENCES learner(user_id), FOREIGN KEY(track_id) REFERENCES track(track_id),
 INDEX(track_id,created_at,review_id), INDEX(track_id,rating,created_at,review_id),
 CHECK(rating BETWEEN 1 AND 5), CHECK(CHAR_LENGTH(TRIM(text)) BETWEEN 1 AND 2000), CHECK(completed_at_review IN (0,1))
);
CREATE TABLE review_request (
 request_id CHAR(36) PRIMARY KEY, user_id VARCHAR(20) NOT NULL, track_id VARCHAR(20) NOT NULL,
 request_hash CHAR(64) NOT NULL, review_id CHAR(36) NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 FOREIGN KEY(review_id) REFERENCES course_review(review_id)
);
