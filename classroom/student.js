import { readLesson } from './read-lesson.js';

const form = document.querySelector('#entry');
const code = document.querySelector('#course-code');
const status = document.querySelector('#entry-status');
const frame = document.querySelector('#lesson');
const button = form.querySelector('button');

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (button.disabled) return;
  button.disabled = true;
  status.textContent = '수업을 여는 중이에요.';
  try {
    const response = await fetch('/api/claude101-suite?fn=classroom-entry', {
      method: 'POST',
      cache: 'no-store',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({code: code.value, course: form.dataset.course})
    });
    if (response.status === 403) {
      status.textContent = '수업 코드를 다시 확인해 주세요.';
      code.focus();
      code.select();
      return;
    }
    if (!response.ok) throw new Error();
    const {key} = await response.json();
    frame.srcdoc = await readLesson(key, form.dataset.bundle);
    frame.hidden = false;
    document.querySelector('main').hidden = true;
    document.querySelector('header').hidden = true;
    code.value = '';
    status.textContent = '';
    frame.focus();
  } catch {
    status.textContent = '수업을 열지 못했어요. 잠시 후 다시 시도해 주세요.';
  } finally {
    button.disabled = false;
  }
});
