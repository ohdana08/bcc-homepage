import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.108.2';
async function enter(){
 const config=await fetch('/api/config').then(r=>r.json());
 const db=createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{storage:window.bccBrowserSession}});
 const {data:{session}}=await db.auth.getSession();
 if(!session)throw Error('관리자 로그인 후 이 화면을 다시 열어 주세요.');
 const result=await fetch('/api/classroom-owner',{method:'POST',headers:{Authorization:'Bearer '+session.access_token}});
 if(!result.ok)throw Error('선생님 계정만 이용할 수 있어요.');
 const target=new URL(new URLSearchParams(location.search).get('next')||'/classroom/owner.html',location.origin);
 location.replace(target.origin===location.origin&&target.pathname.startsWith('/classroom/')?target.pathname+target.search+location.hash:'/classroom/owner.html');
}
enter().catch(e=>document.getElementById('status').textContent=e.message);
