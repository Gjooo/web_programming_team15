// 여러 페이지에서 같이 쓰는 함수. 다른 스크립트보다 먼저 불러와야 함

const byId = id => document.getElementById(id);

// API 호출. 실패하면 서버가 준 에러 메시지로 throw, 204면 null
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

// Date를 'YYYY-MM-DD'로 (브라우저 시간대 기준)
function dateKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(n => String(n).padStart(2, '0')).join('-');
}

// 'YYYY-MM-DD'를 그날 0시 Date로. new Date('YYYY-MM-DD')는 UTC로 읽어서 하루 밀릴 수 있음
function parseKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}
