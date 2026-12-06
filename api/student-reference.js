import {lookup} from 'node:dns/promises';
import {readFile} from 'node:fs/promises';
import {BlockList} from 'node:net';
import {Sandbox} from '@vercel/sandbox';

// This credential-free snapshot belongs to the BCC team. Each request forks
// it into a disposable VM with no published ports or shared writable volume.
const snapshotId='snap_6aZPSBrbBozcd34Ko1k02SJMQ6zy';
const privateSubnets=['0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16','172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.88.99.0/24','192.168.0.0/16','198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/4','240.0.0.0/4','::/96','::ffff:0:0/96','64:ff9b::/96','64:ff9b:1::/48','100::/64','2001::/32','2001:db8::/32','2002::/16','fc00::/7','fe80::/10','ff00::/8'];
const blocked={ipv4:new BlockList(),ipv6:new BlockList()};
for(const subnet of privateSubnets){
  const [ip,prefix]=subnet.split('/');
  const family=ip.includes(':')?'ipv6':'ipv4';
  blocked[family].addSubnet(ip,Number(prefix),family);
}
async function publicUrl(value){
  if(typeof value!=='string'||value.length>1800)throw Error();
  const url=new URL(value);
  if(url.protocol!=='https:'||url.port||url.username||url.password||
      !/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname)||
      /(^|\.)(localhost|internal|local|test|invalid|example)$/.test(url.hostname)||
      [...url.searchParams.keys()].some(key=>/token|password|signature|api.?key|credential|session|secret/i.test(key)))throw Error();
  const ips=await lookup(url.hostname,{all:true});
  if(!ips.length||ips.some(({address,family})=>(family===6?blocked.ipv6.check(address,'ipv6'):blocked.ipv4.check(address,'ipv4'))))throw Error();
  return url;
}
let active=0;
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).end()}
  if(req.headers['x-bcc-reference']!=='1'||req.headers['sec-fetch-site']==='cross-site')return res.status(403).json({error:'BCC 제작지시서 화면에서 링크를 입력해 주세요.'});
  let url;
  try{url=await publicUrl(req.query.url)}catch{return res.status(400).json({error:'로그인 정보가 없는 공개 HTTPS 웹 주소를 입력해 주세요.'})}
  if(active>=4){res.setHeader('Retry-After','12');return res.status(429).json({error:'다른 학생의 참고작을 살펴보고 있어요. 잠시 뒤 다시 시도해 주세요.'})}
  active++;
  let sandbox;
  try{
    const worker=await readFile(new URL('../lib/student-reference/observe.cjs',import.meta.url));
    sandbox=await Sandbox.create({
      source:{type:'snapshot',snapshotId},persistent:false,timeout:70_000,
      networkPolicy:{allow:[url.hostname],subnets:{deny:privateSubnets.filter(cidr=>!cidr.includes(':'))}}
    });
    await sandbox.writeFiles([{path:'/vercel/bcc-observe.cjs',content:worker}]);
    const cmd=await sandbox.runCommand({cmd:'node',args:['/vercel/bcc-observe.cjs',url.href],cwd:'/vercel',signal:AbortSignal.timeout(48_000)});
    if(cmd.exitCode===2)return res.status(422).json({error:'이 화면에서 입력이나 버튼에 따른 변화를 확인하기 어려웠어요. 소개·스토어 페이지라면 게임이나 앱을 직접 실행하는 웹 주소로 다시 시도해 주세요.'});
    if(cmd.exitCode!==0)throw Error('worker');
    const result=JSON.parse(await cmd.stdout());
    if(result.url!==url.href || typeof result.observation!=='string' || !result.observations?.length)throw Error('result');
    return res.json(result);
  }catch(e){
    const status=e?.response?.status||e?.status;
    console.warn('student-reference',status||e?.name||'unavailable');
    if(status===429){res.setHeader('Retry-After','15');return res.status(429).json({error:'동시에 살펴볼 수 있는 작품 수를 넘었어요. 잠시 뒤 다시 시도해 주세요.'})}
    return res.status(503).json({error:'이번에는 참고작을 열어 화면 변화를 확인하지 못했어요. 링크가 브라우저에서 바로 실행되는지 확인한 뒤 다시 시도해 주세요.'});
  }finally{
    if(sandbox)await sandbox.stop({signal:AbortSignal.timeout(3500)}).catch(()=>{});
    active--;
  }
}
