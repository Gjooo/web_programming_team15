# DB API: 캘린더 · 할 일 CRUD (로그인한 학번 것만), LMS 예시 데이터
from datetime import date

from flask import Blueprint, abort, jsonify, request, session
from werkzeug.exceptions import HTTPException

import db
from auth import login_required

bp = Blueprint('api', __name__, url_prefix='/api')


@bp.errorhandler(HTTPException)
def json_error(error):
    return jsonify(error=error.description), error.code


def to_item(row):
    """DB 행 → planner.js 항목 형식 {id, title, type, date, done}. 마감일 없는 할 일은 date: ''"""
    return {
        'id': row['id'],
        'title': row['title'],
        'type': row['type'],
        'date': row['due_date'].isoformat() if row['due_date'] else '',
        'done': bool(row['done']),
    }


def find_item(item_id):
    rows = db.query(
        'SELECT * FROM planner_items WHERE id = %s AND student_id = %s',
        (item_id, session['student_id']),
    )
    if not rows:
        abort(404, '항목이 없습니다')
    return rows[0]


def parse_title(value):
    title = str(value or '').strip()
    if not 1 <= len(title) <= 120:
        abort(400, 'title은 1~120자여야 합니다')
    return title


def parse_date(value):
    """'' 또는 None이면 날짜 없음"""
    if not value:
        return None
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError):
        abort(400, 'date는 YYYY-MM-DD 형식이어야 합니다')


@bp.get('/planner')
@login_required
def list_items():
    rows = db.query(
        'SELECT * FROM planner_items WHERE student_id = %s '
        'ORDER BY due_date IS NULL, due_date, id',
        (session['student_id'],),
    )
    return jsonify([to_item(row) for row in rows])


@bp.post('/planner')
@login_required
def create_item():
    data = request.get_json(silent=True) or {}
    kind = data.get('type')
    if kind not in ('event', 'task'):
        abort(400, "type은 'event' 또는 'task'여야 합니다")
    title = parse_title(data.get('title'))
    due = parse_date(data.get('date'))
    if kind == 'event' and due is None:
        abort(400, '일정은 날짜가 필요합니다')
    item_id = db.insert(
        'INSERT INTO planner_items (student_id, type, title, due_date) VALUES (%s, %s, %s, %s)',
        (session['student_id'], kind, title, due),
    )
    return jsonify(to_item(find_item(item_id))), 201


@bp.patch('/planner/<int:item_id>')
@login_required
def update_item(item_id):
    """보낸 항목(title, date, done)만 바꾼다"""
    item = find_item(item_id)
    data = request.get_json(silent=True) or {}
    changes = {}
    if 'title' in data:
        changes['title'] = parse_title(data['title'])
    if 'date' in data:
        changes['due_date'] = parse_date(data['date'])
        if item['type'] == 'event' and changes['due_date'] is None:
            abort(400, '일정은 날짜가 필요합니다')
    if 'done' in data:
        if not isinstance(data['done'], bool):
            abort(400, 'done은 true 또는 false여야 합니다')
        changes['done'] = data['done']
    if changes:
        # 열 이름은 위에서 정한 것만 들어가고, 값은 모두 %s로 넘긴다
        columns = ', '.join(f'{column} = %s' for column in changes)
        db.execute(
            f'UPDATE planner_items SET {columns} WHERE id = %s AND student_id = %s',
            (*changes.values(), item_id, session['student_id']),
        )
    return jsonify(to_item(find_item(item_id)))


@bp.delete('/planner/<int:item_id>')
@login_required
def delete_item(item_id):
    deleted = db.execute(
        'DELETE FROM planner_items WHERE id = %s AND student_id = %s',
        (item_id, session['student_id']),
    )
    if not deleted:
        abort(404, '항목이 없습니다')
    return '', 204


@bp.get('/lms')
@login_required
def lms():
    """시연용 LMS 일정 · 과제 (schema.sql의 예시 데이터)"""
    rows = db.query('SELECT type, course, title, due_at, url FROM lms_items ORDER BY due_at')
    return jsonify([
        {'type': row['type'], 'course': row['course'], 'title': row['title'],
         'due': row['due_at'].isoformat(), 'url': row['url']}
        for row in rows
    ])
