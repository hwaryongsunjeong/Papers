-- A single transactional mutation lock serializes calendar permissions and reservations.
CREATE TABLE calendar_write_lock (id INT PRIMARY KEY);
INSERT INTO calendar_write_lock(id) VALUES(1);
CREATE TABLE calendar (
 id CHAR(36) PRIMARY KEY, name VARCHAR(100) NOT NULL, color CHAR(7) NOT NULL,
 scope VARCHAR(10) NOT NULL, department_key VARCHAR(20) NULL,
 owner_user_id CHAR(36) NOT NULL, owner_name VARCHAR(40) NOT NULL,
 builtin_key VARCHAR(50) NULL UNIQUE,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 CHECK((scope='team' AND department_key IN ('service','lab')) OR (scope='personal' AND department_key IS NULL)),
 INDEX calendar_visible(scope,department_key,owner_user_id)
);
CREATE TABLE facility (
 id CHAR(36) PRIMARY KEY, name VARCHAR(100) NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
);
CREATE TABLE calendar_event (
 id CHAR(36) PRIMARY KEY,calendar_id CHAR(36) NOT NULL,title VARCHAR(300) NOT NULL,
 start_at DATETIME(3) NOT NULL,end_at DATETIME(3) NOT NULL,all_day BOOLEAN NOT NULL,
 kind VARCHAR(10) NOT NULL,document_id CHAR(36) NULL,description VARCHAR(4000) NULL,
 location VARCHAR(300) NULL,meeting_url VARCHAR(2000) NULL,facility_id CHAR(36) NULL,
 series_id CHAR(36) NULL,repeat_rule VARCHAR(10) NULL,repeat_count INT NULL,
 author_user_id CHAR(36) NOT NULL,author_name VARCHAR(40) NOT NULL,version INT NOT NULL DEFAULT 1,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 FOREIGN KEY(calendar_id) REFERENCES calendar(id),FOREIGN KEY(facility_id) REFERENCES facility(id),
 CHECK(end_at>=start_at),CHECK(kind IN ('general','report','review')),CHECK(version>0),
 CHECK(repeat_count IS NULL OR repeat_count BETWEEN 1 AND 52),
 INDEX calendar_event_window(calendar_id,start_at,end_at),INDEX calendar_event_series(series_id),INDEX calendar_event_facility(facility_id,start_at,end_at)
);
CREATE TABLE calendar_event_attendee (
 event_id CHAR(36) NOT NULL,email VARCHAR(254) COLLATE utf8mb4_0900_bin NOT NULL,response VARCHAR(10) NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 PRIMARY KEY(event_id,email),FOREIGN KEY(event_id) REFERENCES calendar_event(id) ON DELETE CASCADE,
 CHECK(response IS NULL OR response IN ('accepted','declined','tentative'))
);
CREATE TABLE calendar_member_favorite (
 user_id CHAR(36) NOT NULL,email VARCHAR(254) COLLATE utf8mb4_0900_bin NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 PRIMARY KEY(user_id,email)
);
