export const questions = [
  {label:'서비스와 비용', title:'무엇을 누구에게, 얼마에 제공하는지 글로 설명했나요?',
    hint:'홈페이지나 SNS에 서비스 대상과 가격, 또는 견적이 달라지는 기준이 적혀 있는지 살펴보세요.',
    action:'대표 서비스 하나를 골라 대상, 제공 내용, 가격이나 견적 기준을 두 문장으로 적으세요.'},
  {label:'지역과 이용 방법', title:'고객이 어디서 어떻게 이용하는지 알 수 있나요?',
    hint:'매장이 있다면 위치와 영업시간을, 방문형·온라인 사업이라면 서비스 지역과 신청 방법을 확인하세요.',
    action:'매장 방문, 출장, 온라인 중 가능한 방식과 지역, 예약 또는 상담 방법을 소개에 넣으세요.'},
  {label:'고객 질문과 답변', title:'고객이 자주 묻는 질문에 구체적인 답이 있나요?',
    hint:'기간, 준비물, 신청 조건처럼 고객이 결정하기 전에 물어보는 내용을 확인하세요.',
    action:'최근에 받은 질문 세 가지를 그대로 제목에 쓰고 각각 첫 문장에 답을 적으세요.'},
  {label:'업체 정보 일치', title:'운영 중인 채널의 업체 정보가 서로 일치하나요?',
    hint:'홈페이지, 블로그, SNS, 강사 프로필에서 이름과 연락 경로, 운영 정보를 비교하세요. 채널이 하나라면 현재 정보가 맞는지 확인하세요.',
    action:'공식 소개 한 문장을 기준으로 현재 사용하는 채널의 이름, 연락처, 영업 정보가 일치하는지 확인하세요.'},
  {label:'후기와 사례', title:'고객이 직접 확인할 수 있는 근거가 있나요?',
    hint:'공개 가능한 후기, 실제 결과물이나 전문가 이력을 사진과 함께 본문으로도 확인할 수 있는지 보세요.',
    action:'공개해도 되는 사례 한 건의 대상, 진행 방식, 결과물과 근거 링크를 적으세요. 개인 정보는 가려 주세요.'}
];
export const labels = ['아직 없어요','일부만 있어요','네, 확인했어요','아직 확인하지 않았어요'];
export const points = [0,10,20,null];
export function assess(answers) {
  if (answers.length !== questions.length || !questions.every((_,i)=>Number.isInteger(answers[i]) && labels[answers[i]])) throw Error('incomplete');
  const rows=questions.map((q,i)=>({...q, value:points[answers[i]], answer:labels[answers[i]]}));
  const confirmed=rows.filter(r=>r.value!==null);
  const total=confirmed.reduce((sum,r)=>sum+r.value,0);
  const scale=confirmed.length*20;
  const plan=rows.filter(r=>r.value!==20).sort((a,b)=>(a.value??15)-(b.value??15))
    .map(r=>({label:r.label, text:r.value===null ? r.hint : r.action}));
  if (!plan.length) plan.push({label:'실제 답변 확인',text:'업체 이름 없이 고객 질문을 해 보고, 업체 언급과 인용된 페이지 주소를 따로 기록하세요.'});
  return {rows,total,scale,plan,summary:scale ? total+'점 / 확인한 '+scale+'점 만점' : '확인 전'};
}

export function validReport(r){
  return r && typeof r.inputUrl==='string' && typeof r.checkedAt==='string' &&
    Number.isFinite(r.score) && r.score>=0 && r.score<=100 && r.counts &&
    ['FAIL','WARN'].every(k=>Number.isInteger(r.counts[k]) && r.counts[k]>=0) &&
    Array.isArray(r.items) && r.items.length<=300 &&
    r.items.every(i=>i && ['level','label','detail'].every(k=>typeof i[k]==='string'));
}

export function readFileData(x){
  const reports=x?.reports??[x], observations=x?.observations??[];
  if(!Array.isArray(reports)||reports.length>60||!reports.every(validReport)||
     !Array.isArray(observations)||observations.length>400||
     !observations.every(o=>o && ['question','time','model','mention'].every(k=>typeof o[k]==='string') &&
       ['있음','없음','미측정'].includes(o.mention) && ['citation','recommendation','note'].every(k=>o[k]==null||typeof o[k]==='string')) ||
     !(reports.length+observations.length)) throw Error('file');
  return {reports,observations};
}
