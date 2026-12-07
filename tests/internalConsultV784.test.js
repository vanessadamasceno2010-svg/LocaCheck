import test from 'node:test';import assert from 'node:assert/strict';
import {normalizedCpf,makeInternalConsultHandler} from '../api/_utils/internalConsultV784.js';
const CPF='12345678909';
function fixture({user={id:'verified-user',email_confirmed_at:'2026-12-01'},authError=null,rpcData={success:true,credit_charged:false},rpcError=null}={}) {
  const calls=[];const db={auth:{getUser:async(token)=>{calls.push(['auth',token]);return {data:{user},error:authError};}},rpc:async(name,args)=>{calls.push([name,args]);return {data:rpcData,error:rpcError};}};
  const res={code:200,headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(data){this.data=data;return this;}};
  return {calls,res,run:async(overrides={})=>makeInternalConsultHandler(db)({method:'POST',headers:{authorization:'Bearer verified-token'},body:{cpf:CPF},...overrides},res)};
}
test('CPF completo e formatado',()=>assert.equal(normalizedCpf('123.456.789-09'),CPF));
test('recusa CPF parcial, inválido, e-mail e caracteres inesperados',()=>{for(const v of ['8909','12345678900','11111111111','a12345678909','a@b.com',12345678909,null])assert.equal(normalizedCpf(v),null);});
test('rejeita GET',async()=>{const f=fixture();await f.run({method:'GET'});assert.equal(f.res.code,405);assert.equal(f.calls.length,0);});
test('rejeita requisição sem bearer',async()=>{const f=fixture();await f.run({headers:{}});assert.equal(f.res.code,401);assert.equal(f.calls.length,0);});
test('rejeita token não validado',async()=>{const f=fixture({authError:{message:'bad'}});await f.run();assert.equal(f.res.code,401);assert.equal(f.calls.length,1);});
test('rejeita conta sem e-mail confirmado',async()=>{const f=fixture({user:{id:'u',user_metadata:{email_verified:true}}});await f.run();assert.equal(f.res.code,403);assert.equal(f.calls.length,1);});
test('rejeita tentativa de informar outro ID ou benefício',async()=>{for(const key of ['user_id','p_user_id','credits','free','role']){const f=fixture();await f.run({body:{cpf:CPF,[key]:'attacker'}});assert.equal(f.res.code,400);assert.equal(f.calls.length,0);}});
test('RPC recebe somente identidade verificada e CPF',async()=>{const f=fixture();await f.run();assert.equal(f.res.code,200);assert.equal(f.res.headers['Cache-Control'],'no-store');assert.deepEqual(f.calls,[['auth','verified-token'],['secure_consult_renter_server_v784',{p_user_id:'verified-user',p_search:CPF}]]);});
test('bloqueio no banco não devolve dados',async()=>{const f=fixture({rpcData:{success:false,message:'Conta não autorizada.'}});await f.run();assert.equal(f.res.code,400);assert.equal(f.res.data.success,false);});
test('erro SQL não é exposto e não tenta RPC antiga',async()=>{const f=fixture({rpcError:{message:'segredo'}});await f.run();assert.equal(f.res.code,503);assert.ok(!JSON.stringify(f.res.data).includes('segredo'));assert.equal(f.calls.length,2);});
