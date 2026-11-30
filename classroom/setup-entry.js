document.querySelector('form').onsubmit=async event=>{
 event.preventDefault();
 const status=document.querySelector('[role=status]');
 try{
  const response=await fetch('/api/setup-entry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:document.querySelector('input').value})});
  if(!response.ok){status.textContent='수업 코드를 확인해 주세요.';return}
  location.replace('/classroom/setup/'+location.hash);
 }catch{status.textContent='연결을 확인하고 다시 시도해 주세요.'}
};
