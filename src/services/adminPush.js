export function supportedPush(){return typeof window!=='undefined'&&window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;}
export function decodeVapid(value){
  if(typeof value!=='string'||! /^[A-Za-z0-9_-]{87}$/.test(value))throw new Error('Chave pública VAPID inválida. Confira PUSH_VAPID_PUBLIC_KEY na Vercel.');
  const b=atob(value.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(value.length/4)*4,'='));
  const key=Uint8Array.from(b,c=>c.charCodeAt(0));
  if(key.length!==65||key[0]!==4)throw new Error('Formato da chave pública VAPID inválido.');
  return key;
}
export async function withTimeout(promise,ms,message){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),ms);})]);}finally{clearTimeout(timer);}}
export async function pushApi(token,body){
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),15000);
  try{
    const res=await fetch('/api/admin/push',{method:body?'POST':'GET',cache:'no-store',signal:controller.signal,headers:{Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
    const result=await res.json().catch(()=>null);
    if(!res.ok||!result)throw new Error((result?.message||'API push indisponível. Confira o deploy e os logs da Vercel.')+` (HTTP ${res.status})`);
    return result;
  }catch(e){if(e.name==='AbortError')throw new Error('A API push não respondeu. Confira a conexão e a Vercel.');throw e;}finally{clearTimeout(timer);}
}
export async function disableAdminPush(token){
  if(!supportedPush())return;
  const reg=await navigator.serviceWorker.getRegistration('/');
  const sub=await reg?.pushManager.getSubscription();if(!sub)return;
  try{if(token)await pushApi(token,{action:'disable',endpoint:sub.endpoint});}
  finally{await sub.unsubscribe();}
}
