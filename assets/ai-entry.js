// Remember a single recent source within this tab. Do not persist the referring URL.
(() => {
  const hosts = new Map(Object.entries({
    'chatgpt.com':'chatgpt','chat.openai.com':'chatgpt','gemini.google.com':'gemini',
    'perplexity.ai':'perplexity','www.perplexity.ai':'perplexity','claude.ai':'claude',
    'copilot.microsoft.com':'copilot','grok.com':'grok','chat.deepseek.com':'deepseek'
  }));
  const providers = new Set(hosts.values());
  const key='bcc-ai-v1', ttl=1800000, url=new URL(location.href), q=url.searchParams;
  let row;
  const get=()=>row && Date.now()>=row.at && Date.now()-row.at<ttl ?
    {provider:row.provider,evidence:row.evidence,visit:row.visit}:null;
  window.BCCAI={get};
  const requested=q.get('bcc_visit');
  const lesson=/^\/classroom(?:\/|$)/.test(url.pathname)||url.hash.startsWith('#class-url=');
  // Keep the test submission guard even when storage or tracking is disabled.
  if(requested==='test'||requested==='class'||lesson)
    window.BCCAudience={kind:requested==='test'?'test':'class',fresh:false};
  try {
    const reset=()=>{row=null;sessionStorage.removeItem(key)};
    if(navigator.doNotTrack==='1'||navigator.globalPrivacyControl ||
       /[?&#](?:qa|bcc_analytics_debug|debug_mode|gtm_debug)(?:[=&#]|$)/i.test(url.search+url.hash) ||
       ['qa','bcc_analytics_debug','debug_mode','gtm_debug'].some(k=>q.has(k)) ||
       ['bcc-inquiry-test','bcc-lecture-request-ga4-debug-v1'].some(k=>sessionStorage.getItem(k)==='1')) return reset();
    if(q.get('mode')==='edit'||q.has('key')||q.has('receipt'))return;
    let ref;
    try{ref=new URL(document.referrer)}catch{}
    const internal=ref?.origin===url.origin;
    // Purpose is a tab-scoped signal, never proof of a customer's identity.
    const purposeKey='bcc-purpose-v1', now=Date.now();
    const kinds=['test','class','prospect','unknown'];
    let prior;
    try{prior=JSON.parse(sessionStorage.getItem(purposeKey))}catch{}
    const active=kinds.includes(prior?.kind) && prior.at<=now && now-prior.at<ttl;
    const outreach=/^(instagram|youtube|tiktok|naver_clip|naver_blog|naver|google|threads|kakao|facebook|newsletter|bing|daum|ig|yt|tt|clip|blog|chatgpt|perplexity|gemini|claude)$/i.test(q.get('utm_source')||'')
      || (ref?.protocol==='https:' && !internal && !/(^|\.)bccconsulting\.kr$/.test(ref.hostname));
    let kind=active?prior.kind:'unknown';
    if(requested==='reset')kind='unknown';
    else if(kinds.includes(requested))kind=requested;
    else if(kind!=='test' && lesson)kind='class';
    else if(kind==='unknown' && outreach)kind='prospect';
    const fresh=!active || prior.kind!==kind;
    window.BCCAudience={kind,fresh};
    if(fresh){
      sessionStorage.removeItem('bcc-geo-entry-v1');
      if(prior)reset();
    }
    sessionStorage.setItem(purposeKey,JSON.stringify({kind,at:now}));
    if(kind==='test'||kind==='class')return reset();
    const byHost=ref?.protocol==='https:' && hosts.get(ref.hostname);
    const src=(q.get('utm_source')||'').toLowerCase();
    const byTag=hosts.get(src)||(providers.has(src)?src:null);
    const navigation=(!ref||internal)&&['homepage','institution-menu','student_works','course_cardnews','course_shorts','ittools_gpts','project_instruction'].includes(src);
    if(q.getAll('utm_source').length>1 || (byHost && q.has('utm_source') && byHost!==byTag)
        || (byTag && ref && !byHost && !internal) || (!byHost&&!byTag&&!navigation&&(q.has('utm_source')||ref&&!internal))) return reset();
    try{row=JSON.parse(sessionStorage.getItem(key))}catch{}
    if(!Number.isFinite(row?.at)||!get()||!providers.has(row.provider)||!['utm','agent','referrer','both'].includes(row.evidence)
        || !/^[a-f0-9-]{36}$/.test(row.visit))reset();
    const provider=byHost||byTag;
    if(provider){
      const agent=src==='chatgpt'&&q.get('utm_medium')==='referral'&&q.get('utm_campaign')==='bcc_business_agent';
      const evidence=agent?'agent':byHost?(byTag?'both':'referrer'):'utm';
      if(row?.provider!==provider || row.evidence!==evidence)
        row={provider,evidence,visit:crypto.randomUUID(),at:Date.now()};
    }
    if(!row)return;
    row.at=Date.now();
    sessionStorage.setItem(key,JSON.stringify(row));
    if(provider && ['https://bccconsulting.kr','https://www.bccconsulting.kr'].includes(url.origin)){
      fetch('/api/geo-funnel',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({step:'ai_visit',...get()})}).catch(()=>{});
    }
    const carry=e=>{
      const link=e.target.closest?.('a[href]');
      if(!link)return;
      const dest=new URL(link.href,location.href);
      if(dest.origin!=='https://ddakfit.bccconsulting.kr')return;
      if(get())dest.searchParams.set('bcc_ai',row.provider);
      else dest.searchParams.delete('bcc_ai');
      link.href=dest.href;
    };
    for(const event of ['click','auxclick','contextmenu'])document.addEventListener(event,carry,true);
  }catch{/* Storage and measurement failures must never prevent submission. */}
})();
