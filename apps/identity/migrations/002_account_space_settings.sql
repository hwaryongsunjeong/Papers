ALTER TABLE users ADD COLUMN profile_json JSON NULL;
ALTER TABLE spaces ADD COLUMN settings_json JSON NULL, ADD COLUMN deleted_at DATETIME(3) NULL;
ALTER TABLE spaces ADD COLUMN active_name VARCHAR(120) GENERATED ALWAYS AS (IF(deleted_at IS NULL, name, NULL)) STORED, DROP INDEX company_space, ADD UNIQUE KEY company_active_space (company_id,active_name);
