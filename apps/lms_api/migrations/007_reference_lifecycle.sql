ALTER TABLE track ADD COLUMN retired_at DATETIME(3) NULL;
ALTER TABLE lms_reference_state ADD COLUMN removed_at DATETIME(3) NULL;
