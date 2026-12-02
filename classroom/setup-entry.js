import {abcDay,koreaClassDate,STUDENT_ACCESS_CLOSED,CLASSROOM_CLOSED_MESSAGE} from './access-state.js';
const todayGuide=koreaClassDate()===abcDay && /^#(antigravity|codex|claude)-(windows|mac)\/\d+$/.test(location.hash);
if(todayGuide)document.querySelector('[role=status]').textContent='오늘 A·B·C 수업 코드 중 하나를 입력하고 Google로 로그인하세요.';
if(STUDENT_ACCESS_CLOSED && !todayGuide){document.querySelector('[role=status]').textContent=CLASSROOM_CLOSED_MESSAGE;document.querySelectorAll('form input,form button').forEach(el=>{el.disabled=true;});}
document.querySelector('form').onsubmit=async event=>{
 event.preventDefault();
 if(todayGuide){
  const code=document.querySelector('input').value.trim();
  if(!/^[0-9]{8}[abc]$/i.test(code)){document.querySelector('[role=status]').textContent='오늘 A·B·C 수업 코드를 입력하세요.';return;}
  sessionStorage.setItem('bcc-abc-guide',location.hash);sessionStorage.setItem('bcc-guide-code',code);location.assign('/classroom/');return;
 }
 if(STUDENT_ACCESS_CLOSED)return;
 const status=document.querySelector('[role=status]');
 try{
  const response=await fetch('/api/setup-entry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:document.querySelector('input').value})});
  if(!response.ok){status.textContent='수업 코드를 확인해 주세요.';return}
  location.replace('/classroom/setup/'+location.hash);
 }catch{status.textContent='연결을 확인하고 다시 시도해 주세요.'}
};
