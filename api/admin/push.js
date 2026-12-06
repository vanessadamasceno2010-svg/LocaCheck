import { supabaseAdmin } from '../_utils/supabaseAdmin.js';
import { config,getAdmin,send } from '../_utils/adminPush.js';
import { validEndpoint,validSubscription } from '../_utils/pushRules.js';
import { randomUUID } from 'node:crypto';
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(!['GET','POST'].includes(req.method))return res.status(405).json({message:'Método inválido'});
  try {
    const token=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
    const {data,error}=await supabaseAdmin.auth.getUser(token);
    const id=data?.user?.id;
    if(error||!id)return res.status(401).json({message:'Sessão inválida'});
    const action=req.body?.action;
    // Revogação da própria inscrição continua disponível após perda do papel admin.
    if(action==='disable'){
      if(!validEndpoint(req.body.endpoint))return res.status(400).json({message:'Inscrição inválida'});
      const {error:e}=await supabaseAdmin.from('admin_push_subscriptions').delete().eq('user_id',id).eq('endpoint',req.body.endpoint);
      if(e)throw e;
      return res.json({ok:true});
    }
    if(!await getAdmin(id))return res.status(403).json({message:'Acesso exclusivo do gestor'});
    if(req.method==='GET'){
      try{return res.json({publicKey:config().publicKey});}
      catch(e){return res.status(503).json({message:e.message});}
    }
    if(action==='enable'){
      const s=req.body.subscription;
      if(!validSubscription(s))return res.status(400).json({message:'Inscrição Web Push incompatível'});
      config();
      // Não reassociar silenciosamente a inscrição de outro gestor (dispositivo compartilhado).
      const {data:existing,error:e1}=await supabaseAdmin.from('admin_push_subscriptions').select('id,user_id').eq('endpoint',s.endpoint).maybeSingle();
      if(e1)throw e1;
      if(existing&&existing.user_id!==id)return res.status(409).json({message:'Desative a inscrição anterior ou use outro perfil de navegador.'});
      const row={user_id:id,endpoint:s.endpoint,p256dh:s.keys.p256dh,auth_key:s.keys.auth,updated_at:new Date().toISOString()};
      const result=existing?await supabaseAdmin.from('admin_push_subscriptions').update(row).eq('id',existing.id).eq('user_id',id):await supabaseAdmin.from('admin_push_subscriptions').insert(row);
      if(result.error)throw result.error;
      return res.json({ok:true});
    }
    if(!validEndpoint(req.body?.endpoint))return res.status(400).json({message:'Inscrição inválida'});
    const {data:row,error:e2}=await supabaseAdmin.from('admin_push_subscriptions').select('*').eq('user_id',id).eq('endpoint',req.body.endpoint).maybeSingle();
    if(e2)throw e2;
    if(action==='status')return res.json({enabled:!!row});
    if(action==='test'){
      if(!row)return res.status(404).json({message:'Ative as notificações primeiro'});
      // Uma mensagem de teste a cada 60s por inscrição, usando atualização condicional.
      const cutoff=new Date(Date.now()-60000).toISOString();
      const {data:allowed,error:e3}=await supabaseAdmin.from('admin_push_subscriptions').update({updated_at:new Date().toISOString()}).eq('id',row.id).eq('user_id',id).lt('updated_at',cutoff).select('id');
      if(e3)throw e3;
      if(!allowed?.length)return res.status(429).json({message:'Aguarde 1 minuto após ativar ou testar.'});
      try {await send(row,'test',randomUUID());}
      catch(e){if([404,410].includes(e.statusCode))await supabaseAdmin.from('admin_push_subscriptions').delete().eq('id',row.id);return res.status(502).json({message:'Envio de teste não aceito. Confira a configuração ou reative o dispositivo.'});}
      return res.json({ok:true});
    }
    return res.status(400).json({message:'Ação inválida'});
  } catch {return res.status(503).json({message:'Serviço de notificações indisponível. Confira a instalação e tente novamente.'});}
}
