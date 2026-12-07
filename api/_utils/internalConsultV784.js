// All authority derives from the verified session, never from request fields.
export function normalizedCpf(value) {
  if (typeof value !== 'string' || value.length > 32 || !/^[0-9. -]+$/.test(value)) return null;
  const cpf = value.replace(/\D/g,'');
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return null;
  for (const n of [9,10]) {
    let sum=0;
    for (let i=0;i<n;i++) sum+=Number(cpf[i])*(n+1-i);
    if (((sum*10)%11)%10!==Number(cpf[n])) return null;
  }
  return cpf;
}
export function makeInternalConsultHandler(db) {
  return async function handler(req,res) {
    res.setHeader('Cache-Control','no-store');
    if (req.method!=='POST') return res.status(405).json({success:false,message:'Método não permitido.'});
    try {
      const match=typeof req.headers?.authorization==='string' && /^Bearer ([^\s]+)$/i.exec(req.headers.authorization);
      if (!match) return res.status(401).json({success:false,message:'Entre na sua conta para consultar.'});
      const body=req.body;
      if (!body || typeof body!=='object' || Array.isArray(body) || Object.keys(body).length!==1 || !Object.hasOwn(body,'cpf')) return res.status(400).json({success:false,message:'Informe somente o CPF.'});
      const cpf=normalizedCpf(body.cpf);
      if (!cpf) return res.status(400).json({success:false,message:'Informe um CPF completo e válido.'});
      const {data:authData,error:authError}=await db.auth.getUser(match[1]);
      const user=authData?.user;
      if (authError || !user?.id) return res.status(401).json({success:false,message:'Sessão inválida. Entre novamente.'});
      if (!user.email_confirmed_at) return res.status(403).json({success:false,message:'Confirme seu e-mail antes de consultar.'});
      const {data,error}=await db.rpc('secure_consult_renter_server_v784',{p_user_id:user.id,p_search:cpf});
      if (error || !data || typeof data.success!=='boolean') return res.status(503).json({success:false,message:'Consulta interna indisponível. Nenhuma nova tentativa foi iniciada.'});
      return res.status(data.success?200:400).json(data);
    } catch {
      return res.status(503).json({success:false,message:'Consulta interna indisponível. Confira seu saldo e histórico antes de tentar novamente.'});
    }
  };
}
