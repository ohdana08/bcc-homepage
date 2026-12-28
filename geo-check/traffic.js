// Browser and server share one vocabulary. Never collect the raw URL, search terms or referrer.
export const channels = {
  instagram:'인스타그램', youtube:'유튜브', tiktok:'틱톡', naver_clip:'네이버 클립',
  naver_blog:'네이버 블로그', threads:'스레드', kakao:'카카오톡', facebook:'페이스북',
  naver:'네이버', google:'구글', daum:'다음', bing:'빙', chatgpt:'ChatGPT',
  perplexity:'Perplexity', gemini:'Gemini', claude:'Claude', newsletter:'뉴스레터',
  internal:'홈페이지 내부', direct:'직접·출처 미상', other:'기타 유입'
};
const aliases = {
  ig:'instagram',insta:'instagram',yt:'youtube',shorts:'youtube',youtube_shorts:'youtube',tt:'tiktok',
  naverclip:'naver_clip',clip:'naver_clip',naverblog:'naver_blog',blog:'naver_blog',
  kakao_channel:'kakao',kakaotalk:'kakao',kakao_openchat:'kakao',fb:'facebook',thread:'threads',
  'chatgpt.com':'chatgpt','perplexity.ai':'perplexity','gemini.google.com':'gemini'
};
const domains = {
  'clip.naver.com':'naver_clip','blog.naver.com':'naver_blog','naver.com':'naver',
  'instagram.com':'instagram','youtube.com':'youtube','youtu.be':'youtube','tiktok.com':'tiktok',
  'threads.net':'threads','threads.com':'threads','facebook.com':'facebook','kakao.com':'kakao',
  'chatgpt.com':'chatgpt','chat.openai.com':'chatgpt','perplexity.ai':'perplexity','claude.ai':'claude',
  'gemini.google.com':'gemini','google.com':'google','google.co.kr':'google','bing.com':'bing',
  'daum.net':'daum','bccconsulting.kr':'internal'
};
export const mediums = ['social','organic','organic_social','paid_social','paid','profile','video','shorts','reels','clip','blog','referral','link','cpc','email','qr','ai','search','sns','other',''];
export function label(value,max) {
  return typeof value==='string' && value.length<=max && /^[a-z][a-z0-9_-]*$/.test(value)
    && !/(?:\d[ _-]*){7}|token|password|secret|access_key/.test(value) ? value : '';
}
export const isId = id => typeof id==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
export function validTags(t) {
  return !!t && typeof t.channel==='string' && Object.hasOwn(channels,t.channel)
    && mediums.includes(t.medium) && label(t.campaign,32)===t.campaign && label(t.content,24)===t.content;
}
export function attribution(url, referrer='') {
  const param = k => (url.searchParams.get('utm_'+k)||'').trim().toLowerCase();
  let host='';
  try {host=new URL(referrer).hostname} catch {}
  const domain=Object.keys(domains).find(d=>host===d || host.endsWith('.'+d));
  const src=param('source').replaceAll('-','_'), med=param('medium').replaceAll('-','_');
  let channel = !src ? domains[domain]||(host?'other':'direct') : Object.hasOwn(aliases,src) ? aliases[src] :
    Object.hasOwn(channels,src) ? src : Object.hasOwn(domains,src) ? domains[src] : 'other';
  if(channel==='naver' && ['clip','blog'].includes(med)) channel='naver_'+med;
  return {channel,medium:mediums.includes(med)?med:'other',campaign:label(param('campaign'),32),content:label(param('content'),24)};
}
export function testing(url) {
  for (const params of [url.searchParams,new URLSearchParams(url.hash.slice(1))]) {
    if(['qa','bcc_analytics_debug','debug_mode','gtm_debug'].some(k=>params.has(k))
      || /^(qa|internal_qa|test|debug)$/i.test(params.get('utm_source')||'')) return true;
  }
  try {return ['bcc-inquiry-test','bcc-lecture-request-ga4-debug-v1'].some(k=>sessionStorage.getItem(k)==='1')}
  catch {return false}
}
const key='bcc-geo-entry-v1', expiry=30*60*1000;
export function entry(url,referrer,storage,now=Date.now(),makeId=()=>crypto.randomUUID(),landing=false) {
  const incoming=attribution(url,referrer);
  const tagged = ['source','medium','campaign','content'].some(k=>url.searchParams.get('utm_'+k));
  const external = !['direct','internal'].includes(incoming.channel);
  if(landing===true && !tagged && !external)return;
  let prior;
  try {prior=JSON.parse(storage?.getItem(key))} catch {}
  const keep=validTags(prior) && isId(prior.id) && now>=prior.at && now-prior.at<expiry
    && ((!tagged&&!external) || Object.keys(incoming).every(k=>incoming[k]===prior[k]));
  const tags=keep?{channel:prior.channel,medium:prior.medium,campaign:prior.campaign,content:prior.content}:incoming;
  const visit={id:keep?prior.id:makeId(),...tags};
  try {storage?.setItem(key,JSON.stringify({...visit,at:now,checked:!landing || (keep && prior.checked===true)}))} catch {}
  return visit;
}
export function cleanPath(url,tags) {
  const safe=new URL(url.pathname,url.origin);
  for(const [name,value] of Object.entries({source:tags.channel,medium:tags.medium,campaign:tags.campaign,content:tags.content})){
    if(value && url.searchParams.has('utm_'+name))safe.searchParams.set('utm_'+name,value);
  }
  if(/^#(consult|lab|begin|result|quiz|studio|technical|answers|plan|faq)$/.test(url.hash))safe.hash=url.hash;
  return safe.pathname+safe.search+safe.hash;
}
export function leadSource(tags,reference,intent) {
  return 'page=geo-check&intent='+intent+'&ref='+reference+'&utm_source='+tags.channel
    +(tags.medium?'&utm_medium='+tags.medium:'')+(tags.campaign?'&utm_campaign='+tags.campaign:'');
}

// This returns an actual preceding GEO check only, never a generic homepage landing.
export function recentCheck(storage,now=Date.now()){
  try{
    const row=JSON.parse(storage.getItem(key));
    if(row?.checked && isId(row.id) && validTags(row) && now>=row.at && now-row.at<expiry){
      const {id,channel,medium,campaign,content}=row;
      return {id,channel,medium,campaign,content};
    }
  }catch{}
}
