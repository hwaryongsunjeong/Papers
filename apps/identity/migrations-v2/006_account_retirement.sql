ALTER TABLE app_user
  ADD COLUMN deletion_due_at DATETIME(3) NULL,
  ADD COLUMN deleted_at DATETIME(3) NULL,
  ADD COLUMN deleted_by CHAR(36) NULL,
  ADD INDEX app_user_due (is_active,deleted_at,deletion_due_at,id),
  ADD INDEX app_user_retired (deleted_at,id),
  ADD CONSTRAINT app_user_retired_state CHECK (deleted_at IS NULL OR (is_active=0 AND role IN ('STAFF','LEAD') AND deletion_due_at IS NULL));

-- No historical deactivation timestamp exists. Give existing members the full grace period.
UPDATE app_user SET deletion_due_at=TIMESTAMPADD(DAY,30,UTC_TIMESTAMP(3)),updated_at=updated_at
WHERE is_active=0 AND role IN ('STAFF','LEAD') AND deleted_at IS NULL AND deletion_due_at IS NULL;
