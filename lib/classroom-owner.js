import {requireAdmin} from './project-instruction/handler.js';

export async function requireOwner(db,req){
  const user=await requireAdmin(db,req);
  const owner=process.env.BCC_CLASSROOM_OWNER_ID;
  if(owner && user.id===owner)return user;
  if(!owner){
    const {data,error}=await db.from('profiles').select('id').eq('is_admin',true).limit(2);
    if(!error && data?.length===1 && data[0].id===user.id)return user;
  }
  throw Object.assign(new Error('강사 계정이 필요합니다.'),{status:403});
}
