const classDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});

export async function firstDayAccess(store,userId,begin,now=new Date()){
  const name=userId+'.json';
  const path='first-use/'+name;
  const day=classDate.format(now);
  const listed=await store.list('first-use',{search:name,limit:2});
  if(listed.error)throw listed.error;
  if(!listed.data.some(row=>row.name===name)){
    if(!begin)return false;
    const saved=await store.upload(path,JSON.stringify({day}),{contentType:'application/json',upsert:false});
    if(!saved.error)return true;
    if(String(saved.error.statusCode)!=='409'&&!/already exists/i.test(saved.error.message))throw saved.error;
  }
  const existing=await store.download(path);
  if(existing.error)throw existing.error;
  return (JSON.parse(await existing.data.text())).day===day;
}
