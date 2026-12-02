# web_programming_team15

웹프로그래밍 15팀 "숭실대 올인원"입니다. 홍보센터, 단과대, 인스타그램 공지와 내 일정, 할 일을 한 화면에서 보는 웹 서비스입니다.

프론트는 HTML, CSS, JavaScript에 Bootstrap 5를 쓰고, 백엔드는 Flask, DB는 MySQL입니다.

## 실행 방법

HTML 파일을 직접 열면 제대로 동작하지 않으니 서버를 켜서 확인합니다. 통합로그인이 끝나면 `http://localhost:5500`으로 돌아오게 되어 있어서 포트는 5500을 그대로 씁니다.

### 1. MySQL 설치

- Mac: `brew install mysql` 후 `brew services start mysql`
- Windows: [MySQL Installer](https://dev.mysql.com/downloads/installer/)로 MySQL Server 설치

### 2. DB와 계정 만들기

`mysql -u root -p`로 접속해서 아래를 실행합니다. `비밀번호`는 직접 정한 값을 넣습니다.

```sql
CREATE DATABASE team15 CHARACTER SET utf8mb4;
CREATE USER 'team15'@'localhost' IDENTIFIED BY '비밀번호';
GRANT ALL ON team15.* TO 'team15'@'localhost';
```

### 3. 테이블 만들기

```bash
mysql -u team15 -p team15 < schema.sql
```

Windows PowerShell에서는 `<`가 안 돼서 이렇게 실행합니다.

```powershell
mysql -u team15 -p team15 --default-character-set=utf8mb4 -e "source schema.sql"
```

- `--default-character-set=utf8mb4`를 빼면 한글 데이터를 넣다가 `ERROR 1366`이 납니다.
- `mysql`을 못 찾는다고 나오면 `mysql` 자리에 `& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"`를 넣어 실행합니다.

### 4. `.env` 만들기

`.env.example`을 복사해서 `.env`를 만들고 `SECRET_KEY`, `MYSQL_PASSWORD`를 채웁니다. `SECRET_KEY`를 만드는 명령은 `.env.example`에 있습니다. `.env`는 git에 올리지 않습니다.

### 5. 패키지 설치하고 서버 켜기

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python server.py
```

서버가 켜지면 http://localhost:5500 에 접속합니다.

PyCharm에서는 레포 폴더를 열고 인터프리터를 `.venv`로 잡은 다음 `server.py`를 실행합니다.

## 페이지

| 페이지 | 로그인 안 했을 때 | 로그인했을 때 |
|---|---|---|
| 랜딩 `index.html` | 소개, u-SAINT 로그인 버튼, 둘러보기 | 로그인 버튼 대신 "대시보드로 이동"과 로그아웃 |
| 대시보드 `dashboard.html` | 최신 공지 | 최신 공지에 더해 마감 임박(7일 안에 마감인 LMS 항목, 할 일), 안 끝낸 할 일(체크하면 완료), 이번 주 일정 |
| 캘린더 `calendar.html` | 빈 달력 | 월간/주간 보기, 날짜별 일정 추가와 삭제. 할 일 마감과 LMS 일정도 함께 표시. LMS 캘린더 파일(.ics) 가져오기 |
| 할 일 `todo.html` | 없음 | 추가, 완료 체크, 삭제, 마감일, 완료 여부 필터 |
| 공지사항 `notice.html` | 출처별 최신 공지, 출처별 원본 페이지(iframe), 제목 검색 | 같음 |

### LMS 캘린더 가져오기

로그인한 뒤 캘린더 페이지에서 "LMS 캘린더 가져오기"를 열고, Canvas의 Calendar Feed에서 내려받은 .ics 파일을 선택합니다. 가져온 일정은 이 브라우저에 학번별로 저장되고 캘린더와 대시보드에서 함께 씁니다. 피드 주소를 입력하거나 서버에 파일을 올릴 필요는 없습니다. 파일을 다시 가져오면 이전 목록을 교체하고, 목록을 지우면 서버의 시연용 데이터로 돌아갑니다.

시간이 정해진 일정은 한국 시각으로, 종일 일정은 시작 날짜에 표시합니다. 반복 규칙이 있는 일정은 제외하고 제외한 건수를 알려 줍니다. Canvas 피드에 없는 동영상 마감은 가져올 수 없습니다. 파서는 ical.js 2.2.1을 쓰고, 라이선스는 `static/scripts/vendor/ical-LICENSE.txt`에 있습니다.

## 파일 구조

화면 파일은 전부 `static/`에 있고, 서버가 이 폴더를 주소 그대로 보여 줍니다. 예를 들어 `static/dashboard.html`은 `/dashboard.html`로 열립니다. Python 파일은 루트에 있습니다.

| 파일 | 하는 일 |
|---|---|
| `static/*.html` | 랜딩, 대시보드, 캘린더, 할 일, 공지사항 페이지 |
| `static/css/layout.css` | 색, 모서리, 폰트 같은 공통 값, 사이드바, 페이지 제목 줄 |
| `static/css/bootstrap-theme.css` | Bootstrap 기본 스타일을 `layout.css` 값에 맞춤 |
| `static/css/`의 나머지 | 페이지별 스타일 (Bootstrap으로 안 되는 부분만) |
| `static/scripts/common.js` | API 호출, 날짜 처리처럼 여러 페이지에서 같이 쓰는 함수 |
| `static/scripts/auth.js` | 로그인 상태에 맞춰 랜딩 버튼과 사이드바 프로필 변경 |
| `static/scripts/lms-feed.js` | Canvas .ics 파일을 읽어 LMS 일정으로 바꾸고 브라우저에 저장 |
| `static/scripts/vendor/` | ical.js (.ics 파서) |
| `static/scripts/`의 나머지 | 페이지별 스크립트. `planner.js`는 캘린더와 할 일이 함께 씀 |
| `server.py` | 서버 실행 파일. `static/` 밖에 있는 파일은 브라우저로 안 열림 |
| `notices.py` | 공지 수집. 가져온 공지를 MySQL에 저장해 두고, 서버를 다시 켜면 저장된 것부터 보여 줌 |
| `auth.py` | 숭실대 통합로그인 |
| `api.py` | 일정, 할 일 CRUD, LMS 예시 데이터 |
| `db.py` | MySQL 접속 |
| `schema.sql` | 테이블 만들기 (`users`, `planner_items`, `notices`, `lms_items`) |

## API

| 메서드, 경로 | 로그인 | 설명 |
|---|---|---|
| `GET /auth/login` | | 통합로그인 페이지로 이동. 로그인하면 `/dashboard.html`로 돌아옴 |
| `POST /auth/logout` | | 로그아웃 |
| `GET /api/me` | | `{"studentId": "학번"}`, 로그인 안 했으면 `{"studentId": null}` |
| `GET /api/notices` | | 출처별 최신 공지 `{refreshing, checked, notices}` |
| `POST /api/notices/refresh` | | 공지 다시 가져오기 시작 |
| `GET /api/planner` | 필요 | 내 일정, 할 일 `[{id, title, type: "event" \| "task", date: "YYYY-MM-DD" \| "", done}]` |
| `POST /api/planner` | 필요 | 추가 `{type, title, date}`. 일정은 날짜가 꼭 있어야 함 |
| `PATCH /api/planner/<id>` | 필요 | 보낸 값만 수정 `{title?, date?, done?}` |
| `DELETE /api/planner/<id>` | 필요 | 삭제 |
| `GET /api/lms` | 필요 | LMS 일정, 과제 `[{type, course, title, due, url}]`. 시연용 예시 데이터 |

로그인이 필요한 API를 로그인하지 않고 호출하면 `401 {"error": …}`가 옵니다.

## 로그인 방식

숭실대 SmartID 통합로그인 페이지에서 학번과 비밀번호를 입력하면 SmartID가 `/auth/callback?sToken=…&sIdno=학번`으로 돌려보냅니다. 서버는 여기서 학번(`sIdno`)만 세션과 `users` 테이블에 저장합니다.

`sToken`은 u-SAINT에 본인으로 로그인할 수 있는 토큰이므로 읽지도 저장하지도 않고, 서버 로그에도 `sToken=***`로 가려서 찍힙니다. 시연용이므로 학번을 학교 서버에 다시 검증하지는 않습니다.
