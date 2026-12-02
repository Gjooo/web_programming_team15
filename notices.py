# 출처별 최신 공지 수집. 메모리에 들고 있다가 MySQL에도 저장
import re
import threading
import time
from functools import partial
from itertools import islice
from urllib.parse import urljoin
from urllib.request import urlopen

import instaloader
from bs4 import BeautifulSoup
from flask import Blueprint, jsonify

import db

bp = Blueprint('notices', __name__)

# 인스타는 로그인 없이 공개 계정만 조회. 막히면 재시도 없이 바로 실패로
insta = instaloader.Instaloader(max_connection_attempts=1, request_timeout=10)


def fetch_page(url):
    with urlopen(url, timeout=10) as res:
        return BeautifulSoup(res.read(), 'html.parser')


def summary(node):
    """본문 앞부분을 한 줄로"""
    return re.sub(r'\s+', ' ', node.get_text(' ')).strip()[:200]


def latest_pr():
    """홍보센터(SSU:catch) 최신 공지"""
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
    """단과대(AI대학) 최신 공지"""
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
    """인스타 계정 최신 게시물"""
    profile = instaloader.Profile.from_username(insta.context, username)
    # 고정 게시물(최대 3개)이 맨 앞에 와서 앞 4개 중 제일 최근 걸 고름
    post = max(islice(profile.get_posts(), 4), key=lambda p: p.date_local)
    # 첫 줄은 제목, 나머지는 내용
    title, _, rest = (post.caption or '').strip().partition('\n')
    return {
        'title': title or '(내용 없음)',
        'url': f'https://www.instagram.com/p/{post.shortcode}/',
        'date': post.date_local.strftime('%Y.%m.%d'),
        'desc': re.sub(r'\s+', ' ', rest).strip()[:200],
    }


# 키는 notice.html 항목의 data-source 값
SOURCES = {'pr': latest_pr, 'college': latest_college}
for account in ['soongsil1897', 'focussu.66th', 'ai_soongsil', 'ssu_aisw', 'ssu_it_dept']:
    SOURCES['insta:' + account] = partial(latest_insta, account)

# 출처별로 마지막에 성공한 결과. 새로 가져오는 동안엔 이걸 보여 줌
cache = {}
# 마지막으로 다 가져온 시각 (아직 없으면 None)
checked = None
# 가져오는 중엔 잠겨 있음. 동시에 두 번 돌지 않게
lock = threading.Lock()


def save_cache():
    """서버를 다시 켜도 바로 보여 줄 수 있게 MySQL에 저장"""
    for source, notice in cache.items():
        db.execute(
            'INSERT INTO notices (source, title, url, posted, description) VALUES (%s, %s, %s, %s, %s) AS new '
            'ON DUPLICATE KEY UPDATE title = new.title, url = new.url, posted = new.posted, '
            'description = new.description, fetched_at = CURRENT_TIMESTAMP',
            (source, notice['title'], notice['url'], notice['date'], notice['desc']),
        )


def load_saved():
    """서버 켤 때 저장해 둔 공지로 캐시 채우기"""
    for row in db.query('SELECT source, title, url, posted, description FROM notices'):
        if row['source'] in SOURCES:
            cache[row['source']] = {
                'title': row['title'], 'url': row['url'], 'date': row['posted'], 'desc': row['description'],
            }


def refresh():
    """출처를 하나씩 차례로 가져옴. 인스타는 한꺼번에 요청하면 막힘"""
    global checked
    try:
        for source, load in SOURCES.items():
            try:
                cache[source] = load()
            except Exception:
                # 사이트가 죽었거나 구조가 바뀌었거나 막혔으면 이전 결과 유지
                pass
        checked = time.time()
        save_cache()
    finally:
        lock.release()


# 서버 켤 때랑 공지사항 페이지 열 때 호출. 이미 가져오는 중이면 무시
@bp.post('/api/notices/refresh')
def start_refresh():
    if lock.acquire(blocking=False):
        threading.Thread(target=refresh, daemon=True).start()
    return '', 202


@bp.get('/api/notices')
def notices():
    return jsonify(
        refreshing=lock.locked(),
        checked=checked,
        notices={source: cache.get(source) for source in SOURCES},
    )
