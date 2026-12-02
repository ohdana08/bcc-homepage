import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.108.2';
const $=id=>document.getElementById(id), origin=location.origin;
const status=text=>{$('status').textContent=text};
const {supabaseUrl,supabaseAnonKey}=await fetch('/api/config').then(r=>r.json());
const db=createClient(supabaseUrl,supabaseAnonKey,{auth:{storage:window.bccBrowserSession,flowType:'pkce'}});
if(parent===window){
 const code=new URLSearchParams(location.search).get('code');
 if(code){const {data:{session}}=await db.auth.getSession();if(session){sessionStorage.removeItem('bcc-a-oauth');document.body.textContent='Google 로그인이 완료됐어요. 원래 실습 탭으로 돌아가세요.';window.close()}else status('로그인을 완료하지 못했습니다. 실습 탭에서 다시 시도하세요.')}
 else{sessionStorage.setItem('bcc-a-oauth','1');const {error}=await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:origin+'/admin.html',queryParams:{prompt:'select_account'}}});if(error)status('Google 로그인을 시작하지 못했습니다.')}
}else{
 let owner='',version=null,remote=null,latest=null,active=false,timer,busy=false,epoch=0;
 const send=(type,draft)=>parent.postMessage({channel:'bcc-a-progress',type,draft},origin);
 async function save(){
  if(!active||busy||!latest)return;
  const user=owner,old=version,draft=latest,v=crypto.randomUUID(),generation=epoch;busy=true;
  try{const table=db.from('classroom_a_drafts'),row={draft,version:v};
   const result=old?await table.update(row).eq('user_id',user).eq('version',old).select('version').maybeSingle():await table.insert({...row,user_id:user}).select('version').single();
   if(generation!==epoch)return;
   if(result.error||!result.data){active=false;await connect(true);status('계정 저장 내용을 확인한 뒤 불러오거나 현재 진도를 저장하세요.');return}
   version=v;remote=draft;status('내 계정에 저장됨');
  }catch{if(generation===epoch){active=false;status('계정 저장 실패 · 다시 연결하세요.');$('login').hidden=false}}
  finally{busy=false;if(active&&latest!==draft)schedule()}
 }
 function schedule(){clearTimeout(timer);if(active){status('계정에 저장 중…');timer=setTimeout(save,400)}}
 async function connect(force=false){
  const {data:{session}}=await db.auth.getSession(),user=session?.user.id||'';
  if(!force&&owner===user)return;
  const generation=++epoch;owner=user;active=false;version=null;remote=null;
  $('restore').hidden=$('use').hidden=true;$('login').hidden=!!user;
  if(!user){status('');return}
  const {data,error}=await db.from('classroom_a_drafts').select('draft,version').eq('user_id',user).maybeSingle();
  if(generation!==epoch)return;
  if(error){status('계정 저장소 연결 실패');$('login').hidden=false;return}
  remote=data?.draft;version=data?.version||null;
  if(!force){
   active=true;
   if(remote){latest=remote;send('restore',remote);status('내 계정의 진도를 불러왔어요.')}else schedule();
   return;
  }
  if(remote){$('restore').hidden=$('use').hidden=false;status('저장된 진도가 있어요.');if(latest&&remote.page===latest.page&&remote.furthest===latest.furthest&&Object.keys(remote.state||{}).every(k=>remote.state[k]===latest.state?.[k])){active=true;status('내 계정에 저장됨')}}
  else{$('use').hidden=false;status('현재 진도 저장을 누르면 이후 자동 저장됩니다.')}
 }
 $('restore').onclick=()=>{if(remote){latest=remote;active=true;send('restore',remote);status('계정 진도를 불러왔어요.')}};
 $('use').onclick=()=>{active=true;schedule()};
 $('login').onclick=()=>{if(owner){connect(true);return}window.open('/classroom/a-draft.html','_blank','noopener')};
 window.addEventListener('message',e=>{if(e.origin!==origin||e.source!==parent||e.data?.channel!=='bcc-a-progress'||e.data.type!=='save')return;latest=e.data.draft;schedule()});
 db.auth.onAuthStateChange(()=>setTimeout(()=>connect(),0));send('ready');await connect()
}
