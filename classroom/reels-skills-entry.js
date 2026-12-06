import {CLASSROOM_CLOSED_MESSAGE, studentEntryClosed} from './access-state.js';
import {readLesson} from './read-lesson.js';

const form = document.querySelector('[data-reels-entry]');
const {course, bundle} = form.dataset;
const input = form.querySelector('input');
const button = form.querySelector('button');
const status = form.querySelector('[role=status]');
const frame = document.querySelector('#lesson');
let active = false;
let expiryTimer;

function closeLesson() {
  clearTimeout(expiryTimer);
  if (active) {
    frame.removeAttribute('srcdoc');
    frame.hidden = true;
    document.querySelector('main').hidden = false;
    document.querySelector('body > header').hidden = false;
    active = false;
  }
  input.disabled = button.disabled = studentEntryClosed(course);
  if (input.disabled) status.textContent = CLASSROOM_CLOSED_MESSAGE;
}

closeLesson();
window.addEventListener('pageshow', event => { if (event.persisted) closeLesson(); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && studentEntryClosed(course)) closeLesson();
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (button.disabled || !input.reportValidity()) return;
  button.disabled = true;
  status.textContent = '수업 코드를 확인하고 있습니다.';
  try {
    const response = await fetch('/api/claude101-suite?fn=classroom-entry', {
      method:'POST', cache:'no-store',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({course, code:input.value.trim()})
    });
    if (response.status === 410) {
      status.textContent = CLASSROOM_CLOSED_MESSAGE;
      return;
    }
    if (response.status === 403) {
      status.textContent = '수업 코드를 다시 확인해 주세요.';
      input.select();
      return;
    }
    if (!response.ok) throw new Error();
    const {key, day} = await response.json();
    const html = await readLesson(key, bundle);
    const lastMidnight = Date.parse(day.slice(0,4)+'-'+day.slice(4,6)+'-'+day.slice(6,8)+'T00:00:00+09:00');
    const untilEnd = lastMidnight + 86400000 - Date.now();
    if (!(untilEnd > 0) || studentEntryClosed(course)) {
      status.textContent = CLASSROOM_CLOSED_MESSAGE;
      return;
    }
    input.value = '';
    status.textContent = '';
    frame.srcdoc = html;
    frame.hidden = false;
    document.querySelector('main').hidden = true;
    document.querySelector('body > header').hidden = true;
    active = true;
    frame.focus();
    expiryTimer = setTimeout(closeLesson, untilEnd);
  } catch {
    status.textContent = '수업을 열지 못했습니다. 잠시 후 다시 시도해 주세요.';
  } finally {
    button.disabled = studentEntryClosed(course);
  }
});
