// The entry page owns the account connection while the packaged lesson changes pages.
export async function openAccountLesson({client,user,course,html}) {
  const table=client.from('classroom_student_notes');
  const {data,error}=await table.select('field,value').eq('user_id',user.id).eq('course',course);
  if(error) throw error;
  const values=new Map(data.map(row=>[row.field,row.value]));
  const pending=new Map();
  let saving=false,timer,stopped=false;
  const shell=document.createElement('section');
  shell.style.cssText='position:fixed;inset:0;background:white;display:flex;flex-direction:column;z-index:10000';
  const status=document.createElement('small');
  status.setAttribute('role','status');
  status.style.cssText='padding:4px 12px;font:13px system-ui;color:#344563';
  const frame=document.createElement('iframe');
  frame.title='내 계정의 수업 실습실';
  frame.style.cssText='width:100%;flex:1;border:0';
  shell.append(status,frame);
  document.body.append(shell);
  status.textContent='Google 계정에 연결됨';
  // Give the lesson its own storage view before its scripts read browser defaults.
  // Only keys written by this lesson enter its private course record.
  const seed=Object.fromEntries([...values].filter(([key])=>key.startsWith('store:')).map(([key,v])=>[key.slice(6),v]));
  const initial=JSON.stringify(seed).replaceAll('<','\\u003c');
  const bootstrap='<script>(()=>{const items=new Map(Object.entries('+initial+'));Object.defineProperty(window,"localStorage",{configurable:true,value:{get length(){return items.size},key:i=>[...items.keys()][i]??null,getItem:k=>items.get(String(k))??null,setItem(k,v){items.set(String(k),String(v));parent.postMessage({classroomStorage:[String(k),String(v)]},location.origin)},removeItem(k){items.delete(String(k));parent.postMessage({classroomStorage:[String(k),null]},location.origin)},clear(){for(const k of [...items.keys()])this.removeItem(k)}}})})();</script>';
  html=html.replace(/^(\s*<!doctype[^>]*>)?/i,match=>match+bootstrap);
  const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
  async function flush(){
    if(saving||stopped||!pending.size)return;
    saving=true;
    const batch=new Map(pending);
    try {
      const rows=Array.from(batch,([field,value])=>({user_id:user.id,course,field,value}));
      const {error}=await table.upsert(rows,{onConflict:'user_id,course,field'});
      if(error)throw error;
      for(const [k,v] of batch)if(pending.get(k)===v)pending.delete(k);
      status.textContent=pending.size?'저장 중…':'내 Google 계정에 저장됨';
    } catch {status.textContent='계정 저장 대기 중 · 연결되면 다시 저장합니다.'}
    finally {saving=false;if(pending.size&&!stopped){clearTimeout(timer);timer=setTimeout(flush,2000)}}
  }
  window.addEventListener('message',event=>{
    if(event.source!==frame.contentWindow||event.origin!==location.origin||!frame.contentDocument?.URL.startsWith(url))return;
    const pair=event.data?.classroomStorage;
    if(!Array.isArray(pair)||typeof pair[0]!=='string'||pair[0].length>180)return;
    if(pair[1]===null||typeof pair[1]==='string')change('store:'+pair[0],pair[1]??'');
  });
  function change(key,value){
    if(stopped||values.get(key)===value)return;
    values.set(key,value);pending.set(key,value);
    status.textContent='저장 중…';clearTimeout(timer);timer=setTimeout(flush,350);
  }
  window.addEventListener('beforeunload',e=>{if(pending.size){e.preventDefault();e.returnValue=''}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)void flush()});
  const controls='textarea[id],select[id],input[id]:is(:not([type]),[type=text],[type=url],[type=number],[type=time],[type=date],[type=checkbox],[type=radio])';
  let first=true,currentDoc,currentRoot,observer;
  function attach(){
    const doc=frame.contentDocument,w=frame.contentWindow;
    if(!doc?.body||!w||!doc.URL.startsWith(url))return;
    if(currentDoc===doc&&currentRoot===doc.body)return;
    currentDoc=doc;currentRoot=doc.body;
    if(first){
      first=false;
      const pos=values.get('@position');
      if(pos){
        if(pos.startsWith('#')&&/^#[\w-]{1,80}$/.test(pos)) w.location.hash=pos;
        if(pos.startsWith('fm:')&&typeof w.fmOpen==='function')w.fmOpen(pos.slice(3));
        if(/^\d{1,2}$/.test(pos)){
          const n=Number(pos);
          if(course==='homepage-prompt')w.go?.(n-1);
          if(course==='first-report')w.show?.(n-1);
          if(course==='card-publishing')w.show?.(n);
        }
      }
    }
    const restored=new WeakSet();
    function key(field){return 'input:'+field.id}
    function restore(){
      for(const field of doc.querySelectorAll(controls)){
        if(restored.has(field))continue;
        restored.add(field);
        const value=values.get(key(field));
        if(value===undefined)continue;
        if(['checkbox','radio'].includes(field.type))field.checked=value==='true';else field.value=value;
        field.dispatchEvent(new Event('input',{bubbles:true}));
        field.dispatchEvent(new Event('change',{bubbles:true}));
      }
    }
    function edit(e){
      if(!e.isTrusted||!e.target.matches?.(controls))return;
      const f=e.target;change(key(f),['checkbox','radio'].includes(f.type)?String(f.checked):f.value);
    }
    function position(){
      if(w.fmCurrent)return 'fm:'+w.fmCurrent;
      if(w.location.hash)return w.location.hash;
      const label=doc.querySelector('#position,#pos,header span');
      return label?.textContent.match(/^\s*(\d+)\s*\/\s*\d+/)?.[1];
    }
    function update(){restore();const pos=position();if(pos)change('@position',pos)}
    restore();
    doc.addEventListener('input',edit);doc.addEventListener('change',edit);
    observer?.disconnect();observer=new MutationObserver(update);
    observer.observe(doc.body,{childList:true,subtree:true,characterData:true});
    w.addEventListener('hashchange',update);
  }
  frame.addEventListener('load',attach);
  frame.src=url;
  const poll=setInterval(attach,500);
  client.auth.onAuthStateChange((_event,session)=>{
    if(session?.user.id===user.id)return;
    stopped=true;clearInterval(poll);clearTimeout(timer);observer?.disconnect();frame.remove();URL.revokeObjectURL(url);
    status.textContent='계정이 변경됐습니다. 실습실을 다시 열어 주세요.';
  });
}
