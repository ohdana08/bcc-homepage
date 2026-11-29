export async function readLesson(key, file = './reels-v5.bin') {
  const raw = Uint8Array.from(key.match(/../g), pair => parseInt(pair,16));
  const aes = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const lesson = await fetch(file);
  if (!lesson.ok) throw new Error();
  const sealed = new Uint8Array(await lesson.arrayBuffer());
  const bytes = await crypto.subtle.decrypt({name:'AES-GCM',iv:sealed.subarray(0,12)},aes,sealed.subarray(12));
  return new TextDecoder().decode(bytes);
}
