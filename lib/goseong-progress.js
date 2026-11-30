const nextWeek=Date.parse('2026-12-07T00:00:00+09:00');

export async function readProgress(store, now=Date.now()){
  const canOpenSixth=now>=nextWeek;
  let sixth=false;
  if(canOpenSixth){
    const {data,error}=await store.list('progress',{search:'step-6',limit:2});
    if(error)throw error;
    sixth=data.some(row=>row.name==='step-6');
  }
  return {step:sixth?6:5,free:true,sixth,canOpenSixth};
}

export async function advance(store, command){
  const state=await readProgress(store);
  if(command!==6 || !state.canOpenSixth || state.sixth)return state;
  const {error}=await store.upload('progress/step-6','1',{contentType:'text/plain',upsert:false});
  if(error && String(error.statusCode)!=='409'&&!/already exists/i.test(error.message))throw error;
  return readProgress(store);
}
