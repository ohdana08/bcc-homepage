import {readLesson} from './read-lesson.js';
import {studentEntryClosed,CLASSROOM_CLOSED_MESSAGE} from './access-state.js';
const form=document.querySelector('form'),button=form.querySelector('button'),status=form.querySelector('[role=status]');
button.disabled=false;
if(studentEntryClosed('creative-promo')){button.disabled=true;status.textContent=CLASSROOM_CLOSED_MESSAGE;}
form.onsubmit=async event=>{
 event.preventDefault();button.disabled=true;
 try{
 const response=await fetch('/api/claude101-suite?fn=classroom-entry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({course:'creative-promo',code:form.querySelector('input').value.trim()})});
 if(!response.ok){status.textContent=response.status===410?CLASSROOM_CLOSED_MESSAGE:response.status===403?'수업 코드를 다시 확인해 주세요.':'잠시 후 다시 시도해 주세요.';return;}
 const {key}=await response.json();
 const html=await readLesson(key,'./student-creative-promo-lesson-v1.bin');
 location.assign(URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'})));
 }catch{status.textContent='수업을 열지 못했어요. 다시 시도해 주세요.';}finally{button.disabled=studentEntryClosed('creative-promo');}
};
