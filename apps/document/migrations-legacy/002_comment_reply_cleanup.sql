ALTER TABLE comments DROP FOREIGN KEY comments_ibfk_2, ADD CONSTRAINT comments_parent_fk FOREIGN KEY (parent_id) REFERENCES comments(id) ON DELETE CASCADE;
