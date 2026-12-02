-- 15팀 MySQL 테이블. 다시 실행해도 된다 (테이블은 있으면 두고, LMS 예시 데이터만 새로 넣음)
-- 실행: mysql -u team15 -p team15 < schema.sql

-- 숭실대 통합로그인으로 들어온 학번
CREATE TABLE IF NOT EXISTS users (
  student_id    VARCHAR(20) PRIMARY KEY,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) DEFAULT CHARSET = utf8mb4;

-- 캘린더 일정(event)과 할 일(task). 학번별로 저장, 할 일은 마감일이 없을 수 있음
CREATE TABLE IF NOT EXISTS planner_items (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  student_id VARCHAR(20) NOT NULL,
  type       ENUM('event', 'task') NOT NULL,
  title      VARCHAR(120) NOT NULL,
  due_date   DATE NULL,
  done       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES users (student_id) ON DELETE CASCADE,
  INDEX (student_id, due_date)
) DEFAULT CHARSET = utf8mb4;

-- 공지 캐시: 출처별 최신 공지 1개 (notices.py가 가져올 때마다 갱신, 서버를 다시 켜면 여기서 읽음)
CREATE TABLE IF NOT EXISTS notices (
  source      VARCHAR(50) PRIMARY KEY,
  title       TEXT NOT NULL,
  url         TEXT NOT NULL,
  posted      VARCHAR(20) NOT NULL,
  description TEXT NOT NULL,
  fetched_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) DEFAULT CHARSET = utf8mb4;

-- LMS 일정 · 과제: 실제 LMS 연동이 아닌 시연용 예시 데이터 (시각은 한국 시간)
CREATE TABLE IF NOT EXISTS lms_items (
  id     INT AUTO_INCREMENT PRIMARY KEY,
  type   ENUM('assignment', 'class', 'exam') NOT NULL,
  course VARCHAR(100) NOT NULL,
  title  VARCHAR(200) NOT NULL,
  due_at DATETIME NOT NULL,
  url    VARCHAR(500) NOT NULL
) DEFAULT CHARSET = utf8mb4;

DELETE FROM lms_items;
INSERT INTO lms_items (type, course, title, due_at, url) VALUES
  ('assignment', '웹프로그래밍',   '팀 프로젝트 최종 산출물 제출',  '2026-12-04 21:00:00', 'https://canvas.ssu.ac.kr/'),
  ('class',      '웹프로그래밍',   '기말 프로젝트 발표',           '2026-12-07 10:30:00', 'https://canvas.ssu.ac.kr/'),
  ('assignment', '자료구조',       '과제 6: 그래프 탐색',          '2026-12-08 23:59:00', 'https://canvas.ssu.ac.kr/'),
  ('exam',       '선형대수',       '기말고사',                    '2026-12-11 13:00:00', 'https://canvas.ssu.ac.kr/'),
  ('assignment', '인공지능개론',   '텀 프로젝트 보고서',           '2026-12-14 23:59:00', 'https://canvas.ssu.ac.kr/');
