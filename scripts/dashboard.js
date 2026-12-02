// 대시보드: 로그인했으면 마감 임박 · 할 일 · 이번 주 일정(서버 DB), 누구나 최신 공지
const byId = id => document.getElementById(id);
const today = new Date();
today.setHours(0, 0, 0, 0);
const DAY = 24 * 60 * 60 * 1000;
const TODO_LIMIT = 6;
const LMS_TYPE = { assignment: '과제', class: '수업', exam: '시험', video: '영상 시청 마감', event: '일정' };
const SOURCE_NAME = { pr: '홍보센터', college: '단과대' };

let tasks = [];   // 내 할 일 (type: task)
let events = [];  // 내 일정 (type: event)
let lmsItems = [];

byId('today').textContent = today.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });

const daysLeft = key => Math.round((parseKey(key) - today) / DAY);
const shortDate = key => (parseKey(key).getMonth() + 1) + '/' + parseKey(key).getDate();

// 목록 한 줄: 제목과 아래 작은 설명, 앞에 붙일 요소(배지 · 체크박스)
function row(title, detail, lead) {
  const li = document.createElement('li');
  li.className = 'list-group-item d-flex align-items-center gap-3';
  const text = document.createElement('div');
  text.className = 'flex-grow-1 min-w-0';
  const main = document.createElement('div');
  main.className = 'text-truncate';
  main.textContent = title;
  const sub = document.createElement('div');
  sub.className = 'small text-body-secondary text-truncate';
  sub.textContent = detail;
  text.append(main, sub);
  if (lead) li.append(lead);
  li.append(text);
  return li;
}

function message(listId, text) {
  const li = document.createElement('li');
  li.className = 'list-group-item small text-body-secondary';
  li.textContent = text;
  byId(listId).replaceChildren(li);
}

function ddayBadge(days) {
  const badge = document.createElement('span');
  badge.className = 'badge dday ' + (days <= 1 ? 'text-bg-dark' : 'text-bg-light border');
  badge.textContent = days < 0 ? '지남' : days === 0 ? 'D-day' : 'D-' + days;
  return badge;
}

// 마감 임박: 7일 안에 마감인 LMS 과제 · 시험과 내 미완료 할 일 (기한이 지난 할 일 포함)
function renderDue() {
  const due = [
    ...lmsItems
      .map(item => ({ key: item.due.slice(0, 10), title: item.title,
        detail: item.course + ' · LMS ' + LMS_TYPE[item.type] + ' · ' + (item.allDay ? '종일' : item.due.slice(11, 16)) }))
      .filter(item => daysLeft(item.key) >= 0),
    ...tasks
      .filter(item => !item.done && item.date)
      .map(item => ({ key: item.date, title: item.title, detail: '할 일 · ' + shortDate(item.date) })),
  ].filter(item => daysLeft(item.key) <= 7)
    .sort((a, b) => a.key.localeCompare(b.key));
  if (!due.length) return message('due-list', '7일 안에 마감인 항목이 없습니다.');
  byId('due-list').replaceChildren(...due.map(item => row(item.title, item.detail, ddayBadge(daysLeft(item.key)))));
}

// 할 일: 미완료만, 마감일 빠른 순 (마감일 없는 것은 뒤로). 체크하면 완료로 저장
function renderTodo() {
  const open = tasks.filter(item => !item.done)
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  if (!open.length) return message('todo-list', '남은 할 일이 없습니다.');
  const rows = open.slice(0, TODO_LIMIT).map(item => {
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.className = 'form-check-input m-0 flex-shrink-0';
    check.setAttribute('aria-label', item.title + ' 완료');
    check.addEventListener('change', async () => {
      try {
        const saved = await api('PATCH', '/api/planner/' + item.id, { done: true });
        tasks = tasks.map(task => (task.id === saved.id ? saved : task));
      } catch (error) {
        alert(error.message);
      }
      renderTodo();
      renderDue();
    });
    return row(item.title, item.date ? '마감 ' + shortDate(item.date) : '마감일 없음', check);
  });
  if (open.length > TODO_LIMIT) {
    const more = document.createElement('li');
    more.className = 'list-group-item small';
    more.innerHTML = '<a href="todo.html"></a>';
    more.firstChild.textContent = '외 ' + (open.length - TODO_LIMIT) + '개 더 보기';
    rows.push(more);
  }
  byId('todo-list').replaceChildren(...rows);
}

// 이번 주(일~토) 내 일정
function renderWeek() {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  const week = events
    .filter(item => item.date >= dateKey(start) && item.date <= dateKey(end))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!week.length) return message('week-list', '이번 주 일정이 없습니다. 캘린더에서 추가할 수 있습니다.');
  byId('week-list').replaceChildren(...week.map(item => {
    const day = parseKey(item.date).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric', weekday: 'short' });
    return row(item.title, item.date === dateKey(today) ? day + ' · 오늘' : day);
  }));
}

async function loadMine() {
  const lists = ['due-list', 'todo-list', 'week-list'];
  try {
    const { studentId } = await api('GET', '/api/me');
    byId('login-required').hidden = Boolean(studentId);
    if (!studentId) return lists.forEach(id => message(id, '로그인하면 표시됩니다.'));
    const [items, lms] = await Promise.all([api('GET', '/api/planner'), readFeed(studentId)?.items ?? api('GET', '/api/lms')]);
    tasks = items.filter(item => item.type === 'task');
    events = items.filter(item => item.type === 'event');
    lmsItems = lms;
    renderDue();
    renderTodo();
    renderWeek();
  } catch (error) {
    lists.forEach(id => message(id, '불러오지 못했습니다: ' + error.message));
  }
}

// 최신 공지: 출처별 최신 글을 날짜 최신순으로. 서버가 아직 가져오는 중이면 2초마다 다시 확인
async function loadNotices() {
  try {
    const data = await api('GET', '/api/notices');
    const notices = Object.entries(data.notices)
      .filter(([, notice]) => notice)
      .sort(([, a], [, b]) => b.date.localeCompare(a.date));
    if (!notices.length) {
      message('notice-list', data.refreshing ? '공지를 가져오는 중입니다…' : '공지를 불러오지 못했습니다.');
    } else {
      byId('notice-list').replaceChildren(...notices.map(([source, notice]) => {
        const li = document.createElement('li');
        li.className = 'list-group-item d-flex align-items-baseline gap-3';
        const label = document.createElement('span');
        label.className = 'notice-source';
        label.dataset.source = source.split(':')[0];
        label.textContent = SOURCE_NAME[source] || '@' + source.slice('insta:'.length);
        const link = document.createElement('a');
        link.className = 'notice-link flex-grow-1 text-truncate';
        link.href = notice.url;
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = notice.title;
        const date = document.createElement('span');
        date.className = 'small text-body-secondary flex-shrink-0';
        date.textContent = notice.date;
        li.append(label, link, date);
        return li;
      }));
    }
    if (data.refreshing) setTimeout(loadNotices, 2000);
  } catch (error) {
    message('notice-list', '공지를 불러오지 못했습니다: ' + error.message);
  }
}

loadMine();
loadNotices();
window.addEventListener('pageshow', event => { if (event.persisted) loadMine(); });
