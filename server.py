# 로컬 실행용 작은 서버: 페이지 제공 + 출처별 최신 공지 수집(/api/notices) + 로그인 · DB API
# 실행: pip install -r requirements.txt → .env 작성(.env.example 참고) → python server.py → http://localhost:5500
import os
import re
import sys
import threading
import time
from functools import partial
from itertools import islice
from urllib.parse import urljoin
from urllib.request import urlopen

import instaloader
from bs4 import BeautifulSoup
from dotenv import load_dotenv
from flask import Flask, jsonify

import api
import auth
import db
import pages

load_dotenv()

# 페이지 · 정적 파일은 pages.py가 공개할 파일만 골라 내보낸다, 로그인은 auth.py, DB API는 api.py
app = Flask(__name__, static_folder=None)
app.secret_key = os.environ.get('SECRET_KEY') or sys.exit('.env에 SECRET_KEY가 없습니다. .env.example을 참고하세요')
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
for blueprint in (pages.bp, auth.bp, api.bp):
    app.register_blueprint(blueprint)

# 인스타그램 조회용 (로그인 없이 공개 계정만). 막히면 재시도하며 기다리지 않고 바로 실패 처리
insta = instaloader.Instaloader(max_connection_attempts=1, request_timeout=10)


def fetch_page(url):
    with urlopen(url, timeout=10) as res:
        return BeautifulSoup(res.read(), 'html.parser')


def summary(node):
    """본문을 한 줄로 줄인 앞부분"""
    return re.sub(r'\s+', ' ', node.get_text(' ')).strip()[:200]


def latest_pr():
    """홍보센터(SSU:catch) 공지 목록의 맨 위 글"""
    row = fetch_page('https://scatch.ssu.ac.kr/%EA%B3%B5%EC%A7%80%EC%82%AC%ED%95%AD/') \
        .select_one('.notice-lists li:not(.notice_head)')
    link = row.select_one('.notice_col3 a')
    return {
        'title': link.select('span span')[-1].get_text(strip=True),
        'url': link['href'],
        'date': row.select_one('.notice_col1').get_text(strip=True),
        'desc': summary(fetch_page(link['href']).select_one('#contents hr + div')),
    }


def latest_college():
    """단과대(AI대학) 공지 목록의 맨 위 글"""
    list_url = 'https://ai.ssu.ac.kr/board/notice'
    link = fetch_page(list_url).select_one('.tb_style_1 tbody .title a')
    url = urljoin(list_url, link['href'].split('?')[0])
    page = fetch_page(url)
    return {
        'title': link.get_text(strip=True),
        'url': url,
        'date': page.select_one('.detail_info p').get_text(strip=True),
        'desc': summary(page.select_one('.detail_cont')),
    }


def latest_insta(username):
    """인스타그램 계정의 가장 최근 게시물"""
    profile = instaloader.Profile.from_username(insta.context, username)
    # 고정 게시물(최대 3개)이 맨 앞에 오므로 앞의 4개 중 가장 최근 것을 고른다
    post = max(islice(profile.get_posts(), 4), key=lambda p: p.date_local)
    # 본문 첫 줄을 제목으로, 나머지를 내용으로 쓴다
    title, _, rest = (post.caption or '').strip().partition('\n')
    return {
        'title': title or '(내용 없음)',
        'url': f'https://www.instagram.com/p/{post.shortcode}/',
        'date': post.date_local.strftime('%Y.%m.%d'),
        'desc': re.sub(r'\s+', ' ', rest).strip()[:200],
    }


# notice.html 각 항목의 data-source 값 → 최신 공지를 가져오는 함수
SOURCES = {'pr': latest_pr, 'college': latest_college}
for account in ['soongsil1897', 'focussu.66th', 'ai_soongsil', 'ssu_aisw', 'ssu_it_dept']:
    SOURCES['insta:' + account] = partial(latest_insta, account)

# 마지막으로 가져오는 데 성공한 공지: source → 공지. 새로 가져오는 동안에는 이 결과를 보여 준다
cache = {}
# 마지막으로 가져오기를 마친 시각 (아직 한 번도 못 마쳤으면 None)
checked = None
# 가져오는 중이면 잠겨 있다. 가져오기는 한 번에 하나만 돈다
lock = threading.Lock()


def save_cache():
    """가져온 공지를 MySQL에 저장한다 (서버를 다시 켜도 이전 결과를 바로 보여 주도록)"""
    for source, notice in cache.items():
        db.execute(
            'INSERT INTO notices (source, title, url, posted, description) VALUES (%s, %s, %s, %s, %s) AS new '
            'ON DUPLICATE KEY UPDATE title = new.title, url = new.url, posted = new.posted, '
            'description = new.description, fetched_at = CURRENT_TIMESTAMP',
            (source, notice['title'], notice['url'], notice['date'], notice['desc']),
        )


def load_saved():
    """서버를 켤 때 MySQL에 저장해 둔 공지로 캐시를 채운다"""
    for row in db.query('SELECT source, title, url, posted, description FROM notices'):
        if row['source'] in SOURCES:
            cache[row['source']] = {
                'title': row['title'], 'url': row['url'], 'date': row['posted'], 'desc': row['description'],
            }


def refresh():
    """모든 출처를 차례로 다시 가져온다 (인스타그램은 한꺼번에 조회하면 막힌다)"""
    global checked
    try:
        for source, load in SOURCES.items():
            try:
                cache[source] = load()
            except Exception:
                # 사이트가 죽거나 구조가 바뀌거나 조회가 막히면 이전 결과를 그대로 둔다
                pass
        checked = time.time()
        save_cache()
    finally:
        lock.release()


# 서버를 켤 때와 공지사항 페이지를 열 때 호출된다. 이미 가져오는 중이면 새로 시작하지 않는다
@app.post('/api/notices/refresh')
def start_refresh():
    if lock.acquire(blocking=False):
        threading.Thread(target=refresh, daemon=True).start()
    return '', 202


@app.get('/api/notices')
def notices():
    return jsonify(
        refreshing=lock.locked(),
        checked=checked,
        notices={source: cache.get(source) for source in SOURCES},
    )


if __name__ == '__main__':
    load_saved()
    start_refresh()
    app.run(port=5500)
