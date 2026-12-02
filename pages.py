# 페이지 · 정적 파일 제공: 레포 폴더 전체가 아니라 화면에 필요한 파일만 내보낸다
# (server.py, .env, .git, 회의록이 든 가이드 폴더는 브라우저로 열리지 않는다)
from pathlib import Path

from flask import Blueprint, abort, send_from_directory

ROOT = Path(__file__).resolve().parent
# 루트의 *.html과 이 폴더 안의 파일만 공개
PUBLIC_DIRS = {'css', 'scripts', 'icons', 'images'}

bp = Blueprint('pages', __name__)


@bp.get('/')
def landing():
    return send_from_directory(ROOT, 'index.html')


@bp.get('/<path:path>')
def public_file(path):
    folder, _, name = path.partition('/')
    # 폴더를 기준으로 보내야 css/../server.py 같은 주소로 폴더 밖 파일을 열 수 없다
    if name and folder in PUBLIC_DIRS:
        return send_from_directory(ROOT / folder, name)
    if not name and folder.endswith('.html'):
        return send_from_directory(ROOT, folder)
    abort(404)
