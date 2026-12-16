CREATE TABLE document_status_history (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 document_id CHAR(36) NOT NULL,
 prev_status VARCHAR(10) NULL,
 new_status VARCHAR(10) NOT NULL,
 actor_user_id CHAR(36) NOT NULL,
 actor_name VARCHAR(40) NOT NULL,
 rejection_reason VARCHAR(2000) NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 FOREIGN KEY(document_id) REFERENCES document(id),
 INDEX document_history_order(document_id,id)
);
CREATE TABLE comment (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 document_id CHAR(36) NOT NULL,
 author_user_id CHAR(36) NOT NULL,
 author_name VARCHAR(40) NOT NULL,
 author_role_in_doc VARCHAR(8) NULL,
 text VARCHAR(4000) NOT NULL,
 parent_comment_id BIGINT UNSIGNED NULL,
 comment_type VARCHAR(10) NOT NULL,
 edited_at DATETIME(3) NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 FOREIGN KEY(document_id) REFERENCES document(id),
 FOREIGN KEY(parent_comment_id) REFERENCES comment(id),
 CHECK(author_role_in_doc IS NULL OR author_role_in_doc IN ('author','reviewer','cc')),
 CHECK(comment_type IN ('general','rejection')),
 INDEX document_comment_order(document_id,id)
);
CREATE TABLE notification (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 recipient_user_id CHAR(36) NOT NULL,
 document_id CHAR(36) NOT NULL,
 document_title VARCHAR(120) NOT NULL,
 type VARCHAR(16) NOT NULL,
 read_at DATETIME(3) NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 FOREIGN KEY(document_id) REFERENCES document(id),
 CHECK(type IN ('review-request','approve','reject','comment')),
 INDEX notification_recipient(recipient_user_id,read_at)
);
