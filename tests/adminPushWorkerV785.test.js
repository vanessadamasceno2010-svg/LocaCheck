import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {payload,bodies} from '../api/_utils/pushRules.js';
const code=readFileSync(new URL('../public/admin-push-sw.js',import.meta.url),'utf8');
const id='b72345ab-1234-1234-1234-123456789abc';
async function receive(data){
 const handlers={},notifications=[];
 vm.runInNewContext(code,{self:{addEventListener:(name,fn)=>handlers[name]=fn,registration:{showNotification:(title,options)=>{notifications.push({title,...options});return Promise.resolve();}}}});
 let pending;handlers.push({data:{json:()=>data},waitUntil:p=>pending=p});await pending;return notifications[0];
}
const expected={signup:'🚹 Novo usuário cadastrado',internal:'🔎 Consulta Realizada',external:'🔎 Consulta Realizada',purchase:'✅ Compra realizada',record:'❌ Ocorrência Registrada',test:'Notificação de teste'};
for(const [kind,title] of Object.entries(expected))test('servidor → worker: '+kind,async()=>{const n=await receive(JSON.parse(payload(kind,id)));assert.equal(n.title,title);assert.equal(n.body,bodies[kind]);assert.equal(n.tag,'lc-'+id);});
test('tipo prevalece sobre título incorreto e texto arbitrário não é exibido',async()=>{const n=await receive({kind:'purchase',title:expected.internal,body:'CPF 000.000.000-00'});assert.equal(n.title,expected.purchase);assert.equal(n.body,bodies.purchase);});
test('tipo desconhecido não vira consulta',async()=>{const n=await receive({kind:'constructor',title:expected.internal});assert.equal(n.title,'Locacheck');});
for(const [title,kind] of [['Novo Cadastro','signup'],['Compra de Crédito Realizada','purchase'],['❌ Ocorrência Registrada','record'],['Consulta Externa Realizada','external']])test('compatibilidade: '+title,async()=>assert.equal((await receive({title})).title,expected[kind]));
test('título antigo unificado não presume modalidade',async()=>assert.equal((await receive({title:expected.internal})).body,'Uma consulta foi concluída.'));
test('tag inválida e texto não autorizado',async()=>{const n=await receive({title:'informação privada',tag:'arbitrario'});assert.equal(n.title,'Locacheck');assert.equal(n.tag,undefined);});
