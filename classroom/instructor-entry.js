import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.108.2';

async function showInstructorEntry() {
  const config = await fetch('/api/config').then(response => response.json());
  const client = createClient(config.supabaseUrl, config.supabaseAnonKey, {auth:{storage:window.bccBrowserSession,detectSessionInUrl:false}});
  const {data:{session}} = await client.auth.getSession();
  if (!session) return;
  const response = await fetch('/api/claude101-suite?fn=classroom-preview&course=instructor-access', {
    cache:'no-store', headers:{Authorization:'Bearer ' + session.access_token}
  });
  if (!response.ok || !(await response.json()).instructor) return;
  if (document.querySelector('#roomGate') || location.pathname.endsWith('/cardnews-student.html')) {
    location.replace('/classroom/cardnews.html?from=teacher');
    return;
  }
  const routes = {
    cardnews:'cardnews', shorts:'shorts', reels:'preview', seo:'seo',
    'fm-report':'fm-report', 'stock-report':'stock-report', 'instagram-reels':'instagram-reels',
    'reels-skills':'reels-skills-teacher', 'card-publishing':'card-publishing-teacher', 'instagram-dm':'instagram-dm-teacher'
  };
  for (const form of document.querySelectorAll('form[data-course]')) {
    const route = routes[form.dataset.course];
    if (!route) continue;
    const link = document.createElement('a');
    link.className='preview-link';
    link.href='/classroom/'+route+'.html?from=teacher';
    link.textContent='강사로 수업 바로 열기 →';
    form.replaceWith(link);
  }
}
showInstructorEntry().catch(() => {});
