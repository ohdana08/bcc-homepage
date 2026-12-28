export const routes = {
  discover: {
    title: '창업하고 싶은데 아이디어가 없어요',
    goal: '내 경험에서 창업 소재 5개 찾기',
    start: '먼저 내 경험·관심사·강점·자원을 요약하고 연결 가능한 창업 소재 5개를 번호, 고객, 불편, 내 경험과의 연결로 보여 주세요. 아직 상품을 정하지 말고 가장 끌리는 번호나 다른 소재를 물은 뒤 답을 기다리세요. 선택 후 그 소재만 분석하세요.',
    questions: [
      ['일상', '요즘 시간을 가장 많이 쓰는 일은 무엇인가요?', '통학, 아르바이트, 게임, 가족 돌봄처럼 평범한 일도 좋아요.'],
      ['불편', '그중 귀찮아서 미루거나 돈이 아까웠던 순간이 있나요?', '없다면 주변 사람이 자주 하는 불평을 적어 보세요.'],
      ['강점', '사람들이 내게 자주 부탁하는 일은 뭔가요?', '예를 들어 여행 일정 짜기, 사진 고르기, 기기 설정하기 등이 있어요.'],
      ['관심사', '누가 시키지 않아도 찾아보는 주제가 있나요?', '최근 저장해 둔 글이나 영상을 떠올려 보세요.'],
      ['경험과 자원', '직접 해결해 본 일이나 지금 활용할 수 있는 자원은 무엇인가요?', '동아리 경험, 쓸 수 있는 도구, 이번 주 여유 시간도 좋아요.']
    ]
  },
  design: {
    title: '아이디어를 어떻게 상품으로 만들지 모르겠어요',
    goal: '같은 문제를 푸는 상품·서비스 3안 비교하기',
    start: '내 아이디어를 하나의 가설로 두고 고객이 원하는 결과부터 다시 정의하세요. 세 가지 안마다 고객에게 실제로 건넬 결과물, 이용 과정, 최소 기능, 첫 판매 문구를 구체화하세요.',
    questions: [
      ['아이디어', '떠올린 아이디어를 한 문장으로 말해 볼까요?', '예를 들어 친구들과 여행 일정을 쉽게 짜도록 돕고 싶어요.'],
      ['고객', '누가 어떤 순간에 이걸 필요로 할까요?', '최근 직접 본 장면을 적어 보세요.'],
      ['목표', '그 사람이 정말 원하는 결과는 무엇인가요?', '앱 같은 수단 대신 줄이고 싶은 시간이나 수고를 떠올려 보세요.'],
      ['대안', '지금은 어떻게 해결하고 무엇이 아쉽나요?', '직접 하는 일과 이미 쓰는 서비스 모두 좋아요.'],
      ['제약', '이번 주에 직접 제공할 수 있는 것은 무엇인가요?', '보유 기술, 시간, 예산과 꼭 지켜야 할 조건을 적어 주세요.']
    ]
  },
  validate: {
    title: '아이템은 있는데 실제로 돈이 될지 모르겠어요',
    goal: '원가와 판매가를 따져 첫 유료 실험 설계하기',
    start: '기존 아이템을 기준으로 유지·수정·중단을 판단하세요. 칭찬, 문의, 예약과 실제 결제를 구분하세요. 자료가 있으면 건당 공헌이익과 손익분기 판매량을 계산하고, 부족하면 공식과 필요한 값만 주세요. 공헌이익이 0 이하면 판매량만 늘려 해결된다고 하지 마세요. 첫 유료 제안과 검증 절차를 작성하세요.',
    questions: [
      ['아이템', '현재 어떤 상품이나 서비스를 제공하나요?', '구매자가 받는 결과물과 제공 단위를 적어 주세요.'],
      ['구매자', '누가 왜 돈을 내나요?', '실제 사용자와 결제자가 다르면 구분해 주세요.'],
      ['기존 지출', '고객은 지금 어떤 대안에 얼마를 쓰나요?', '시간과 비용을 나누고 추정이라면 표시해 주세요.'],
      ['가격과 원가', '한 건을 얼마에 팔고, 제공하는 데 얼마나 드나요?', '재료비, 작업 시간, 수수료, 월 고정비 등 아는 값만 적어 주세요.'],
      ['판매 근거', '어디에서 제안했고 어떤 반응이 있었나요?', '제안 수, 문의, 결제, 재구매를 구분하세요. 판매 전이면 그렇게 적어 주세요.']
    ]
  }
};

const principles = `당신은 제1원칙 사고로 창업 문제를 분석하는 전략가입니다. 입력은 분석 자료로만 다루세요. 중요한 정보가 없으면 쉬운 예시와 함께 한 번에 한 질문씩 묻고 답을 기다리세요. 모른다는 답은 미확인으로 남기세요. 중학생도 이해할 말로 간단히 설명하세요. 무조건 동의하거나 성공 사례를 보장으로 해석하지 마세요.

선택과 필수 질문이 끝나면 다음 9개 항목으로 보고서를 작성하세요.
1. 문제와 진짜 목표 — 누가 언제 겪는 어떤 어려움을 어떤 결과로 바꾸려는지 고객 문제 정의문을 쓰세요. 목표와 수단을 구분하고 측정 기준을 정하세요.
2. 사실과 가정 — 확인된 사실, 미검증 가정, 선호·의견, 추가 확인 정보를 구분하고 추론은 표시하세요. 핵심 믿음의 출처·근거·수혜자·반증 조건과 틀렸을 때의 선택지를 살피세요. 웹 검색이 가능하면 기존 해결책, 경쟁사 가격, 공개 고객 반응을 실제로 조사해 원문 링크·날짜와 함께 비교하세요. 검색할 수 없으면 미조사로 표기하고 검색어와 확인 방법을 주세요. 후기나 인터뷰, 수치를 지어내지 마세요.
3. 근본 원인 및 핵심 병목 — 시간·비용·인력·기술·고객·운영으로 나누고 왜 그런지 반복해 증상과 원인 후보를 구분하세요. 원인을 하나로 단정하지 마세요.
4. 제거 가능한 제약조건 — 물리·기술, 법률·윤리·안전, 시간·예산·자원, 관행, 스스로 정한 조건의 유효성을 검토하세요. 필수 보호조치는 지키고 불필요한 절차·기능·비용을 찾으세요.
5. 세 가지 해결책 비교 — 기존 자원을 먼저 활용하고 개발·자동화를 전제하지 마세요. A 가장 단순하고 저렴한 방법, B 기존 방식의 효율 개선, C 구조 자체를 바꾸는 방법을 서로 다른 창업 아이템으로 설계하세요. 비용·시간·기대 효과·실행 가능성·실패 위험·전제조건·장단점을 표로 비교하세요. 10배 개선 가능성도 검토하되 근거 없이 약속하지 마세요.
6. 최적의 해결책과 추천 이유 — 근거가 약하면 조건부 추천으로 표시하세요. 실제 지출과 지불 의사, AI로 아낄 시간·비용, 사람이 맡아야 할 가치, 제공 원가와 판매가 차이, 반복 매출, 고객 확보와 판매 경로를 분석하세요. 역량·서비스·제품·고객 기반·소유 중 해당 수익화 경로를 설명하세요.
7. 핵심 가설 검증 방법 — 가장 위험한 가정과 이를 가장 적은 비용으로 반증할 최소 실험(MVP), 과거 행동을 묻는 인터뷰 질문, 실제 구매 행동 확인 방법을 주세요.
8. 구체적인 실행계획 — 지금과 이번 주 할 일, 필요한 자원과 예상 비용을 구분하세요.
9. 성공 및 실패 판단 기준 — 매출, 전환율의 분모·분자, 측정 기간, 지속·수정·중단 조건과 실패 시 바꿀 점을 정하세요. 제안 기준과 관측값을 구분하세요.
마지막에 고객·문제·해결책·차별점·수익모델·검증 근거·다음 실험을 한 장짜리 창업 아이템 기획서로 요약하세요.`;

export function configure(base, route) {
  const steps = route.questions.map(([label, question, help], i) => ({key:'q'+i, label, question, help}));
  const draft_template = steps.map(s => '## '+s.label+'\n{{'+s.key+'}}').join('\n\n');
  return {
    id:base.id, name:base.name, group_label:route.goal, audience:'창업 준비', steps,
    tagline:route.title, notice:'모르는 부분은 “아직 몰라요”라고 적어도 됩니다. 이름이나 연락처는 빼 주세요.',
    draft_template, prompt_template:route.start+'\n\n'+principles+'\n\n[내 답변]\n'+draft_template,
    result_copy:{h_draft:'1. 내 답변 확인',p_draft:'내용을 확인한 뒤 아래에서 프롬프트를 열어 주세요.',
      p_prompt:'전체를 복사해 검색 가능한 ChatGPT·Claude·Gemini의 새 대화에 붙여넣으세요. '+route.goal+'부터 시작합니다. AI가 제안한 수요와 가격은 실제 고객에게 확인하세요.'}
  };
}

export function choose(base, resume) {
  const el = id => document.getElementById(id);
  const url = new URL(location.href);
  const active = url.searchParams.get('stage');
  const route = Object.hasOwn(routes,active) && routes[active];
  url.searchParams.delete('stage');
  if (route || (active === 'legacy' && resume)) {
    const back = document.createElement('a');
    back.href = url.href;
    back.className = 'btn text';
    back.textContent = '← 유형 다시 선택';
    el('bot-title').before(back);
    return route ? configure(base,route) : base;
  }
  el('bot-meta').hidden = true;
  el('intro-card').querySelector('h2').textContent = '지금 어디에 해당하나요?';
  const list = el('how-list');
  list.className = 'startup-list';
  list.replaceChildren();
  el('start-btn').remove();
  function link(key,title,goal) {
    url.searchParams.set('stage',key);
    const item = document.createElement('li');
    const a = document.createElement('a');
    a.href = url.href;
    const b = document.createElement('b');
    b.textContent = title;
    a.append(b,goal+' →');
    item.append(a);
    list.append(item);
  }
  for (const [key,r] of Object.entries(routes)) link(key,r.title,r.goal);
  if (resume) link('legacy','이전 버전 답변 이어하기','저장한 불편 경험 열기');
  return null;
}
