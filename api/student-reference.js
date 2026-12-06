import https from 'node:https';
import {lookup} from 'node:dns/promises';

function publicAddress(address) {
  const [a,b,c]=address.split('.').map(Number);
  return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0||b===2||b===88&&c===99)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113);
}
async function readPage(raw, redirects=0) {
  const u=new URL(raw);
  if(u.protocol!=='https:'||u.port||u.username||u.password||!/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(u.hostname)||raw.length>1800)throw Error();
  const {address}=await lookup(u.hostname,{family:4});
  if(!publicAddress(address))throw Error();
  const result=await new Promise((resolve,reject)=>{
    const req=https.get(u,{agent:false, family:4, lookup:(_h,_o,cb)=>cb(null,address,4),signal:AbortSignal.timeout(5000),headers:{Accept:'text/html','User-Agent':'BCC-Classroom/1.0'}},res=>{
      if([301,302,303,307,308].includes(res.statusCode)){const next=res.headers.location;res.destroy();return resolve({next})}
      if(res.statusCode!==200||!/^text\/html/i.test(res.headers['content-type']||'')){res.destroy();return reject(Error())}
      const chunks=[];let size=0;
      res.on('error',reject);res.on('data',buf=>{size+=buf.length;if(size>1200000){res.destroy();reject(Error())}else chunks.push(buf)});
      res.on('end',()=>resolve({html:Buffer.concat(chunks).toString('utf8')}));
    });req.on('error',reject);
  });
  if(result.next&&redirects<2)return readPage(new URL(result.next,u).href,redirects+1);
  if(!result.html)throw Error();return result.html;
}
const plain=s=>s.replace(/<[^>]*>/g,' ').replace(/&amp;/gi,'&').replace(/&nbsp;/gi,' ').replace(/&quot;/gi,'"').replace(/\s+/g,' ').trim().slice(0,140);
function list(html,re){return [...new Set(Array.from(html.matchAll(re),m=>plain(m[1])).filter(Boolean))].slice(0,4)}
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).end();
 try{
  const html=(await readPage(String(req.query.url||''))).replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
  const title=list(html,/<title\b[^>]*>([\s\S]*?)<\/title>/gi)[0],heads=list(html,/<h[12]\b[^>]*>([^]*?)<\/h[12]>/gi),buttons=list(html,/<button\b[^>]*>([^]*?)<\/button>/gi);
  if(!title||/just a moment|access denied|checking your browser/i.test(title))throw Error();
  res.setHeader('Cache-Control','private, no-store');return res.json({title,heads,buttons});
 }catch{return res.status(422).json({error:'공개 화면을 읽지 못했어요. 로그인 없이 열리는 상세 주소 또는 아래 2048 예시를 선택해 주세요.'})}
}
