ALTER TABLE library_item
 ADD COLUMN description VARCHAR(1000) NOT NULL DEFAULT '',
 ADD COLUMN category_label VARCHAR(120) NOT NULL DEFAULT '일반',
 ADD COLUMN readonly BOOLEAN NOT NULL DEFAULT FALSE,
 ADD COLUMN author_name VARCHAR(40) NULL,
 ADD COLUMN version INT NOT NULL DEFAULT 1,
 ADD COLUMN updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 ADD INDEX library_visibility(scope,author_user_id,deleted_at);
CREATE TABLE library_favorite (
 user_id CHAR(36) NOT NULL,
 library_item_id BIGINT UNSIGNED NOT NULL,
 PRIMARY KEY(user_id,library_item_id),
 FOREIGN KEY(library_item_id) REFERENCES library_item(id)
);
ALTER TABLE library_recent_use
 ADD COLUMN department_key VARCHAR(20) NOT NULL DEFAULT 'service',
 DROP PRIMARY KEY,
 ADD PRIMARY KEY(user_id,department_key,library_item_id);
UPDATE library_recent_use r JOIN library_item i ON i.id=r.library_item_id
 SET r.department_key='lab' WHERE i.scope='lab';
