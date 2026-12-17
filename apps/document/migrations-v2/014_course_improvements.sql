CREATE TABLE course_improvement (
 id CHAR(36) NOT NULL PRIMARY KEY,
 track_id VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 content_id VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NULL,
 action TEXT NOT NULL,
 action_date DATE NOT NULL,
 status VARCHAR(12) NOT NULL,
 author_user_id CHAR(36) NOT NULL,
 author_name VARCHAR(40) NOT NULL,
 version INT UNSIGNED NOT NULL DEFAULT 1,
 request_id CHAR(36) NOT NULL,
 request_hash CHAR(64) NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 deleted_at DATETIME(3) NULL,
 UNIQUE KEY improvement_request(author_user_id,request_id),
 INDEX improvement_list(track_id,deleted_at,action_date,id),
 CHECK(status IN ('planned','completed'))
);
