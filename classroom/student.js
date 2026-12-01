import {studentEntryClosed,CLASSROOM_CLOSED_MESSAGE} from './access-state.js';
const frame = document.querySelector('#lesson');
document.querySelectorAll('form.entry, form#entry').forEach(form => {
const code = form.querySelector('input');
const status = form.querySelector('[role=status]');
if(studentEntryClosed(form.dataset.course)){
  status.textContent=CLASSROOM_CLOSED_MESSAGE;
  form.querySelectorAll('input,button').forEach(control=>{control.disabled=true;});
  form.addEventListener('submit',event=>event.preventDefault());
  return;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter || form.querySelector('button');
  if (form.dataset.busy) return;
  form.dataset.busy = 'true';
  button.disabled = true;
  status.textContent = '수업을 여는 중이에요.';
  try {
    if (form.dataset.course === 'cardnews') {
      const room = code.value.trim().toLowerCase();
      const result = await fetch('/api/goseong?action=join', {
        method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({room})
      });
      if (!result.ok) {
        status.textContent = result.status === 410 ? CLASSROOM_CLOSED_MESSAGE : result.status === 403 ? '수업 코드를 다시 확인해 주세요.' : '연결을 다시 확인해 주세요.';
        code.focus();
        return;
      }
      sessionStorage.setItem('cardnews-entry-room', room);
      location.assign('/classroom/goseong/');
      return;
    }
    if (form.dataset.course === 'seo') {
      const {openSeoLesson} = await import('./seo-entry.js');
      await openSeoLesson(code.value, form.dataset.bundle);
      code.value = '';
      return;
    }
    const response = await fetch('/api/claude101-suite?fn=classroom-entry', {
      method: 'POST',
      cache: 'no-store',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({code: code.value, course: form.dataset.course})
    });
    if(response.status===410){status.textContent=CLASSROOM_CLOSED_MESSAGE;return;}
    if (response.status === 403) {
      status.textContent = '수업 코드를 다시 확인해 주세요.';
      code.focus();
      code.select();
      return;
    }
    if (!response.ok) throw new Error();
    const {key} = await response.json();
    const {readLesson} = await import('./read-lesson.js');
    const html = await readLesson(key, form.dataset.bundle);
    if (['youtube-plan', 'card-publishing', 'instagram-dm', 'homepage-prompt', 'agentic-practice', 'first-report', 'fm-report', 'instagram-reels', 'stock-report'].includes(form.dataset.course)) {
      const url = URL.createObjectURL(new Blob([html], {type: 'text/html;charset=utf-8'}));
      location.assign(url);
      return;
    }
    frame.srcdoc = html;
    frame.hidden = false;
    document.querySelector('main').hidden = true;
    document.querySelector('header').hidden = true;
    code.value = '';
    status.textContent = '';
    frame.focus();
  } catch (error) {
    if (form.dataset.course === 'seo' && error.name === 'OperationError') {
      status.textContent = '수업 코드를 다시 확인해 주세요.';
      code.focus();
      code.select();
      return;
    }
    status.textContent = '수업을 열지 못했어요. 잠시 후 다시 시도해 주세요.';
  } finally {
    delete form.dataset.busy;
    button.disabled = false;
  }
});
});
