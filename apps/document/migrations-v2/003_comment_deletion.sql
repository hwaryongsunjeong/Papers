ALTER TABLE comment ADD COLUMN deleted_at DATETIME(3) NULL;
CREATE INDEX comment_parent_active ON comment(document_id,parent_comment_id,deleted_at);
