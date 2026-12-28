import {channels,label} from '../geo-check/traffic.js';

const purposes={t:'내부 테스트',c:'강의 실습',p:'잠재고객 유입',u:'출처 미확인',legacy:'기존 미분류'};
const purpose=x=>/^[tcpu]:/.test(x.medium)?x.medium[0]:'legacy';
const medium=x=>purpose(x)==='legacy'?x.medium:x.medium.slice(2);

export function totals(data,groupBy='channel'){
  const rows=new Map();
  function find(x){
    const name=channels[x.channel]||'기타 유입';
    const key=groupBy==='purpose'?purposes[purpose(x)]:groupBy==='channel'?name:[name,medium(x)||'–',x.campaign||'–',x.content||'–'].join(' / ');
    if(!rows.has(key))rows.set(key,{key,landings:0,matched:0,visits:0,starts:0,finishes:0,audits:0,converted:0,applications:0,
      linked:0,contracts:0,contract:0,received:0,missing:0});
    return rows.get(key);
  }
  for(const g of data.groups){
    const row=find(g);
    row.landings+=Number(g.landings||0);
    row.matched+=Number(g.matched||0);
    for(const k of ['visits','starts','finishes','audits','converted'])row[k]+=Number(g[k]);
  }
  const seen=new Set();
  for(const a of data.applications){
    const row=find(a);
    row.applications++;
    if(!a.case_id||seen.has(a.case_id))continue;
    seen.add(a.case_id);row.linked++;
    if(a.status==='won'){
      row.contracts++;
      if(data.finance && a.amounts)row.contract+=a.amounts.contract;

    }
    if(data.finance && !a.amounts)row.missing++;
    // A payment may precede confirmation, or a cancellation may still need refunding.
    if(data.finance && a.amounts)row.received+=a.amounts.received;
  }
  const result=[...rows.values()].sort((a,b)=>b.visits-a.visits);
  const total={key:'전체'};
  for(const row of result)for(const k of Object.keys(row))if(k!=='key')total[k]=(total[k]||0)+row[k];
  return {result,total};
}
export function dashboard({$,api,state,esc,koreaDate,stamp,won,statuses,loadList,selectCase,connectFinance}){
  const dialog=$('geo-report'),form=$('geo-dates'),body=$('geo-body'),fields=form.elements;
  const say=t=>{$('geo-notice').textContent=t};
  let generation=0,linking=false;
  fields.since.value=koreaDate(Date.now()-29*86400000);
  fields.until.value=koreaDate();
  const options=()=>state.cases.map(c=>`<option value="${esc(c.id)}">${esc([c.institution_name,c.project_name,koreaDate(c.created_at),statuses[c.status]].filter(Boolean).join(' · '))}</option>`).join('');
  const percent=(n,total)=>total?(100*n/total).toFixed(1)+'%':'–';
  function render(data){
    const selected=fields.purpose.value;
    const match=x=>!selected||purpose(x)===selected;
    data={...data,groups:data.groups.filter(match),applications:data.applications.filter(match)};
    const {result,total}=totals(data,fields.group.value);
    const money=(r,k)=>!r.applications?'0원 (신청 없음)':!r.linked?'운영 건 미연결':!data.finance?'본인 인증 필요':(r.missing && !r[k]?'미확인':won(r[k]))+
      (r.missing?' <small>장부 미연결 '+r.missing+'건</small>':'')+(r.applications>r.linked?' <small>일부 신청 미연결</small>':'');
    const line=r=>`<tr><th scope="row">${esc(r.key)}</th><td>${r.landings||'미측정'}</td><td>${r.visits}<small>연결 ${r.matched} · ${percent(r.matched,r.landings)}</small></td><td>${r.starts}</td>
      <td>${r.finishes}<small>${percent(r.finishes,r.visits)}</small></td><td>${r.audits}</td>
      <td>${r.converted}<small>${percent(r.converted,r.finishes)}</small></td>
      <td>${r.applications}<small>미연결 ${r.applications-r.linked}건</small></td>
      <td>${r.contracts}</td><td>${money(r,'contract')}</td><td>${money(r,'received')}</td></tr>`;
    const table=`<p class="geo-help">표를 좌우로 밀면 상담·계약·입금액을 볼 수 있습니다. ↔</p><div class="geo-scroll" role="region" aria-label="채널 성과 표" tabindex="0"><table>
      <thead><tr><th scope="col">유입 경로</th><th>홈페이지</th><th>진단기</th><th>시작</th><th>진단 완료</th><th>기술 점검</th>
      <th>완료 후 신청</th><th>전체 신청</th><th>계약</th><th>확정 계약액</th><th>실입금액</th></tr></thead>
      <tbody>${result.map(line).join('')}</tbody><tfoot>${line(total)}</tfoot></table></div>`;
    body.innerHTML=`<p>${esc(fields.since.value)} ~ ${esc(fields.until.value)} · 한국 시간 기준 방문과 이후의 누적 성과입니다.</p>
      ${result.length?table:'<p>조회 기간에 기록된 진단실 방문이 없습니다.</p>'}
      <p>홈페이지는 진단기 직접 방문을 포함합니다. 연결률은 같은 방문번호의 진단기 방문 ÷ 홈페이지 방문입니다. 도입 전 홈페이지 수는 미측정입니다. 금액은 연결된 GEO 신청 기준이며 전체 매출과 다릅니다. 방문은 같은 탭에서 30분 이내 같은 유입을 한 번 셉니다. 진단 완료율은 방문 대비, 완료 후 신청률은 진단 완료 방문 대비입니다. 기술 점검은 별도입니다. 전체 신청은 진단 없이 바로 접수한 문의도 포함합니다. 카카오톡 등 외부 채널의 개별 대화는 집계하지 않습니다.</p>
      <p>계약은 연결한 운영 건 중 현재 ‘확정’인 건입니다. 실입금액은 연결된 장부의 입금에서 환급과 취소를 반영합니다. 방문일 이후 입금도 포함하며, 미연결 장부의 금액은 합계에서 빠집니다.</p>
      <h3>상담 신청 ${data.applications.length}건</h3><p>브라우저가 접수 성공을 확인한 신청입니다. <a href="https://bcc-admin-eight.vercel.app/leads" target="_blank" rel="noopener noreferrer">접수 원문 ↗</a>에서 GEO 접수번호를 대조한 뒤 해당 건을 연결하세요. 같은 운영 건은 한 번만 연결할 수 있습니다.</p>
      <div id="geo-items"></div>`;
    for(const a of data.applications){
      const row=document.createElement('div');
      row.className='geo-row';
      row.innerHTML=`<b>${esc(channels[a.channel])} · ${a.intent==='education'?'GEO 교육':'진단·대행'} · ${a.after_check?'진단 후 신청':'완료 전·바로 신청'}</b>
        <p>${stamp(a.reported_at)} · ${esc([purposes[purpose(a)],medium(a),a.campaign,a.content].filter(Boolean).join(' / '))}</p>
        <p>GEO 접수번호 <code>${esc(a.id)}</code></p>
        ${a.case_id?`<p>${esc(a.institution_name)} · ${esc(a.project_name)} · ${esc(statuses[a.status])}
          ${!data.finance?'':!a.amounts?' · 장부 미연결':' · 장부 계약액 '+won(a.amounts.contract)+' · 실입금 '+won(a.amounts.received)}</p>
          <button class="button primary" data-action="open">운영 건 열기</button> <button class="button" data-action="unlink">연결 해제</button>`:
          '<button class="button" data-action="pick">기존 건 연결</button> <button class="button" data-action="new">새 운영 건 등록</button>'}
        <div class="geo-controls"></div><p role="status"></p>`;
      const editor=row.querySelector('.geo-controls'),status=row.querySelector('[role=status]');
      row.onclick=async e=>{
        const action=e.target.dataset.action;
        if(!action||linking)return;
        status.textContent='';
        if(action==='open'){dialog.close();await selectCase(a.case_id);return}
        if(action==='new'){
          editor.innerHTML='<label>기관·업체명<input maxlength="100" autocomplete="off"></label><button class="button primary" data-action="create">등록하고 연결</button>';
          editor.querySelector('input').focus();return;
        }
        if(action==='pick'||action==='more'){
          try{
            if(action==='more')await loadList(true);
            editor.innerHTML=`<label>문의·진행 목록<select><option value="">선택하세요</option>${options()}</select></label>
              ${state.nextPage!=null?'<button class="button" data-action="more">더 불러오기</button>':''}
              <button class="button primary" data-action="link">선택한 건 연결</button>`;
          }catch(err){status.textContent=err.message}
          return;
        }
        const institution=action==='create'?editor.querySelector('input').value.trim():null;
        const case_id=action==='link'?editor.querySelector('select').value:null;
        if((action==='link'&&!case_id)||(action==='create'&&!institution)){status.textContent='연결할 건이나 기관명을 확인해 주세요.';return}
        const question=action==='unlink'?'연결만 해제할까요? 운영 건과 장부는 유지됩니다.':
          '접수번호를 확인하셨나요? '+(institution?institution+' 신규 등록 후 연결':editor.querySelector('select').selectedOptions[0].text+' 연결');
        if(!confirm(question))return;
        linking=true;
        status.textContent='저장 중입니다.';
        try{
          await api('geo_link',{reference:a.id,expected:a.case_id,case_id,institution});
          if(dialog.open){await refresh();await loadList()}
        }catch(err){if(dialog.open)say(err.message);status.textContent=err.message}
        finally{linking=false}
      };
      $('geo-items').append(row);
    }
  }
  async function refresh(){
    const current=++generation;
    body.replaceChildren();say('집계 중입니다.');
    $('geo-finance').hidden=state.financeReady;
    try{
      const result=await api('geo_report',{from:fields.since.value,until:fields.until.value,finance:state.financeReady},state.financeReady);
      if(current!==generation||!dialog.open)return;
      say('');render(result);
    }catch(err){if(current===generation){say(err.message);$('geo-finance').hidden=false}}
  }
  function reset(){generation++;body.replaceChildren();say('')}
  function clear(){reset();dialog.close()}
  form.onsubmit=e=>{e.preventDefault();refresh()};
  form.onchange=()=>{if(form.checkValidity())refresh();else reset()};
  $('geo-close').onclick=clear;
  dialog.addEventListener('close',reset);
  $('geo-finance').onclick=async()=>{
    await connectFinance();
    if(dialog.open&&state.financeReady)refresh();
    else if(!$('finance-login').open)say('운영실의 청구·입금 탭에서 장부 연결을 확인해 주세요.');
  };
  const picker=$('geo-channel');
  for(const code of ['instagram','youtube','tiktok','naver_clip','naver_blog','threads','kakao','facebook'])picker.add(new Option(channels[code],code));
  const output=$('geo-url');
  function update(){
    const campaign=$('geo-campaign').value.trim(),content=$('geo-content').value.trim();
    output.value=campaign&&label(campaign,32)===campaign&&label(content,24)===content?
      'https://bccconsulting.kr/geo-check/?utm_source='+picker.value+'&utm_medium=social&utm_campaign='+campaign+(content?'&utm_content='+content:''):'';
    $('geo-copy').disabled=!output.value;
    $('geo-copy').textContent='링크 복사';
  }
  $('geo-links').oninput=update;update();
  $('geo-copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(output.value);$('geo-copy').textContent='복사 완료'}
    catch{say('아래 링크를 직접 선택해서 복사하세요.')}
  };
  return {open(){dialog.showModal();refresh()},clear,refresh};
}
