// 수업 실습실 입구의 「상상 속 동물원」 카드: 코드가 맞으면 동물원 화면으로 이동한다.
const form = document.querySelector('form[data-zoo-entry]');
form?.addEventListener('submit', async event => {
  event.preventDefault();
  const status = form.querySelector('[role=status]');
  const code = form.querySelector('input').value.trim();
  status.textContent = '확인하고 있어요…';
  try {
    const r = await fetch('/api/claude101-suite?fn=zoo&action=join', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({room: code}), cache: 'no-store'
    });
    if (!r.ok) { status.textContent = '수업 코드가 맞지 않아요. 다시 확인해 주세요.'; return; }
    sessionStorage.setItem('zoo-room', code);
    location.href = '/classroom/zoo.html';
  } catch { status.textContent = '연결에 실패했어요. 잠시 후 다시 눌러 주세요.'; }
});
