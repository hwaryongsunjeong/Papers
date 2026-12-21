CREATE TABLE password_reset_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  target_user_id CHAR(36) NOT NULL,
  reset_by CHAR(36) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY password_reset_target_time (target_user_id, created_at),
  CONSTRAINT password_reset_target_fk FOREIGN KEY (target_user_id) REFERENCES app_user(id),
  CONSTRAINT password_reset_actor_fk FOREIGN KEY (reset_by) REFERENCES app_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
