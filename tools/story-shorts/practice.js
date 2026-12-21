const stories = {
  flowers: ['“꽃다발은 꼭 전날 예약해야 해요?” 문을 열자마자 손님이 물었어요.', '오늘 있는 꽃으로는 바로 만들 수 있다고 하니, 손님이 노란 꽃 한 송이를 골랐어요.', '“엄마가 노란색을 좋아하세요.” 그날 가장 작은 꽃다발에 가장 선명한 이유가 담겼어요.'],
  classroom: ['발표까지 딱 1분. 갑자기 화면이 꺼졌어요.', '맨 앞 친구가 물었어요. “그래서 네가 제일 보여 주고 싶은 게 뭐야?” 저는 종이에 첫 그림을 그렸어요.', '화면이 다시 켜졌을 때는 이미 다들 제 종이를 보고 있었어요.'],
  own: ['', '', '']
};
const fields = ['start','middle','end'].map(id => document.getElementById(id));
const story = document.querySelector('#story');
const statusLine = document.querySelector('#status');
const manual = document.querySelector('#manual');
let current = story.value;
function showStory() {
  fields.forEach((field, index) => { field.value = stories[current][index]; });
  statusLine.textContent = '';
  manual.hidden = true;
}
story.onchange = () => {
  stories[current] = fields.map(field => field.value);
  current = story.value;
  showStory();
};
document.querySelector('#copy').onclick = async () => {
  const missing = fields.find(field => !field.value.trim());
  if (missing) {
    statusLine.textContent = '세 장면의 대본을 모두 입력해 주세요.';
    missing.focus();
    return;
  }
  const script = '그림체: ' + document.querySelector('#look').value + '\n\n' +
    fields.map((field,index) => '장면 ' + (index+1) + '\n' + field.value.trim()).join('\n\n');
  try {
    await navigator.clipboard.writeText(script);
    statusLine.textContent = '복사했어요. 셀렉츠의 사연 입력란에 붙여 넣으세요.';
  } catch {
    manual.hidden = false;
    manual.value = script;
    manual.select();
    statusLine.textContent = '아래 선택된 대본을 직접 복사하세요.';
  }
};
showStory();
