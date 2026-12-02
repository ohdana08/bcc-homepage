import {abcSteps,paceUrl} from './abc-steps.js';
const button=document.querySelector('#advance'),msg=document.querySelector('#message');
let step,sessionClient;
async function sync(write=false){
  button.disabled=true;
  try{
    const options={cache:'no-store'};
    if(write){
      if(!sessionClient){
        const config=await fetch('/api/config').then(r=>r.json());
        const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2.108.2');
        sessionClient=createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{storage:window.bccBrowserSession}});
      }
      const token=(await sessionClient.auth.getSession()).data.session?.access_token;
      if(!token)throw Error('강사 계정으로 로그인한 뒤 이 진행판을 다시 여세요.');
      Object.assign(options,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({step:step+1})});
    }
    const r=await fetch(paceUrl,options);
    if(!r.ok && r.status!==409)throw Error(r.status===403?'등록된 강사 계정으로 로그인하세요.':'진도를 확인하지 못했습니다. 다시 시도하세요.');
    step=(await r.json()).step;
    document.querySelector('#current').textContent='학생에게 열린 단계 · '+abcSteps[step-1];
    button.textContent=abcSteps[step]?abcSteps[step]+' 열기':'모든 단계가 열렸습니다';
    msg.textContent='';
  }catch(e){msg.textContent=e.message}
  finally{button.disabled=step===abcSteps.length}
}
button.onclick=()=>sync(Number.isInteger(step));sync();
