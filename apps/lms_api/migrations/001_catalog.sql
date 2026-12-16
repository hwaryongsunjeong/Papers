CREATE TABLE category (
 id VARCHAR(20) PRIMARY KEY,
 name VARCHAR(40) NOT NULL UNIQUE
);
CREATE TABLE track (
 track_id VARCHAR(20) PRIMARY KEY,
 title VARCHAR(200) NOT NULL,
 category_id VARCHAR(20) NOT NULL,
 difficulty VARCHAR(12) NOT NULL,
 instructor_name VARCHAR(200), subtitle VARCHAR(200), instructor_bio VARCHAR(2000),
 description JSON NOT NULL, goals JSON NOT NULL, audience JSON NOT NULL, tags JSON NOT NULL,
 thumbnail_theme VARCHAR(20), badge VARCHAR(20), grade_label VARCHAR(100), updated_label VARCHAR(100),
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 FOREIGN KEY (category_id) REFERENCES category(id),
 CHECK (difficulty IN ('basic','intermediate','advanced'))
);
CREATE TABLE section (
 section_id VARCHAR(20) PRIMARY KEY, track_id VARCHAR(20) NOT NULL,
 title VARCHAR(200) NOT NULL, position INT NOT NULL,
 UNIQUE(track_id, position), UNIQUE(section_id, track_id),
 FOREIGN KEY (track_id) REFERENCES track(track_id), CHECK (position > 0)
);
CREATE TABLE content (
 content_id VARCHAR(20) PRIMARY KEY, content_type VARCHAR(20) NOT NULL,
 difficulty VARCHAR(12) NOT NULL, track_name VARCHAR(200) NOT NULL,
 track_id VARCHAR(20) NOT NULL, section_id VARCHAR(20), position INT,
 title VARCHAR(200) NOT NULL, duration_sec INT, summary VARCHAR(2000),
 track_content_guard VARCHAR(20) GENERATED ALWAYS AS (CASE WHEN content_type='track' THEN track_id ELSE NULL END) STORED,
 UNIQUE(track_content_guard), UNIQUE(section_id, position),
 FOREIGN KEY(track_id) REFERENCES track(track_id),
 FOREIGN KEY(section_id, track_id) REFERENCES section(section_id, track_id),
 CHECK(content_type IN ('track','video','quiz')),
 CHECK(difficulty IN ('basic','intermediate','advanced')),
 CHECK((content_type='track' AND section_id IS NULL AND position IS NULL) OR (content_type<>'track' AND section_id IS NOT NULL AND position IS NOT NULL AND position > 0)),
 CHECK((content_type='video' AND duration_sec IS NOT NULL AND duration_sec > 0) OR (content_type<>'video' AND duration_sec IS NULL))
);
CREATE TABLE question (
 question_id VARCHAR(20) PRIMARY KEY, content_id VARCHAR(20) NOT NULL,
 position INT NOT NULL, prompt VARCHAR(2000) NOT NULL,
 correct_choice_index INT NOT NULL, explanation VARCHAR(2000),
 UNIQUE(content_id, position), FOREIGN KEY(content_id) REFERENCES content(content_id),
 CHECK(position > 0), CHECK(correct_choice_index >= 0)
);
CREATE TABLE choice (
 question_id VARCHAR(20) NOT NULL, choice_index INT NOT NULL, text VARCHAR(1000) NOT NULL,
 PRIMARY KEY(question_id, choice_index), FOREIGN KEY(question_id) REFERENCES question(question_id), CHECK(choice_index >= 0)
);
