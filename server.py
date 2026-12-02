# 로컬 실행용 작은 서버: 페이지 제공 + 출처별 최신 공지 수집(/api/notices) + 로그인 · DB API
# 실행: pip install -r requirements.txt → .env 작성(.env.example 참고) → python server.py → http://localhost:5500
import os
import sys

from dotenv import load_dotenv
from flask import Flask

import api
import auth
import notices

load_dotenv()

# 페이지 · 정적 파일은 static/ 폴더를 주소 그대로 내보낸다(/dashboard.html, /css/layout.css).
# 폴더 밖 파일(server.py, .env)은 열리지 않는다. 공지 수집은 notices.py, 로그인은 auth.py, DB API는 api.py
app = Flask(__name__, static_url_path='')
app.secret_key = os.environ.get('SECRET_KEY') or sys.exit('.env에 SECRET_KEY가 없습니다. .env.example을 참고하세요')
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
for blueprint in (notices.bp, auth.bp, api.bp):
    app.register_blueprint(blueprint)


@app.get('/')
def landing():
    return app.send_static_file('index.html')


if __name__ == '__main__':
    notices.load_saved()
    notices.start_refresh()
    app.run(port=5500)
