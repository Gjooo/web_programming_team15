// 로그인 상태: 서버 세션(/api/me)의 학번을 랜딩 로그인 버튼과 사이드바 프로필에 반영한다
// 로그인은 /auth/login(숭실대 통합로그인)으로 이동, 로그아웃은 POST /auth/logout
(async () => {
  const res = await fetch('/api/me').catch(() => null);
  const { studentId } = res && res.ok ? await res.json() : { studentId: null };

  async function logout() {
    if (!confirm('로그아웃할까요?')) return;
    await fetch('/auth/logout', { method: 'POST' });
    location.href = '/';
  }

  // 랜딩: 이미 로그인했으면 대시보드로 가는 버튼과 로그아웃을 보여 준다
  const loginLink = document.getElementById('login-link');
  if (loginLink && studentId) {
    loginLink.textContent = '대시보드로 이동';
    loginLink.href = 'dashboard.html';
    document.getElementById('guest-link').hidden = true;
    const logoutButton = document.createElement('button');
    logoutButton.type = 'button';
    logoutButton.className = 'btn btn-link btn-sm p-0 align-baseline';
    logoutButton.textContent = '로그아웃';
    logoutButton.addEventListener('click', logout);
    document.getElementById('login-note').replaceChildren('학번 ' + studentId + ' 로그인 중 · ', logoutButton);
  }

  // 사이드바 프로필: 로그인 전에는 로그인 버튼, 후에는 학번 + 로그아웃
  const profile = document.querySelector('.profile');
  if (profile) {
    document.getElementById('profile-name').textContent = studentId || '로그인';
    document.getElementById('profile-sub').textContent = studentId ? '로그아웃' : 'u-SAINT 통합로그인';
    profile.addEventListener('click', () => (studentId ? logout() : location.assign('/auth/login')));
  }
})();
