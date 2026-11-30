export async function readProgress(store){
  const {data,error}=await store.list('progress',{search:'step-',limit:20});
  if(error)throw error;
  let step=5;
  while(step<10 && data.some(row=>row.name==='step-'+(step+1)))step++;
  const sixth=step>=6;
  return {step,free:true,sixth,canOpenSixth:true};
}

export async function advance(store, command){
  const state=await readProgress(store);
  if(command!==state.step+1 || command>10)return state;
  const {error}=await store.upload('progress/step-'+command,'1',{contentType:'text/plain',upsert:false});
  if(error && String(error.statusCode)!=='409'&&!/already exists/i.test(error.message))throw error;
  return readProgress(store);
}
