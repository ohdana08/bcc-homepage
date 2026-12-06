// Executed inside a fresh Vercel Sandbox. The hosting function has no browser.
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const {join} = require('node:path');
const run = promisify(execFile);
const endpoint = 'http://127.0.0.1:19438';
const clean = value => String(value || '').replace(/\s+/g,' ').trim().slice(0,140);
const unique = values => [...new Set(values)];
const expectedFailure = () => new Error('no-evidence');

async function snapshot(page, targetId, origin) {
  const {stdout} = await run(join(process.cwd(),'node_modules','.bin','rea'), [
    'inspect-web-page', endpoint, targetId, '--allowed-origins', origin,
    '--include-accessibility-text','--format','json'
  ], {maxBuffer:16_000_000, timeout:12_000});
  const evidence = JSON.parse(stdout).normalized_result;
  if(!evidence.target.url.startsWith(origin+'/') || await page.evaluate(()=>!/^https:/.test(document.documentURI))) throw expectedFailure();
  const nodes = evidence.accessibility.nodes.filter(n => !n.ignored);
  const texts = nodes.filter(n => n.role === 'StaticText').map(n => clean(n.name)).filter(Boolean);
  const checks = nodes.filter(n => n.role === 'checkbox').map(n => ({
    id:n.node_id, checked:n.states.find(s=>s.name==='checked')?.value
  }));
  const states=new Map();
  for(const n of nodes){
    for(const state of n.states || []){
      if(['selected','expanded','pressed'].includes(state.name)) states.set(n.node_id+'-'+state.name,{name:clean(n.name),kind:state.name,value:String(state.value)});
    }
  }
  return {texts, checks, states, title:clean(await page.title())};
}

function newWords(before,after) {
  const remaining = [...before];
  const added=[];
  for (const text of after) {
    const index = remaining.indexOf(text);
    if(index < 0) added.push(text);
    else remaining.splice(index,1);
  }
  return unique(added);
}

function explain(before, after, unstable, sample) {
  const added = newWords(before.texts,after.texts).filter(t => !unstable.has(t));
  const gone = newWords(after.texts,before.texts).filter(t => !unstable.has(t));
  const changes=[];
  if(sample && added.includes(sample)) changes.push('입력한 값 ‘'+sample+'’가 화면에 나타났어요.');
  const checked = after.checks.find(n => String(n.checked)==='true' && before.checks.some(old => old.id===n.id && String(old.checked)!=='true'));
  if(checked) changes.push('체크 표시가 켜졌어요.');
  for(const [key,state] of after.states){
    if(!state.name || before.states.get(key)?.value===state.value || state.value!=='true') continue;
    const stateText={expanded:'의 내용이 펼쳐졌어요.',selected:' 항목이 선택됐어요.',pressed:' 버튼이 켜졌어요.'};
    changes.push('‘'+state.name+'’'+stateText[state.kind]);
    if(changes.length>=2)break;
  }
  if(added.some(t=>/^Clear completed$/i.test(t))) changes.push('완료한 항목을 지우는 버튼이 나타났어요.');
  const feedback=[
    [/^Wrong!$/i,'정답과 다르다고 알려줬어요.'],
    [/^Congratulations! You got it right!$/i,'정답이라는 메시지가 나타났어요.'],
    [/last guess was too low/i,'입력한 숫자보다 큰 수를 시도하라는 힌트가 나왔어요.'],
    [/last guess was too high/i,'입력한 숫자보다 작은 수를 시도하라는 힌트가 나왔어요.'],
    [/^previous guesses:/i,'지금까지 입력한 숫자가 기록됐어요.']
  ];
  for(const [match,description] of feedback) if(added.some(t=>match.test(t))) changes.push(description);
  const prevNumbers=gone.filter(t=>/^\d+$/.test(t)), nextNumbers=added.filter(t=>/^\d+$/.test(t));
  if(prevNumbers.length===1 && nextNumbers.length===1) changes.push('화면에 표시된 숫자가 '+prevNumbers[0]+'에서 '+nextNumbers[0]+'로 바뀌었어요.');
  if(!changes.length && added.length) changes.push('화면에 '+added.slice(0,3).map(t=>'‘'+t+'’').join(', ')+' 표시가 새로 나타났어요.');
  if(!changes.length && gone.length) changes.push(gone.slice(0,2).map(t=>'‘'+t+'’').join(', ')+' 표시가 사라졌어요.');
  return {change:changes.join(' '), evidence:added.slice(0,4)};
}

async function observe(raw) {
  const url = new URL(raw);
  const {chromium} = require('playwright-core');
  const {default:binary} = await import('@sparticuz/chromium');
  const browser = await chromium.launch({executablePath:await binary.executablePath(),args:[
    ...binary.args.filter(a=>!['--single-process','--disable-web-security','--allow-running-insecure-content'].includes(a)), '--remote-debugging-port=19438',
    '--remote-debugging-address=127.0.0.1','--disable-background-networking'
  ]});
  try {
    const context = await browser.newContext({serviceWorkers:'block',acceptDownloads:false,viewport:{width:1024,height:768}});
    const page = await context.newPage();
    page.setDefaultTimeout(1800);
    await context.routeWebSocket('**/*',socket=>socket.close());
    let requests=0, probing=false;
    await context.route('**/*',route=>{
      const req=route.request();
      if(probing || ++requests>90 || req.method()!=='GET' || new URL(req.url()).origin!==url.origin || req.frame()!==page.mainFrame()) return route.abort();
      return route.continue();
    });
    const loaded=await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:13_000});
    if(!loaded || !loaded.ok() || new URL(page.url()).origin!==url.origin)throw expectedFailure();
    await page.waitForLoadState('networkidle',{timeout:2600}).catch(()=>{});
    // Test input only in the disposable local copy. Do not permit a submit,
    // tracking pixel or an app callback to send any student-like data.
    probing=true;
    await context.setOffline(true);
    const cdp=await context.newCDPSession(page);
    const {targetInfo}=await cdp.send('Target.getTargetInfo');
    await cdp.detach();
    const read=()=>snapshot(page,targetInfo.targetId,url.origin);
    let before=await read();
    const paused=await read();
    const unstable=new Set([...newWords(before.texts,paused.texts),...newWords(paused.texts,before.texts)]);
    before=paused;
    const observations=[];
    async function tryAction(action,perform,sample) {
      try{await perform()}catch{return}
      const after=await read();
      const result=explain(before,after,unstable,sample);
      if(result.change) observations.push({action,...result});
      before=after;
    }
    const text = page.locator('input:visible:not([type]),input[type=text]:visible,input[type=number]:visible,input[inputmode=numeric]:visible,textarea:visible').first();
    if(await text.count()){
      const numeric = await text.evaluate(el=>el.type==='number'||el.inputMode==='numeric'||/guess|number|숫자/i.test([el.name,el.id,el.placeholder,...[...(el.labels||[])].map(l=>l.textContent)].join(' ')));
      const sample=numeric?'50':'수업 준비';
      const submit=page.locator('input[type=submit]:visible,button[type=submit]:visible').first();
      await tryAction((numeric?'숫자 50을':'‘수업 준비’를')+' 입력하고 '+(await submit.count()?'제출 버튼을 눌렀어요.':'Enter를 눌렀어요.'),async()=>{
        await text.fill(sample);
        if(await submit.count()) await submit.click();else await text.press('Enter');
      },sample);
      const check=page.getByRole('checkbox').last();
      if(await check.isVisible()) await tryAction('항목 옆의 체크박스를 눌렀어요.',()=>check.check());
    }
    if(observations.length<1){
      // Once offline, try regular in-page controls across languages. Avoid
      // navigation, account, purchase and destructive actions even in a disposable copy.
      const unsafe=/delete|remove all|purchase|checkout|payment|subscribe|log.?in|sign.?up|share|send|upload|download|reset|clear all|삭제|구매|결제|로그인|가입|전송|공유|초기화/i;
      const choices=page.locator('[role=tab]:visible,summary:visible,[role=gridcell]:visible,button:visible,[role=button]:visible');
      const candidates=[];
      for(let i=0;i<Math.min(await choices.count(),24);i++){
        const choice=choices.nth(i);
        const info=await choice.evaluate(el=>({
          label:el.getAttribute('aria-label')||el.textContent||el.title||'',
          role:el.getAttribute('role')||el.tagName.toLowerCase(),
          blocked:!!el.closest('form,a[href]')||el.disabled||el.getAttribute('aria-disabled')==='true'||el.getAttribute('aria-selected')==='true'
        }));
        const label=clean(info.label);
        if(info.blocked || unsafe.test(label) || label.length>70 || (!label&&info.role!=='gridcell'))continue;
        const priority=/tab|summary|gridcell/.test(info.role)||/play|start|roll|flip|시작|다음/i.test(label)?0:1;
        candidates.push({choice,label:label||'빈 칸',priority});
      }
      for(const candidate of candidates.sort((a,b)=>a.priority-b.priority).slice(0,3)){
        if(observations.length>=2)break;
        await tryAction('화면에서 ‘'+candidate.label+'’을 눌렀어요.',()=>candidate.choice.click());
      }
      for(const [key,name] of [['ArrowRight','오른쪽'],['ArrowDown','아래'],['ArrowLeft','왼쪽']]){
        if(observations.length>=2)break;
        await tryAction(name+' 방향키를 눌렀어요.',()=>page.keyboard.press(key));
      }
    }
    if(!observations.length) throw expectedFailure();
    return {title:before.title,url:url.href,observations,
      observation:[before.title,url.href,...observations.map(o=>o.action+'\n'+o.change)].join('\n\n')};
  } finally {await browser.close()}
}
observe(process.argv[2]).then(result=>process.stdout.write(JSON.stringify(result))).catch(e=>{
  process.stderr.write(e.message==='no-evidence'?'no-evidence':'runtime-failure: '+String(e.message).replace(/https?:\/\/\S+/g,'[url]').slice(0,250));
  process.exitCode=e.message==='no-evidence'?2:1;
});
