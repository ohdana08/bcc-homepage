import {abcStart,paceUrl} from './abc-steps.js';

// Installed before the lesson creates its document. The same window is retained
// when the packaged tutorial replaces a chapter with document.open().
function installPace(initial,url,day){
  let limit=initial,busy=false;
  window.abcLimit=()=>limit;
  window.abcAllow=target=>{
    if(target<=limit)return true;
    let message=document.getElementById('abc-wait');
    if(!message){
      message=document.createElement('div');
      message.id='abc-wait';message.setAttribute('role','status');
      message.style.cssText='position:fixed;bottom:80px;left:50%;transform:translateX(-50%);z-index:100000;background:#182c42;color:white;padding:12px 18px;border-radius:8px';
      document.body.append(message);
    }
    message.textContent='강사가 다음 단계를 열면 이동할 수 있어요.';
    return false;
  };
  async function refresh(){
    if(busy)return;
    busy=true;
    try{
      const response=await fetch(url,{cache:'no-store'});
      if(!response.ok)return;
      const state=await response.json();
      if(state.day!==day){location.replace(location.origin+'/classroom/');return}
      if(state.step>limit){limit=state.step;document.getElementById('abc-wait')?.remove()}
    }catch{}finally{busy=false}
  }
  setInterval(refresh,3500);
}

export async function paceLesson(course,html){
  if(!Object.hasOwn(abcStart,course))return html;
  const r=await fetch(paceUrl,{cache:'no-store'});
  if(!r.ok)throw Error('진도를 불러오지 못했습니다.');
  const {step,day}=await r.json();
  if(step<abcStart[course])throw Error('강사가 이 실습을 열면 입장할 수 있어요.');
  const boot='<script>('+installPace.toString()+')('+JSON.stringify(step)+','+JSON.stringify(location.origin+paceUrl)+','+JSON.stringify(day)+');</script>';
  html=html.replace(/<!doctype html>/i,m=>m+boot);
  if(course==='fm-report'){
    html=html.replace('function go(i){page=i;', 'function go(i){if(!window.abcAllow(i+1))return;page=i;')
      .replace('page=Math.min(d.page,names.length-1)','page=Math.min(d.page,names.length-1,window.abcLimit()-1)')
      .replace("if(page===5){try", "if(page===5){if(!window.abcAllow(7))return;try");
  }else if(course==='first-report'){
    html=html.replace('function show(n){page=n;', 'function show(n){if(!window.abcAllow(7+n))return;page=n;')
      .replace("page===2?location.assign(", "page===2?window.abcAllow(10)&&location.assign(");
  }else{
    html=html.replace('if(index<0)return;', 'if(index<0||!window.abcAllow([10,22,27,28][index]))return;')
      .replaceAll('e.stopImmediatePropagation();step++;draw()', 'e.stopImmediatePropagation();if(!window.abcAllow(11+step))return;step++;draw()')
      .replace('current=n;', 'if(!window.abcAllow(10+n))return;current=n;')
      .replace('show(window.fmLast?steps.length-1:0)', 'show(window.fmLast?Math.min(steps.length-1,window.abcLimit()-10):0)');
  }
  return html;
}
