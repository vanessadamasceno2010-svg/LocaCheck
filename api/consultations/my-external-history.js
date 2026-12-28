// LocaCheck: authenticated consultation history. No requests to BigDataCorp, no credit debit.
const LIST='id,cpf4,consultation_type,created_at,status,credits_charged';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fields=['name','cpf','cpf_masked','document_status','birth_date','mother_name','father_name','social_number','zodiac_sign','rg','rg_issuer','nis','cnh','nationality','marital_status','occupation','phones','emails','addresses','related_people','processes','lawsuits_total','has_lawsuit_indicators','extra_fields','consultation_type','source','cached','consultation_label'];
function ownSummary(v){
 if(!v||typeof v!=='object'||Array.isArray(v))return {};
 return Object.fromEntries(fields.filter(k=>Object.hasOwn(v,k)).map(k=>[k,v[k]]));
}
export function createHandler(admin){
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  const send=(s,v)=>res.status(s).json(v);
  if(req.method!=='POST')return send(405,{ok:false});
  const match=/^Bearer ([^\s]+)$/.exec(req.headers.authorization||'');
  if(!match||match[1].length>8192)return send(401,{ok:false});
  let b=req.body;if(typeof b==='string'){if(b.length>512)return send(400,{ok:false});try{b=JSON.parse(b);}catch{return send(400,{ok:false});}}
  if(!b||typeof b!=='object'||Array.isArray(b))return send(400,{ok:false});
  const list=b.action==='list'&&Object.keys(b).length===1;
  const detail=b.action==='detail'&&Object.keys(b).length===2&&typeof b.id==='string'&&UUID.test(b.id);
  if(!list&&!detail)return send(400,{ok:false});
  try{
   const {data,error}=await admin.auth.getUser(match[1]);const user=data?.user;
   if(error||!user?.id)return send(401,{ok:false});
   const {data:profile,error:pe}=await admin.from('profiles').select('id,role,is_blocked,account_status').eq('id',user.id).maybeSingle();
   const state=String(profile?.account_status||'').toLowerCase();
   if(pe||!profile||profile.is_blocked===true||!['ativo','active','approved','aprovado'].includes(state)||!user.email_confirmed_at&&!user.confirmed_at&&user.app_metadata?.provider!=='google')return send(403,{ok:false});
   if(list){
    const {data:rows,error:e}=await admin.from('external_consultation_logs').select(LIST).eq('user_id',user.id).order('created_at',{ascending:false}).limit(50);
    if(e)return send(503,{ok:false});
    return send(200,{ok:true,items:(rows||[]).map(x=>({id:x.id,cpf4:x.cpf4,consultation_type:x.consultation_type,created_at:x.created_at,status:x.status,credits_charged:x.credits_charged}))});
   }
   // Even an administrator using this endpoint may only open their own results.
   const {data:row,error:e}=await admin.from('external_consultation_logs').select(LIST+',result_summary').eq('user_id',user.id).eq('id',b.id).eq('status','success').maybeSingle();
   if(e)return send(503,{ok:false});
   if(!row)return send(404,{ok:false});
   return send(200,{ok:true,item:{id:row.id,cpf4:row.cpf4,consultation_type:row.consultation_type,created_at:row.created_at,credits_charged:row.credits_charged,result_summary:ownSummary(row.result_summary)}});
  }catch{return send(503,{ok:false});}
 };
}
export default async function handler(req,res){
 try{const {supabaseAdmin}=await import('../_utils/supabaseAdmin.js');return await createHandler(supabaseAdmin)(req,res);}catch{return res.status(503).json({ok:false});}
}
