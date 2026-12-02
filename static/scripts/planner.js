// 캘린더, 할 일 페이지 공용. 내 일정이랑 할 일은 서버 DB에 저장
// 캘린더에는 LMS 일정도 같이 띄움 (수정 불가)
const calendar = document.querySelector('.planner').dataset.page === 'calendar';
const LMS_TYPE = { assignment: '과제 마감', class: '수업', exam: '시험', video: '영상 시청 마감', event: '일정' };
let feedOwner;

let selected = new Date();
let view = 'month';      // 캘린더 보기: month | week
let entries = [];        // 내 일정, 할 일 [{id, title, type: 'event' | 'task', date, done}]
let lmsItems = [];       // [{type, course, title, due, url}]
let loggedIn = false;
let loadError = '';

const entriesOn = key => entries.filter(item => item.date === key);
const lmsOn = key => lmsItems.filter(item => item.due.slice(0, 10) === key);

async function load() {
  try {
    const { studentId } = await api('GET', '/api/me');
    loggedIn = Boolean(studentId);
    if (calendar) {
      feedOwner = studentId;
      byId('feed-panel').hidden = !loggedIn;
    }
    const feed = calendar && loggedIn ? readFeed(studentId) : null;
    if (calendar) {
      byId('feed-clear').hidden = !feed;
      byId('feed-status').textContent = feed
        ? '내 LMS 일정 ' + feed.items.length + '건' + (feed.skipped ? ' · 반복 규칙 또는 지원하지 않는 항목 ' + feed.skipped + '건 제외' : '')
        : '현재 시연용 LMS 일정입니다.';
    }
    [entries, lmsItems] = loggedIn
      ? await Promise.all([api('GET', '/api/planner'), calendar ? (feed?.items ?? api('GET', '/api/lms')) : []])
      : [[], []];
    loadError = '';
  } catch (error) {
    loadError = error.message;
  }
  byId('login-required').hidden = loggedIn || Boolean(loadError);
  byId('entry-fields').disabled = !loggedIn;
  render();
}

// 서버에 반영하고 다시 그리기. 실패하면 alert 띄우고 원래대로
async function change(request) {
  try {
    await request();
  } catch (error) {
    alert(error.message);
  }
  render();
}

// 화면에 그릴 날짜들. 월간은 그달 전체, 주간은 선택한 날이 속한 주(일~토)
function visibleDays() {
  const year = selected.getFullYear();
  const month = selected.getMonth();
  if (view === 'week') {
    const start = selected.getDate() - selected.getDay();
    return Array.from({ length: 7 }, (_, i) => new Date(year, month, start + i));
  }
  return Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => new Date(year, month, i + 1));
}

function chip(text, kind, done) {
  const tag = document.createElement('small');
  tag.className = 'chip chip-' + kind;
  tag.classList.toggle('done', Boolean(done));
  tag.textContent = text;
  return tag;
}

function renderCalendar() {
  const days = visibleDays();
  const first = days[0];
  const last = days[days.length - 1];
  byId('period').textContent = view === 'week'
    ? `${first.getMonth() + 1}월 ${first.getDate()}일 – ${last.getMonth() + 1}월 ${last.getDate()}일`
    : `${selected.getFullYear()}년 ${selected.getMonth() + 1}월`;
  byId('selection').textContent = `${selected.getMonth() + 1}월 ${selected.getDate()}일 일정`;

  const selectedKey = dateKey(selected);
  const todayKey = dateKey(new Date());
  const box = byId('days');
  box.dataset.view = view;
  const cells = days.map(date => {
    const key = dateKey(date);
    const button = document.createElement('button');
    button.type = 'button';
    button.classList.toggle('selected', key === selectedKey);
    button.classList.toggle('today', key === todayKey);
    button.setAttribute('aria-pressed', String(key === selectedKey));
    const number = document.createElement('span');
    number.className = 'day-number';
    number.textContent = view === 'week' && (date === first || date.getDate() === 1)
      ? `${date.getMonth() + 1}/${date.getDate()}` : date.getDate();
    button.append(number);

    const mine = entriesOn(key);
    const lms = lmsOn(key);
    if (view === 'week') {
      // 주간은 제목까지
      mine.forEach(item => button.append(chip(item.title, item.type, item.done)));
      lms.forEach(item => {
        const label = item.type === 'assignment'
          ? `과제 마감 · ${item.allDay ? '종일' : item.due.slice(11, 16)} · ${item.title}`
          : item.title;
        button.append(chip(label, 'lms'));
      });
    } else {
      // 월간은 개수만
      const tasks = mine.filter(item => item.type === 'task').length;
      if (tasks) button.append(chip(`할 일 ${tasks}건`, 'task-count'));
      const events = mine.length - tasks;
      if (events) button.append(chip(`일정 ${events}건`, 'count'));
      const assignments = lms.filter(item => item.type === 'assignment').length;
      if (assignments) button.append(chip(`과제 마감 ${assignments}건`, 'lms'));
      if (lms.length > assignments) button.append(chip('LMS ' + (lms.length - assignments), 'lms'));
    }
    button.addEventListener('click', () => { selected = date; render(); });
    return button;
  });
  // 월간 달력 앞뒤 빈칸 (주간은 항상 7칸이라 없음)
  const blank = () => Object.assign(document.createElement('span'), { className: 'blank' });
  const lead = first.getDay();
  const trail = (7 - ((lead + days.length) % 7)) % 7;
  box.replaceChildren(
    ...Array.from({ length: lead }, blank),
    ...cells,
    ...Array.from({ length: trail }, blank),
  );
}

function emptyRow(text) {
  const row = document.createElement('li');
  row.className = 'list-group-item text-body-secondary';
  row.textContent = text;
  return row;
}

// LMS 항목은 수정 못 하고 LMS 링크만
function lmsRow(item) {
  const row = document.createElement('li');
  row.className = 'list-group-item d-flex align-items-center gap-3';
  const label = document.createElement('span');
  label.className = 'badge text-bg-light border';
  label.textContent = 'LMS';
  const title = document.createElement(item.url ? 'a' : 'span');
  title.className = 'flex-grow-1 text-reset';
  title.href = item.url;
  title.target = '_blank';
  title.rel = 'noopener';
  title.textContent = `[${item.course}] ${item.title}`;
  const detail = document.createElement('small');
  detail.className = 'text-body-secondary';
  detail.textContent = `${LMS_TYPE[item.type]} · ${item.allDay ? '종일' : item.due.slice(11, 16)}`;
  row.append(label, title, detail);
  return row;
}

function itemRow(item) {
  const row = document.createElement('li');
  row.className = 'list-group-item d-flex align-items-center gap-3';
  if (item.type === 'task') {
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.className = 'form-check-input m-0 flex-shrink-0';
    check.checked = item.done;
    check.setAttribute('aria-label', item.title + ' 완료');
    check.addEventListener('change', () => change(async () => {
      const saved = await api('PATCH', '/api/planner/' + item.id, { done: check.checked });
      entries = entries.map(entry => (entry.id === saved.id ? saved : entry));
    }));
    row.append(check);
  }
  const title = document.createElement('span');
  title.className = 'flex-grow-1 text-break';
  title.classList.toggle('done', item.done);
  title.textContent = item.title;
  const detail = document.createElement('small');
  detail.className = 'text-body-secondary';
  detail.textContent = calendar ? (item.type === 'task' ? '할 일 마감' : '일정') : (item.date || '마감일 없음');
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'btn btn-outline-secondary btn-sm';
  remove.textContent = '삭제';
  remove.addEventListener('click', () => {
    if (!confirm(item.title + ' 항목을 삭제할까요?')) return;
    change(async () => {
      await api('DELETE', '/api/planner/' + item.id);
      entries = entries.filter(entry => entry.id !== item.id);
    });
  });
  row.append(title, detail, remove);
  return row;
}

function render() {
  if (calendar) renderCalendar();
  const list = byId('items');
  if (loadError) return list.replaceChildren(emptyRow('불러오지 못했습니다: ' + loadError));
  if (!loggedIn) return list.replaceChildren(emptyRow(calendar ? '로그인하면 일정이 표시됩니다.' : '로그인하면 할 일이 표시됩니다.'));

  const filter = calendar ? '' : byId('filter').value;
  const mine = calendar
    ? entriesOn(dateKey(selected))
    : entries.filter(item => item.type === 'task' && (filter === 'all' || item.done === (filter === 'done')));
  const lms = calendar ? lmsOn(dateKey(selected)) : [];
  const rows = [...lms.map(lmsRow), ...mine.map(itemRow)];
  list.replaceChildren(...(rows.length ? rows
    : [emptyRow(calendar ? '이 날짜에 등록된 일정이 없습니다.' : '표시할 할 일이 없습니다.')]));
}

byId('entry').addEventListener('submit', event => {
  event.preventDefault();
  const input = byId('title');
  const title = input.value.trim();
  if (!title) {
    input.value = '';
    input.reportValidity();
    return;
  }
  const body = { title, type: calendar ? 'event' : 'task', date: calendar ? dateKey(selected) : byId('due').value };
  change(async () => {
    entries.push(await api('POST', '/api/planner', body));
    event.target.reset();
    // 완료 필터 보고 있었으면 새 할 일이 안 보이니까 전체로 바꿈
    if (!calendar && byId('filter').value === 'done') byId('filter').value = 'all';
    input.focus();
  });
});

if (calendar) {
  byId('feed-file').addEventListener('change', async event => {
    const input = event.target;
    const file = input.files[0];
    if (!feedOwner || !file) return;
    try {
      if (file.size > 3 * 1024 * 1024) throw new Error('3MB 이하 파일을 선택하세요.');
      const feed = parseCanvasFeed(await file.text());
      if (!feed.items.length && feed.skipped) throw new Error('가져올 수 있는 단일 일정이 없습니다.');
      localStorage.setItem(feedKey(feedOwner), JSON.stringify(feed));
      await load();
    } catch (error) {
      byId('feed-status').textContent = '가져오기 실패: ' + error.message;
    } finally {
      input.value = '';
    }
  });
  byId('feed-clear').addEventListener('click', async () => {
    if (!feedOwner || !confirm('가져온 LMS 목록을 지우고 시연용 일정으로 돌아갈까요?')) return;
    localStorage.removeItem(feedKey(feedOwner));
    await load();
  });
  // 월간은 한 달, 주간은 한 주씩 이동
  const move = step => {
    selected = view === 'week'
      ? new Date(selected.getFullYear(), selected.getMonth(), selected.getDate() + 7 * step)
      : new Date(selected.getFullYear(), selected.getMonth() + step, 1);
    render();
  };
  byId('prev').addEventListener('click', () => move(-1));
  byId('next').addEventListener('click', () => move(1));
  byId('today').addEventListener('click', () => { selected = new Date(); render(); });
  const viewButtons = document.querySelectorAll('[data-view]');
  viewButtons.forEach(button => button.addEventListener('click', () => {
    view = button.dataset.view;
    viewButtons.forEach(other => {
      other.classList.toggle('active', other === button);
      other.setAttribute('aria-pressed', String(other === button));
    });
    render();
  }));
} else {
  byId('filter').addEventListener('change', render);
}

load();
// 뒤로 가기로 돌아왔을 때 다른 페이지에서 바꾼 내용 반영
window.addEventListener('pageshow', event => { if (event.persisted) load(); });
