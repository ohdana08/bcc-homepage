const names={chatgpt:'ChatGPT',gemini:'Gemini',perplexity:'Perplexity',claude:'Claude',copilot:'Copilot',grok:'Grok',deepseek:'DeepSeek'};
const signals={both:'이전 사이트와 링크',utm:'링크 표시',referrer:'이전 사이트',agent:'BCC 에이전트 링크'};
const kinds={tool:'도구 신청',lecture:'강의 의뢰',lead:'상담'};
export function groupAI(data){
  const groups=new Map();
  const get=name=>{
    if(!groups.has(name))groups.set(name,{name,visits:0,leads:0,tools:0,contracts:0,linked:0,missing:0,amount:0,received:0});
    return groups.get(name);
  };
  for(const v of data.visits)if(Object.hasOwn(names,v.provider))get(names[v.provider]).visits+=Number(v.visits);
  const seen=new Set();
  for(const a of data.applications){
    const auto=Object.hasOwn(names,a.provider)&&Object.hasOwn(signals,a.evidence)?names[a.provider]:null;
    const self=Object.values(names).includes(a.reported)?a.reported:null;
    if(!auto&&!self&&!a.reported?.startsWith('생성형 AI'))continue;
    const conflict=auto&&self&&auto!==self;
    const label=conflict?'AI 불일치 · 귀속 보류':auto||((self||'AI 미상')+' · 직접 응답');
    const g=get(label);
    if(a.kind==='tool')g.tools++;else g.leads++;
    if(conflict||a.duplicate||!a.case_id||seen.has(a.case_id))continue;
    seen.add(a.case_id);g.linked++;
    if(a.status==='won')g.contracts++;
    if(!data.finance)continue;
    if(!a.amounts){g.missing++;continue}
    if(a.status==='won')g.amount+=a.amounts.contract;
    g.received+=a.amounts.received;
  }
  return [...groups.values()];
}
export function dashboard({$,api,state,esc,koreaDate,stamp,won,statuses,selectCase,connectFinance}){
  const modal=$('ai-report'),body=$('ai-body'),form=$('ai-period'),fields=form.elements;
  fields.since.value=koreaDate(Date.now()-29*86400000);fields.until.value=koreaDate();
  let generation=0;
  function reset(){generation++;body.replaceChildren()}
  function clear(){reset();modal.close()}
  function render(data){
    const rows=groupAI(data);
    body.innerHTML=`<div class="geo-scroll"><table><thead><tr><th>AI 서비스</th><th>방문</th><th>문의</th><th>도구 신청</th><th>운영 연결</th><th>계약</th><th>확정 계약액</th><th>실입금</th></tr></thead>
    <tbody>${rows.map(r=>`<tr><th>${esc(r.name)}</th><td>${r.visits}</td><td>${r.leads}</td><td>${r.tools}</td><td>${r.linked}</td><td>${r.contracts}</td>
    <td>${data.finance&&r.linked>r.missing?won(r.amount):'—'}</td><td>${data.finance&&r.linked>r.missing?won(r.received):'—'}${r.missing?`<small>장부 미연결 ${r.missing}건</small>`:''}</td></tr>`).join('')}</tbody></table></div>
    ${rows.length?'':'<p>기간 내 AI 경로가 표시된 기록이 없습니다.</p>'}
    <p>방문은 방문일, 접수는 접수일 기준입니다. 같은 탭에서 30분 이내 연결하며, 링크는 공유될 수 있습니다. 직접 응답과 자동 감지 AI가 다르거나 중복인 건은 계약·수납 합계에서 제외합니다.</p>
    <p>입금은 연결한 장부의 현재 누적 수령액입니다. 환급·취소가 반영됩니다. — 는 금액을 확인할 수 없는 항목입니다.</p>
    <h3>접수 근거 · ${data.applications.length}건</h3>
    <p>접수번호와 시각을 원문에서 대조한 뒤 연결하세요. GEO 접수는 GEO 채널별 성과에서 연결합니다.</p>`;
    for(const a of data.applications){
      const row=document.createElement('div');row.className='geo-row';
      row.innerHTML=`<b>${esc(kinds[a.kind])} · ${esc(stamp(a.at))}</b>
      <p>감지 ${esc(names[a.provider]||'미상')} · ${esc(signals[a.evidence]||'근거 없음')} · 방문번호 ${a.observed?'일치':'미확인'}<br>직접 응답 ${esc(a.reported||'없음')}</p>
      <code>${esc(a.ref)}</code>${a.geo?'<p>GEO '+esc(a.geo)+'</p>':''}
      <p>${a.duplicate?'중복 연결 확인 필요':esc(statuses[a.status]||'미연결')}${data.finance&&a.amounts?' · 실입금 '+won(a.amounts.received):''}</p>`;
      body.append(row);
      function button(label,fn){
        const b=document.createElement('button');b.type='button';b.className='button';b.textContent=label;
        b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){alert(e.message)}finally{b.disabled=false}};row.append(b);
      }
      if(a.case_id)button('운영 건 열기',async()=>{clear();await selectCase(a.case_id)});
      async function link(id){
        if(!confirm('원문과 운영 건을 확인하셨나요? 연결 정보만 변경합니다.'))return;
        await api('ai_link',{ref:a.ref,kind:a.kind,expected:a.manual||null,case_id:id});
        if(modal.open)await refresh();
      }
      if(a.manual)button('연결 해제',()=>link(null));
      if(!a.case_id&&!a.geo)button('기존 건 연결',async()=>{
        const select=document.createElement('select');select.add(new Option('운영 건 선택',''));
        let page=0;
        do{
          const res=await api('list',{page});
          for(const c of res.cases)select.add(new Option(c.institution_name+' · '+c.project_name+' · '+koreaDate(c.created_at),c.id));
          page=res.next_page;
        }while(page!=null && row.isConnected);
        row.append(select);button('선택한 건 연결',()=>select.value&&link(select.value));
      });
    }
    if(data.finance){
      const panel=document.createElement('details');
      panel.innerHTML='<summary>상품별 결제 보고서 열기</summary><p>상품 서버에서 내보낸 집계 JSON을 이 기기에서만 표시합니다. 딱지원핏은 최근 100개 결제 알림과 24시간 내 경로 표시를 대조하며 금액을 합산하지 않습니다. 위 장부 합계와 별도입니다.</p><input type="file" accept=".json"><div></div>';
      body.append(panel);
      panel.querySelector('input').onchange=async e=>{
        const out=panel.querySelector('div');
        try{
          const file=e.target.files[0];if(file.size>1000000)throw Error();
          const items=JSON.parse(await file.text());
          out.textContent=items.map(x=>{
            if(!Object.hasOwn(names,x.provider)||!Object.hasOwn(signals,x.evidence))throw Error();
            if(x.product==='ddakfit'&&x.amountVerified===false&&Number.isSafeInteger(x.matched)&&x.matched>=0)
              return ['딱지원핏',names[x.provider],signals[x.evidence],'주문 대조 '+x.matched+'건','결제 금액 미확인'].join(' · ');
            if(x.product!=='gyeol'||![x.orders,x.paid,x.gross,x.refund,x.net].every(Number.isSafeInteger)||x.net!==x.gross-x.refund)throw Error();
            return [x.product,names[x.provider],signals[x.evidence],'주문 '+x.orders,'결제 '+x.paid,'승인 '+won(x.gross),'환불 '+won(x.refund),'순수납 '+won(x.net)].join(' · ');
          }).join('\n')||'대조된 주문 기록 없음 · 미수집 가능';out.style.whiteSpace='pre-line';
        }catch{out.textContent='보고서 형식과 금액을 확인해 주세요.'}
      };
    }
  }
  async function refresh(){
    reset();const n=generation;
    $('ai-finance').hidden=state.financeReady;
    body.textContent='조회 중…';
    try{
      const data=await api('ai_report',{from:fields.since.value,until:fields.until.value,finance:state.financeReady},state.financeReady);
      if(n===generation&&modal.open)render(data);
    }catch(e){if(n===generation)body.textContent=e.message}
  }
  $('ai-close').onclick=clear;modal.addEventListener('close',reset);
  form.onsubmit=e=>{e.preventDefault();refresh()};form.onchange=reset;
  $('ai-finance').onclick=async()=>{await connectFinance();if(state.financeReady&&modal.open)refresh()};
  return {open(){modal.showModal();refresh()},clear};
}
