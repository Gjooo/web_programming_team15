// 페이지 공통: 서버 API 호출, 날짜 키 (다른 스크립트보다 먼저 불러온다)

const byId = id => document.getElementById(id);

// LMS 항목 종류 → 화면에 보일 이름
const LMS_TYPE = { assignment: '과제', class: '수업', exam: '시험' };

// 서버 API 호출. 실패하면 서버가 보낸 error 문구로 Error를 던진다. 204면 null
async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const { error } = await res.json().catch(() => ({}));
    throw new Error(error || '요청 실패 (' + res.status + ')');
  }
  return res.status === 204 ? null : res.json();
}

// Date → 'YYYY-MM-DD' (브라우저 시간대 기준 날짜)
function dateKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(n => String(n).padStart(2, '0')).join('-');
}

// 'YYYY-MM-DD' → 그날 0시 Date (new Date('YYYY-MM-DD')는 UTC로 읽혀 하루 밀릴 수 있다)
function parseKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}
