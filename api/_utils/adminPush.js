import webpush from 'web-push';
import {readVapidConfig} from './vapidConfig.js';
import { supabaseAdmin } from './supabaseAdmin.js';
import { activeAdmin, validSubscription, payload } from './pushRules.js';
export async function getAdmin(id) {
  const {data,error}=await supabaseAdmin.from('profiles').select('role,is_blocked,account_status').eq('id',id).maybeSingle();
  if(error)throw new Error('Perfil indisponível');
  return activeAdmin(data);
}
export function config(){return readVapidConfig(process.env);}
export async function send(row,kind,id){
  const sub={endpoint:row.endpoint,keys:{p256dh:row.p256dh,auth:row.auth_key}};
  if(!validSubscription(sub))throw Object.assign(new Error('Inscrição inválida'),{statusCode:400});
  await webpush.sendNotification(sub,payload(kind,id),{vapidDetails:config(),TTL:3600,urgency:'normal',timeout:6000});
}
