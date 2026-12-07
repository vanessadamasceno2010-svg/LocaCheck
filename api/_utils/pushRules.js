import { timingSafeEqual } from 'node:crypto';
export const titles = Object.freeze({signup:'🚹 Novo usuário cadastrado',internal:'🔎 Consulta Realizada',external:'🔎 Consulta Realizada',purchase:'✅ Compra realizada',record:'❌ Ocorrência Registrada',test:'Notificação de teste'});
export const bodies = Object.freeze({signup:'Uma nova conta foi cadastrada.',internal:'Uma consulta simples foi concluída.',external:'Uma consulta externa foi concluída.',purchase:'Um pagamento de créditos foi confirmado.',record:'Uma nova ocorrência foi enviada para análise.',test:'O dispositivo está recebendo notificações do Locacheck.'});
const hosts = new Set(['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','notify.windows.com']);
export function validEndpoint(value) {
  if (typeof value !== 'string' || value.length>2048) return false;
  try {
    const u=new URL(value);
    return u.protocol==='https:' && !u.port && !u.username && !u.password && !u.hash && u.pathname!=='/' && (hosts.has(u.hostname) || u.hostname.endsWith('.push.apple.com') || u.hostname.endsWith('.notify.windows.com'));
  } catch { return false; }
}
function validKey(value,length) {
  if(typeof value!=='string'||! /^[A-Za-z0-9_-]+={0,2}$/.test(value))return false;
  const b=Buffer.from(value,'base64url');
  return b.length===length && (length!==65 || b[0]===4);
}
export function validSubscription(s) {return validEndpoint(s?.endpoint) && validKey(s?.keys?.p256dh,65) && validKey(s?.keys?.auth,16);}
export function authorizedSecret(header,secret) {
  if(typeof secret!=='string'||secret.length<32||typeof header!=='string')return false;
  const a=Buffer.from(header),b=Buffer.from(`Bearer ${secret}`);
  return a.length===b.length&&timingSafeEqual(a,b);
}
export function activeAdmin(p) {return p?.role==='admin' && !p.is_blocked && (p.account_status??'ativo')==='ativo';}
export function payload(kind,id) {
  if(!Object.hasOwn(titles,kind))throw new Error('Evento inválido');
  return JSON.stringify({kind,title:titles[kind],body:bodies[kind],tag:`lc-${id}`});
}
export function retryable(status){return !status||status===408||status===429||status>=500;}
