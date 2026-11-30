import {createHash} from 'node:crypto';
import {requireAdmin} from './project-instruction/handler.js';

const ownerFingerprint='d362d8befe831dc64ffad760041eb095c9ea6ba04af41f1f505acb756c2aa593';
export async function requireOwner(db,req){
  const user=await requireAdmin(db,req);
  if(createHash('sha256').update(user.id).digest('hex')!==ownerFingerprint){
    throw Object.assign(new Error('강사 계정이 필요합니다.'),{status:403});
  }
  return user;
}
