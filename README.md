# web_programming_team15

숭실대 올인원: 홍보센터 · 단과대 · 인스타그램 공지와 내 일정 · 할 일을 한 화면에서 보는 웹 서비스 (웹프로그래밍 15팀)

- 프론트엔드: HTML · CSS · JavaScript, Bootstrap 5
- 백엔드: Flask (`server.py`)
- DB: MySQL

## 실행

HTML 파일을 직접 열지 말고 반드시 서버로 엽니다. 학교 통합로그인이 `http://localhost:5500`으로 돌아오기 때문에 포트도 바꾸지 않습니다.

1. **MySQL 설치 · 실행**
   - Mac: `brew install mysql` → `brew services start mysql`
   - Windows: [MySQL Installer](https://dev.mysql.com/downloads/installer/)로 MySQL Server 설치
2. **DB와 계정 만들기** (`비밀번호`는 직접 정한 값)
   ```sql
   -- mysql -u root -p 로 접속해서 실행
   CREATE DATABASE team15 CHARACTER SET utf8mb4;
   CREATE USER 'team15'@'localhost' IDENTIFIED BY '비밀번호';
   GRANT ALL ON team15.* TO 'team15'@'localhost';
   ```
3. **테이블 만들기**: `mysql -u team15 -p team15 < schema.sql`
4. **`.env` 만들기**: `.env.example`을 `.env`로 복사하고 `SECRET_KEY`, `MYSQL_PASSWORD`를 채웁니다. `.env`는 git에 올리지 않습니다.
5. **패키지 설치 · 서버 실행**
   ```bash
   python -m venv .venv
   source .venv/bin/activate        # Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   python server.py
   ```
6. 브라우저에서 http://localhost:5500 을 엽니다.

**PyCharm:** 레포 폴더를 열고 Python 인터프리터를 `.venv`로 지정한 뒤 `server.py`를 실행합니다.

## 페이지

### 개인 LMS 캘린더 가져오기

로그인 후 캘린더에서 **LMS 캘린더 가져오기**를 열고 Canvas의 **Calendar → Calendar Feed**에서 다운로드한 ICS 파일을 선택합니다. 가져온 목록은 같은 브라우저·출처에서 학번별로 저장되어 캘린더와 대시보드에서 공통으로 사용합니다. 개인 피드 주소를 입력하거나 서버에 파일을 업로드할 필요가 없습니다. 파일을 다시 가져오면 이전 목록을 교체하고, 목록을 지우면 서버의 시연 데이터로 돌아갑니다.

시간 지정 일정은 한국 시각으로, 종일 일정은 시작 날짜에 표시합니다. 별도의 반복 규칙을 가진 이벤트는 제외하고 건수를 안내합니다. Canvas 피드에 들어 있지 않은 동영상 마감은 가져올 수 없습니다. 파서는 ical.js 2.2.1이며 라이선스는 scripts/vendor/ical-LICENSE.txt에 있습니다.

| 페이지 | 로그인 전 | 로그인 후 |
|---|---|---|
| 랜딩 `index.html` | 소개, u-SAINT 로그인, 둘러보기 | "대시보드로 이동", 로그아웃 |
| 대시보드 `layout.html` | 최신 공지 | + 마감 임박(LMS · 할 일, 7일 이내), 미완료 할 일(체크하면 완료), 이번 주 일정 |
| 캘린더 `calendar.html` | 빈 달력 | 월간 / 주간 보기, 날짜별 일정 추가 · 삭제, 할 일 마감 · LMS 일정 함께 표시 |
| 할 일 `todo.html` | — | 추가 · 완료 · 삭제, 마감일, 상태 필터 |
| 공지사항 `notice.html` | 출처별 최신 공지, 출처별 원본(iframe), 제목 검색 | 같음 |

## 파일 구조

| 파일 | 역할 |
|---|---|
| `index.html` · `layout.html` · `calendar.html` · `todo.html` · `notice.html` | 랜딩 · 대시보드 · 캘린더 · 할 일 · 공지사항 |
| `css/layout.css` | 디자인 값(색 · 모서리 · 폰트), 사이드바, 페이지 제목 줄 |
| `css/bootstrap-theme.css` | Bootstrap 기본값을 `layout.css`의 디자인 값으로 맞춤 |
| `css/landing.css` · `dashboard.css` · `planner.css` · `notice.css` | 페이지별 (Bootstrap으로 안 되는 부분만) |
| `scripts/common.js` | 서버 API 호출, 날짜 처리 |
| `scripts/auth.js` | 로그인 상태를 랜딩 버튼 · 사이드바 프로필에 반영 |
| `scripts/dashboard.js` · `planner.js` · `notice.js` | 대시보드 · 캘린더와 할 일 · 공지사항 |
| `server.py` | Flask 앱, 공지 수집 (가져온 공지는 MySQL에 저장, 서버를 다시 켜면 저장된 공지부터 보여 줌) |
| `pages.py` | 페이지 · 정적 파일 제공 (루트 `*.html`과 `css` · `scripts` · `icons` · `images` 폴더만 공개) |
| `auth.py` | 숭실대 통합로그인 |
| `api.py` | 일정 · 할 일 CRUD, LMS 예시 데이터 |
| `db.py` · `schema.sql` | MySQL 접속 · 테이블 (`users`, `planner_items`, `notices`, `lms_items`) |

## API

| 메서드 · 경로 | 로그인 | 설명 |
|---|---|---|
| `GET /auth/login` | — | 숭실대 통합로그인으로 이동. 로그인하면 `/layout.html`로 돌아온다 |
| `POST /auth/logout` | — | 로그아웃 |
| `GET /api/me` | — | `{"studentId": "학번"}`, 로그인 전에는 `{"studentId": null}` |
| `GET /api/notices` | — | 출처별 최신 공지 `{refreshing, checked, notices}` |
| `POST /api/notices/refresh` | — | 공지 다시 가져오기 시작 |
| `GET /api/planner` | 필요 | 내 일정 · 할 일 `[{id, title, type: "event" \| "task", date: "YYYY-MM-DD" \| "", done}]` |
| `POST /api/planner` | 필요 | 추가 `{type, title, date}` (일정은 날짜 필수) |
| `PATCH /api/planner/<id>` | 필요 | 보낸 항목만 수정 `{title?, date?, done?}` |
| `DELETE /api/planner/<id>` | 필요 | 삭제 |
| `GET /api/lms` | 필요 | LMS 일정 · 과제 `[{type, course, title, due, url}]` (시연용 예시 데이터) |

로그인이 필요한 API는 로그인 전이면 `401 {"error": …}`를 돌려줍니다.

## 로그인 방식

숭실대 SmartID 통합로그인 페이지에서 학번 · 비밀번호를 입력하면, SmartID가 `/auth/callback?sToken=…&sIdno=학번`으로 돌려보냅니다. 서버는 학번(`sIdno`)만 세션과 `users` 테이블에 저장합니다. `sToken`은 u-SAINT에 본인으로 로그인할 수 있는 토큰이므로 읽지도 저장하지도 않고, 서버 접속 로그에서도 `sToken=***`로 가립니다. 학번을 학교 서버에 다시 검증하지는 않습니다(시연 범위).
