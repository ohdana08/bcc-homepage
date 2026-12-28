import {attribution,entry,cleanPath,testing,recentCheck,leadSource,validTags,isId} from './traffic.js';

const url=new URL(location.href);
const education=/^\/geo-education(?:\/|$)/.test(url.pathname);
const production=['https://bccconsulting.kr','https://www.bccconsulting.kr'].includes(url.origin);
export const preview=!production || testing(url);
export const internalTest=window.BCCAudience?.kind==='test'||url.searchParams.get('bcc_visit')==='test';
const mode=internalTest?'test':window.BCCAudience?.kind;
function preserveMode(){
  if(mode!=='test' && mode!=='class')return;
  for(const link of document.querySelectorAll('a[href^="/geo-education/"],a[href^="/geo-check/"]')){
    const target=new URL(link.href);
    target.searchParams.set('bcc_visit',mode);
    link.href=target.pathname+target.search+target.hash;
  }
  if(internalTest){
    const note=document.createElement('p');
    note.textContent='내부 테스트 중 · 이 페이지에서는 상담이 접수되지 않습니다.';
    note.style.cssText='text-align:center;background:#ffe599;color:#111;padding:8px';
    document.querySelector('main')?.prepend(note);
  }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',preserveMode);
else preserveMode();
const optedOut=navigator.globalPrivacyControl===true || navigator.doNotTrack==='1';
let visit,store,finished=false;
const finishKey='bcc-geo-completed-v1';
const pendingKey='bcc-geo-receipts-v1';
function pending(){
  try {
    const entries=JSON.parse(store.getItem(pendingKey));
    return entries.filter(x=>x.at>Date.now()-86400000 && x.at<=Date.now() && validTags(x)
      && isId(x.id) && isId(x.reference) && ['agency','education'].includes(x.intent)).slice(-5);
  }catch{return []}
}
function remember(entries){try{store?.setItem(pendingKey,JSON.stringify(entries.slice(-5)))}catch{}}
async function send(step,row){
  const {id,channel,medium,campaign,content,reference,intent,afterCheck}=row;
  for (const wait of [0,1000,4000]) {
    if(wait)await new Promise(resolve=>setTimeout(resolve,wait));
    try {
      const r=await fetch('/api/geo-funnel',{method:'POST',credentials:'omit',keepalive:true,
        referrerPolicy:'origin',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({audience:row.audience,id,channel,medium,campaign,content,step,reference,intent,afterCheck})});
      if(r.ok){if(reference)remember(pending().filter(x=>x.reference!==reference));return}
      if(r.status<500 && r.status!==429)return;
    }catch{}
  }
}
if(!preview && !optedOut){
  try{store=sessionStorage}catch{}
  try{
    if(education){
      entry(url,document.referrer,store,Date.now(),undefined,true);
      visit=recentCheck(store);
    }else{
      visit=entry(url,document.referrer,store);
      const safe=new URL(cleanPath(url,visit),url);
      if(mode==='test'||mode==='class')safe.searchParams.set('bcc_visit',mode);
      const path=safe.pathname+safe.search+safe.hash;
      if(location.pathname+location.search+location.hash!==path)history.replaceState(history.state,'',path);
      window.dataLayer=window.dataLayer||[];
      window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};
      const script=document.createElement('script');
      script.src='/assets/bcc-analytics.js?v=geo-funnel1';
      document.head.append(script);
    }
  }catch{/* Storage, analytics and history are optional. */}
  if(visit){
    visit.audience=window.BCCAudience?.kind||'unknown';
    try{finished=store?.getItem(finishKey)===visit.id}catch{}
    if(!education){
      void send('landing',visit);
      void send('visit',visit);
    }
    for(const row of pending())void send('submitted',row);
  }
}
export function event(action){
  if(!visit)return;
  if(action==='finish'){
    finished=true;
    try{store?.setItem(finishKey,visit.id)}catch{}
  }
  if(['start','finish','audit'].includes(action))void send(action,visit);
  try{window.gtag?.('event','geo_check_'+action,{bcc_audience:visit.audience,page_type:'geo_check',geo_channel:visit.channel,
    geo_medium:visit.medium,geo_campaign:visit.campaign,geo_content:visit.content})}catch{}
}
function tag(source){
  const ai=window.BCCAI?.get();
  if(!ai)return source;
  const tags=new URLSearchParams(source);
  const kept=new URLSearchParams();
  for(const key of ['page','intent','ref'])if(tags.has(key))kept.set(key,tags.get(key));
  kept.set('ai_provider',ai.provider);
  kept.set('ai_evidence',ai.evidence);
  kept.set('ai_visit',ai.visit);
  for(const [key,value] of tags){
    if(kept.has(key))continue;
    kept.set(key,value);
    if(kept.toString().length>195)kept.delete(key);
  }
  return kept.toString();
}
export function receipt(intent){
  if(!visit){
    const page=education?'geo-education':'geo-check';
    const params=new URLSearchParams({page,intent});
    if(education && !optedOut){
      const tags=attribution(url,document.referrer);
      for(const [k,v] of Object.entries(tags))if(v)params.set('utm_'+(k==='channel'?'source':k),v);
    }
    return {source:tag(params.toString()),accepted(){}};
  }
  const reference=crypto.randomUUID();
  return {source:tag(leadSource(visit,reference,intent)),reference,accepted(){
    const row={...visit,reference,intent,afterCheck:finished,at:Date.now()};
    remember([...pending(),row]);
    void send('submitted',row);
  }};
}
