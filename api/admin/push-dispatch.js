import { supabaseAdmin } from '../_utils/supabaseAdmin.js';
import { getAdmin,send,config } from '../_utils/adminPush.js';
import { authorizedSecret,retryable } from '../_utils/pushRules.js';
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).end();
  if(!authorizedSecret(req.headers.authorization,process.env.PUSH_CRON_SECRET))return res.status(401).end();
  try{
    config();
    const {data,error}=await supabaseAdmin.rpc('admin_push_claim_v77');
    if(error)throw error;
    async function finish(row,fields){
      const {error:e}=await supabaseAdmin.from('admin_push_queue').update({...fields,lease:null,lease_until:null}).eq('id',row.queue_id).eq('lease',row.lease);
      if(e)throw e;
    }
    async function deliver(row){
      try{
        const {data:sub,error:e}=await supabaseAdmin.from('admin_push_subscriptions').select('id,user_id,endpoint,p256dh,auth_key').eq('id',row.subscription_id).maybeSingle();
        if(e)throw e;
        if(!sub||sub.user_id!==row.user_id||!await getAdmin(row.user_id)){await finish(row,{failed_at:new Date().toISOString()});return 'skipped';}
        await send(sub,row.kind,row.queue_id);
      }catch(e){
        const status=e?.statusCode;
        if([404,410].includes(status)){
          const {error:del}=await supabaseAdmin.from('admin_push_subscriptions').delete().eq('id',row.subscription_id);
          if(del)throw del;
          return 'expired';
        }
        if(row.attempts>=5||!retryable(status))await finish(row,{failed_at:new Date().toISOString()});
        else await finish(row,{next_attempt_at:new Date(Date.now()+60000*2**(row.attempts-1)).toISOString()});
        return 'failed';
      }
      await finish(row,{sent_at:new Date().toISOString()});
      return 'sent';
    }
    const outcomes=[];
    for(let i=0;i<(data||[]).length;i+=5){
      const batch=await Promise.allSettled(data.slice(i,i+5).map(deliver));
      outcomes.push(...batch.map(x=>x.status==='fulfilled'?x.value:'error'));
    }
    return res.json({processed:outcomes.length,sent:outcomes.filter(x=>x==='sent').length,failed:outcomes.filter(x=>['failed','error'].includes(x)).length});
  }catch{return res.status(503).json({message:'Fila de notificações indisponível'});}
}
