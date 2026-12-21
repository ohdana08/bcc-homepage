const stories = {
  flowers: ['꽃집 문이 열렸다. “오늘도 꽃다발을 살 수 있나요?”', '꽃집 주인은 방금 들어온 노란 거베라를 한 송이 건넸다.', '엄마는 꽃을 보자마자 웃었다. “내가 이 색 좋아하는 걸 기억했구나.”'],
  classroom: ['발표를 시작하려는 순간, 화면이 까맣게 꺼졌다.', '나는 종이 한 장을 꺼내 보여 주고 싶었던 그림을 그렸다.', '화면이 돌아왔을 때도 친구들은 내 작은 그림을 보고 있었다.'],
  own: ['', '', '']
};
const $ = selector => document.querySelector(selector);
const story = $('#story'), canvas = $('#frame'), ctx = canvas.getContext('2d');
const status = $('#status'), video = $('video'), link = $('#download'), make = $('#make');
const fields = ['시작','전환','마무리'].map((name,i)=>{
  const label = document.createElement('label'), field = document.createElement('textarea');
  field.id = 'scene'+i; field.rows = 2; field.maxLength = 140;
  label.htmlFor = field.id; label.textContent = (i+1)+'. '+name;
  $('#scenes').append(label,field);
  field.oninput = () => { stories[story.value][i] = field.value; resetPreview(i); };
  field.onfocus = () => resetPreview(i);
  return field;
});
const art = new Image(); art.src = 'storyboard.jpg';
const backgrounds = ['#254b46','#995439','#364c70'];
let active = 0, working = false, enginePromise, resultUrl;
function lines(text,width){
  const result=[]; let line='';
  for(const c of text){if(ctx.measureText(line+c).width>width || c==='\n'){result.push(line);line='';}if(c!=='\n')line+=c;}
  if(line)result.push(line);return result;
}
function draw(i,progress){
  const w=canvas.width,h=canvas.height;
  ctx.fillStyle=backgrounds[i];ctx.fillRect(0,0,w,h);
  if(story.value!=='own' && art.naturalWidth){
    const sw=art.naturalWidth/3,sh=art.naturalHeight/2;
    const size=Math.min(sw,sh)*(1-.05*progress);
    ctx.save();ctx.filter=$('#palette').value==='mono'?'grayscale(1)':'none';
    ctx.drawImage(art,i*sw+(sw-size)/2,(story.value==='flowers'?0:sh)+(sh-size)/2,size,size,0,155,w,w);ctx.restore();
  }else{
    ctx.save();ctx.translate(360,490);ctx.rotate(progress*.24+i*.6);
    for(let k=0;k<12;k++){ctx.rotate(Math.PI/6);ctx.fillStyle=$('#palette').value==='mono'?'#dedbd5':['#ffc86b','#fbad95','#97dfc0'][i];ctx.beginPath();ctx.ellipse(96,0,113,32,0,0,2*Math.PI);ctx.fill();}
    ctx.restore();
  }
  ctx.fillStyle='#fff';ctx.textAlign='left';ctx.font='600 28px sans-serif';ctx.fillText('장면 '+(i+1)+' / 3',48,95);
  ctx.font='bold 44px sans-serif';
  const rows=lines(fields[i].value.trim()||'이 장면의 이야기를 입력하세요.',620);
  const pages=Math.max(1,Math.ceil(rows.length/4)), page=Math.min(pages-1,Math.floor(progress*pages));
  rows.slice(page*4,page*4+4).forEach((line,n)=>ctx.fillText(line,48,965+n*61));
}
function resetPreview(i=0){
  if(working)return;
  active=i;video.pause();video.hidden=true;canvas.hidden=false;link.hidden=true;
  status.textContent='';draw(active,0);
}
story.onchange=()=>{fields.forEach((f,i)=>f.value=stories[story.value][i]);resetPreview();};
$('#palette').onchange=()=>resetPreview(active);
art.onload=()=>{if(!working)draw(active,0);};
story.onchange();
async function engine(){
  if(!enginePromise)enginePromise=import('./voice/espeak-ng.js').then(m=>m.default()).then(m=>{
    const synth=new m.eSpeakNGWorker(); synth.set_voice('ko','ko');return synth;
  }).catch(e=>{enginePromise=null;throw e;});
  return enginePromise;
}
function speak(synth,text,audio){
  const chunks=[];synth.synthesize(text,data=>{if(data.length)chunks.push(data);return false;});
  const length=chunks.reduce((n,c)=>n+c.length,0);
  if(!length)throw Error('음성을 만들 수 없습니다.');
  const buffer=audio.createBuffer(1,length,synth.get_samplerate()),track=buffer.getChannelData(0);
  let offset=0;for(const chunk of chunks){for(const value of chunk)track[offset++]=value/32768;}
  return buffer;
}
make.onclick=async()=>{
  const empty=fields.find(f=>!f.value.trim());if(empty){empty.focus();status.textContent='세 장면의 대본을 입력하세요.';return;}
  if(!window.MediaRecorder || !canvas.captureStream){status.textContent='Chrome 또는 Edge 최신 버전에서 영상 저장을 이용해 주세요.';return;}
  resetPreview();working=true;
  const controls=[make,story,$('#palette'),...fields];controls.forEach(el=>el.disabled=true);
  let audio,stream,recorder,anim;
  try{
    audio=new AudioContext();await audio.resume();status.textContent='한국어 목소리와 장면을 준비하고 있어요.';
    if(story.value!=='own')await art.decode();
    const synth=await engine(), buffers=fields.map(f=>speak(synth,f.value.trim(),audio));
    const dest=audio.createMediaStreamDestination();
    stream=canvas.captureStream(24);stream.addTrack(dest.stream.getAudioTracks()[0]);
    const mime=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm;codecs=vp8,opus','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
    if(!mime)throw Error('브라우저가 영상 저장 형식을 지원하지 않습니다.');
    recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:2400000});
    const chunks=[];const finished=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=e=>reject(e.error);recorder.onstop=resolve;});
    draw(0,0);recorder.start();let start=audio.currentTime+.2;
    const spans=buffers.map(buffer=>{const src=audio.createBufferSource();src.buffer=buffer;src.connect(dest);src.start(start);
      const span={start,end:start+buffer.duration+.18};start=span.end;return span;});
    function tick(){const now=audio.currentTime;const i=spans.findIndex(s=>now<s.end);
      if(i<0){recorder.stop();return;}
      draw(i,Math.max(0,(now-spans[i].start)/(spans[i].end-spans[i].start)));
      status.textContent='영상 합성 중 · '+(i+1)+' / 3장면';anim=requestAnimationFrame(tick);}
    tick();await finished;
    const blob=new Blob(chunks,{type:recorder.mimeType});if(!blob.size)throw Error('저장된 영상이 비어 있습니다.');
    if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl=URL.createObjectURL(blob);
    video.src=resultUrl;video.hidden=false;canvas.hidden=true;link.href=resultUrl;
    link.download='BCC-'+story.options[story.selectedIndex].text+'.'+(mime.includes('mp4')?'mp4':'webm');link.hidden=false;
    status.textContent='완성했어요. 아래 플레이어에서 소리를 확인하고 영상을 저장하세요.';
  }catch(e){status.textContent='영상을 만들지 못했습니다. '+e.message;}
  finally{cancelAnimationFrame(anim);if(recorder?.state==='recording')recorder.stop();stream?.getTracks().forEach(t=>t.stop());if(audio)await audio.close();working=false;controls.forEach(el=>el.disabled=false);}
};
