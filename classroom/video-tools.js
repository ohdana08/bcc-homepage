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
