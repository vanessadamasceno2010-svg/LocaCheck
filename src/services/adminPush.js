export function supportedPush(){return typeof window!=='undefined'&&window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;}
export function decodeVapid(value){const b=atob(value.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(value.length/4)*4,'='));return Uint8Array.from(b,c=>c.charCodeAt(0));}
export async function pushApi(token,body){
  const res=await fetch('/api/admin/push',{method:body?'POST':'GET',headers:{Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const result=await res.json().catch(()=>({}));if(!res.ok)throw new Error(result.message||'Serviço push indisponível.');return result;
}
export async function disableAdminPush(token){
  if(!supportedPush())return;
  const reg=await navigator.serviceWorker.getRegistration('/');
  const sub=await reg?.pushManager.getSubscription();if(!sub)return;
  try{if(token)await pushApi(token,{action:'disable',endpoint:sub.endpoint});}
  finally{await sub.unsubscribe();}
}
