-- Document-owned personal checklist state; no cross-service foreign key to Identity.
CREATE TABLE work_note_check (
 user_id CHAR(36) NOT NULL,
 note_slug VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 item_id VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 checked_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 PRIMARY KEY(user_id,note_slug,item_id)
);
