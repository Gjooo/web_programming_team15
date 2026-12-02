# 서버 실행 파일. python server.py 후 http://localhost:5500
# 처음이면 README 보고 MySQL, .env부터 설정
import os
import sys

from dotenv import load_dotenv
from flask import Flask

import api
import auth
import notices

load_dotenv()

# static/ 폴더를 주소 그대로 제공 (/dashboard.html, /css/layout.css ...)
# 폴더 밖 파일(server.py, .env 등)은 안 열림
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
