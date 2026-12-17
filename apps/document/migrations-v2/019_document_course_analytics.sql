-- A generation is published atomically; JSON contains aggregate counts, not learner PII.
CREATE TABLE document_course_analytics_period (
 kind VARCHAR(10) PRIMARY KEY,
 generation CHAR(36) NOT NULL,
 from_at DATETIME(3) NOT NULL,
 to_at DATETIME(3) NOT NULL,
 refreshed_at DATETIME(3) NOT NULL,
 CHECK(kind IN ('d7','d30','term'))
);
CREATE TABLE document_course_analytics (
 period_kind VARCHAR(10) NOT NULL,
 track_id VARCHAR(20) NOT NULL,
 payload JSON NOT NULL,
 PRIMARY KEY(period_kind,track_id)
);
