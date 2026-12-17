-- Apply once to the AI LAB schema BEFORE deploying the cancellation API/executor.
-- Additive: existing status CHECK constraints and old application versions stay compatible.
ALTER TABLE lab_run
  ADD COLUMN cancel_requested_at DATETIME(3) NULL,
  ADD COLUMN cancelled_at DATETIME(3) NULL;
