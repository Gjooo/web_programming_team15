# 로그인: 숭실대 SmartID 통합로그인으로 보내고, 돌아올 때 받은 학번(sIdno)만 세션에 저장한다
# sToken은 u-SAINT에 본인으로 로그인할 수 있는 토큰이라 읽지도 저장하지도 않는다
import logging
import re
from functools import wraps

from flask import Blueprint, abort, jsonify, redirect, request, session, url_for

import db

SSO_LOGIN = 'https://smartid.ssu.ac.kr/Symtra_sso/smln.asp'

bp = Blueprint('auth', __name__)


class HideToken(logging.Filter):
    """개발 서버 접속 로그에 찍히는 주소에서 sToken 값을 가린다"""
    pattern = re.compile(r'(sToken=)[^&\s"]+')

    def filter(self, record):
        message = record.getMessage()
        if 'sToken=' in message:
            record.msg, record.args = self.pattern.sub(r'\1***', message), ()
        return True


logging.getLogger('werkzeug').addFilter(HideToken())


def login_required(view):
    """로그인하지 않았으면 401"""
    @wraps(view)
    def wrapper(*args, **kwargs):
        if 'student_id' not in session:
            return jsonify(error='로그인이 필요합니다'), 401
        return view(*args, **kwargs)
    return wrapper


@bp.get('/auth/login')
def login():
    # 돌아올 주소를 인코딩하지 않은 형태로 넘긴다 (11/30 실제 로그인으로 확인한 형태)
    return redirect(SSO_LOGIN + '?apiReturnUrl=' + url_for('auth.callback', _external=True))


@bp.get('/auth/callback')
def callback():
    """SmartID가 ?sToken=…&sIdno=학번 을 붙여 보내는 주소"""
    student_id = request.args.get('sIdno', '')
    if not re.fullmatch(r'\d{8}', student_id):
        abort(400)
    db.execute(
        'INSERT INTO users (student_id) VALUES (%s) '
        'ON DUPLICATE KEY UPDATE last_login_at = CURRENT_TIMESTAMP',
        (student_id,),
    )
    session.clear()
    session['student_id'] = student_id
    return redirect('/dashboard.html')


@bp.post('/auth/logout')
def logout():
    session.clear()
    return '', 204


@bp.get('/api/me')
def me():
    """로그인했으면 학번, 아니면 null (페이지가 로그인 여부를 확인할 때 사용)"""
    return jsonify(studentId=session.get('student_id'))
