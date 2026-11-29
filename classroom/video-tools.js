import { guides } from './setup/video-lessons.js';

const reels = {
  '하고 싶은 것만 말하기': ['FFmpeg'],
  '얼굴 대신 나올 내 캐릭터 만들기': ['ComfyUI'],
  '고른 스타일로 모션그래픽 만들기': ['Remotion'],
  '소리까지 들어간 세로 영상 뽑기': ['Playwright'],
  '찍어둔 내 영상, 말로 편집하기': ['Silero VAD', 'Whisper', 'FaceFusion']
};
const shorts = {
  '자막을 읽기 좋게 바꾸기': ['Whisper'],
  '가로 사진을 세로 화면에 맞추기': ['Pillow'],
  '장면 전환에 효과음 넣기': ['yt-dlp'],
  '영상 파일 내보내기': ['FFmpeg'],
  '음성의 앞뒤 여백 자르기': ['Silero VAD'],
  '새 문장을 내 목소리로 읽기': ['CosyVoice'],
  '최종 MP4 재생해서 확인하기': ['OpenCV']
};

// Each entry extends the lesson's existing copyable production prompt.
const assignments = {
  '하고 싶은 것만 말하기': 'FFmpeg로 ‘준비 완료’가 보이는 세로 영상 5초를 준비완료.mp4로 저장해 줘. 파일을 다시 열어 첫 화면의 글자와 재생 시간을 확인해 줘.',
  '얼굴 대신 나올 내 캐릭터 만들기': 'ComfyUI에서 선택한 캐릭터를 세로 화면에 맞춰 캐릭터.png로 출력해 줘. 그림 모델이 있으면 위 설명으로 생성하고, 없으면 직접 그린 캐릭터 초안을 ComfyUI에서 불러와 비율을 유지해 배치해 줘. 저장한 그림을 열어 얼굴과 입이 잘 보이는지 확인해 줘.',
  '고른 스타일로 모션그래픽 만들기': 'Remotion에 캐릭터.png와 준비한 목소리를 넣어 줘. 고른 스타일로 제목이 나타나고 캐릭터가 말에 맞춰 움직이는 세로 영상을 모션시안.mp4로 렌더링해 줘. 시작과 중간 장면을 뽑아 움직임을 비교해 줘.',
  '소리까지 들어간 세로 영상 뽑기': '완성한 MP4를 로컬 미리보기에서 Playwright로 열고 재생해 줘. 재생 시간이 실제로 늘어나는지, 끝에 도달하는지 확인하고 재생 중 화면을 릴스확인.png로 저장해 줘. 오디오 트랙 유무도 파일에서 따로 확인해 줘.',
  '찍어둔 내 영상, 말로 편집하기': 'Silero VAD로 내영상.mp4에서 말하는 구간을 찾아 앞뒤에 0.2초씩 남기고 이어 줘. 편집본의 소리를 Whisper로 받아써 자막.srt를 만들고 첫 자막과 마지막 자막 시간을 확인해 줘. 내가 얼굴 교체를 선택하고 사용에 동의한 얼굴 사진을 주면 FaceFusion으로 편집본의 첫 얼굴 장면을 시험해 줘. 비교 이미지를 보여 주고 내가 확인하면 영상에 적용해 줘.',
  '자막을 읽기 좋게 바꾸기': '녹음 파일을 Whisper로 받아써 자막.srt를 만들고 편집기에서 불러올 수 있게 해 줘. 녹음이 없으면 수업 예시 음성을 써 줘. 첫 자막과 마지막 자막이 해당 음성 구간에 뜨는지 미리보기에서 확인해 줘.',
  '가로 사진을 세로 화면에 맞추기': '수업의 가로 사진을 Pillow로 열어 1080×1920 배경 두 장을 만들어 줘. 채우기.png는 가운데를 기준으로 자르고, 맞추기.png는 원본 전체를 여백과 함께 담아 줘. 두 파일을 열어 같은 사진의 양 끝이 어떻게 보이는지 비교해 줘.',
  '장면 전환에 효과음 넣기': '수업 예시 효과음을 프로젝트 폴더에 넣으면 로컬 서버에서 그 파일의 주소를 열어 yt-dlp로 전환음.mp3를 내려받아 줘. 그 파일을 둘째 장면 시작에 연결하고 처음부터 두 번 재생해도 전환마다 한 번만 들리는지 확인해 줘.',
  '영상 파일 내보내기': 'FFmpeg로 편집한 두 장면과 음성을 H.264 영상과 AAC 소리가 들어간 세로 MP4로 저장해 줘. ffprobe로 크기·길이·오디오 트랙을 읽고 파일을 열어 둘째 장면까지 재생해 줘.',
  '음성의 앞뒤 여백 자르기': 'Silero VAD로 녹음에서 처음과 마지막으로 말하는 시간을 찾아 각각 0.2초씩 여유를 둔 추천 시작점과 끝점을 표시해 줘. 추천 구간을 적용해 다듬은음성.wav를 저장하고 원본과 번갈아 들을 수 있게 해 줘. 말이 검출되지 않으면 원본을 유지해 줘.',
  '새 문장을 내 목소리로 읽기': 'CosyVoice에 내가 제공한 내 목소리 예시와 그 녹음의 정확한 대본을 넣고 새 문장을 합성해 장면음성.wav로 저장해 줘. 이 파일을 장면에 연결해 처음부터 끝까지 들려줘. 참조 녹음이나 대본이 없으면 어떤 자료가 필요한지 알려줘.',
  '최종 MP4 재생해서 확인하기': 'OpenCV로 shorts-final.mp4를 다시 열어 첫 장면과 둘째 장면 중간에서 한 장씩 뽑아 최종확인.jpg에 나란히 담아 줘. 두 장면의 배경·자막을 미리보기와 대조하고 마지막 프레임까지 읽히는지 확인해 줘.'
};

export function addAssignment(title, container) {
  const task = assignments[title];
  if (!task) return;
  for (const pre of container.querySelectorAll('pre')) {
    // The first character prompt only asks the learner to choose a reference.
    if (title === '얼굴 대신 나올 내 캐릭터 만들기' && pre.textContent.includes('아직 그리지는 마')) continue;
    pre.append(document.createTextNode('\n\n' + task));
  }
}

export function toolNotes(title, course) {
  const names = (course === 'reels' ? reels : shorts)[title] || [];
  return names.map(name => {
    const systems = ['windows','mac'].map(os => {
      const [body, example] = guides['video-' + os][name];
      const prompt = example.match(/<pre[^>]*>([\s\S]*?)<\/pre>/)[1]
        .replaceAll('video-tools', course === 'reels' ? 'video-test' : 'shorts-editor');
      const help = body.replaceAll('오른쪽 ', '').replaceAll('Claude Code', course === 'reels' ? '코덱스' : 'Claude Code')
        .replaceAll('href="examples/', 'href="' + location.origin + '/classroom/setup/examples/');
      return '<details><summary>'+(os === 'mac' ? 'Mac' : 'Windows')+'</summary>'+help+
        '<div class="tool-text">'+prompt+'</div><button type="button" data-tool-copy>복사</button> <span role="status"></span></details>';
    }).join('');
    return '<details class="video-tool"><summary>'+name+' 설치·확인 안내</summary>'+systems+'</details>';
  }).join('');
}

export const toolControls = `<style>
.video-tool {margin:1rem 0;border-top:1px solid #dce3eb;padding:.6rem 0}
.video-tool summary {cursor:pointer;font-weight:bold;padding:.45rem}
.video-tool details {margin-left:.6rem}
.video-tool .tool-text {white-space:pre-wrap;background:#f1f4f8;padding:.75rem;border-radius:.5rem}
.video-tool button {cursor:pointer;font:inherit;padding:.4rem .8rem;margin-top:.4rem}
</style><script>
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-tool-copy]');
  if(!button)return;
  const prompt=button.previousElementSibling,status=button.nextElementSibling;
  try {await navigator.clipboard.writeText(prompt.textContent);status.textContent='복사했습니다.'}
  catch {const range=document.createRange();range.selectNodeContents(prompt);const selection=getSelection();
    selection.removeAllRanges();selection.addRange(range);status.textContent='선택한 문장을 복사하세요.'}
});
</script>`;
