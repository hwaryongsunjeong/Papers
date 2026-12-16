CREATE TABLE document_lms_review (
 review_id CHAR(36) PRIMARY KEY, user_id VARCHAR(20) NOT NULL, track_id VARCHAR(20) NOT NULL,
 rating TINYINT UNSIGNED NOT NULL, text VARCHAR(2000) NOT NULL, completed_at_review BOOLEAN NOT NULL,
 source_version INT UNSIGNED NOT NULL, source_created_at DATETIME(3) NOT NULL, source_updated_at DATETIME(3) NOT NULL,
 analysis JSON NOT NULL, mentions JSON NOT NULL, source_hash CHAR(64) NOT NULL,
 UNIQUE(user_id,track_id), INDEX(track_id,source_created_at),
 CHECK(rating BETWEEN 1 AND 5), CHECK(completed_at_review IN (0,1))
);
