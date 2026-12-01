import {STUDENT_ACCESS_CLOSED,CLASSROOM_CLOSED_MESSAGE} from './access-state.js';
if(STUDENT_ACCESS_CLOSED){document.querySelector('[role=status]').textContent=CLASSROOM_CLOSED_MESSAGE;document.querySelectorAll('form input,form button').forEach(el=>{el.disabled=true;});}
document.querySelector('form').onsubmit=async event=>{
 event.preventDefault();
 if(STUDENT_ACCESS_CLOSED)return;
 const status=document.querySelector('[role=status]');
 try{
  const response=await fetch('/api/setup-entry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:document.querySelector('input').value})});
  if(!response.ok){status.textContent='수업 코드를 확인해 주세요.';return}
  location.replace('/classroom/setup/'+location.hash);
 }catch{status.textContent='연결을 확인하고 다시 시도해 주세요.'}
};
