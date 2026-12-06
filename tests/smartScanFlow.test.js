import {manualSearchCandidates} from "../src/services/manualSearch.js";
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
const wrapper=src.slice(src.indexOf('  async function consultarLocatario(e,'),src.indexOf('  async function consultarLocatarioInterno('));
function mock(mode='internal',blocked=false,loading=false){
  const calls=[];const fn=new Function('calls','consultationMode','loading','blocked','manualSearchCandidates',`const session={},profile={whatsapp:'85999999999'};const isValidCpf=v=>v==='12345678909';const isValidEmail=v=>v.includes('@');const getUserSecurityBlock=()=>blocked?'blocked':'';const onlyDigits=v=>v;const showToast=()=>{};const setSearchMessage=()=>{};const setConsultationMode=()=>{};const setExternalSearchType=()=>{};const setSearchText=()=>{};const formatCpfInput=v=>v;const setSearchResults=()=>{};const setCombinedConsultationStatus=()=>{};const consultarLocatarioInterno=cpf=>calls.push(['internal',cpf]);const consultarLocatarioExterno=arg=>calls.push(['external',arg]);${wrapper};return consultarLocatario;`)(calls,mode,loading,blocked,manualSearchCandidates);return {fn,calls};
}
test('seleção simples usa CPF confirmado apesar do modo anterior externo',async()=>{const {fn,calls}=mock('external_advanced');await fn(null,{mode:'internal',cpf:'12345678909'});assert.deepEqual(calls,[['internal','12345678909']]);});
test('seleção completa envia modo explícito, sem depender de estado React',async()=>{const {fn,calls}=mock();await fn(null,{mode:'external_advanced',cpf:'12345678909'});assert.deepEqual(calls,[['external',{mode:'external_advanced',type:'cpf',value:'12345678909'}]]);});
test('bloqueio de conta não encaminha consulta',async()=>{const {fn,calls}=mock('internal',true);await fn(null,{mode:'internal',cpf:'12345678909'});assert.equal(calls.length,0);});
test('CPF inválido e modo inválido não encaminham',async()=>{const {fn,calls}=mock();await fn(null,{mode:'internal',cpf:'1'});await fn(null,{mode:'invalid',cpf:'12345678909'});assert.equal(calls.length,0);});
test('consulta em curso não encaminha outra',async()=>{const {fn,calls}=mock('internal',false,true);await fn(null,{mode:'internal',cpf:'12345678909'});assert.equal(calls.length,0);});
test('fluxo manual permanece conectado ao modo selecionado',async()=>{const {fn,calls}=mock('external_advanced');await fn({preventDefault(){}});assert.deepEqual(calls,[['external',null]]);});

test("telefone externo encaminhado explicitamente",async()=>{const {fn,calls}=mock();await fn(null,{mode:"external_advanced",type:"phone",value:"85999999999"});assert.deepEqual(calls,[["external",{mode:"external_advanced",type:"phone",value:"85999999999"}]]);});
test("telefone não encaminhado à base interna",async()=>{const {fn,calls}=mock();await fn(null,{mode:"internal",type:"phone",value:"85999999999"});assert.equal(calls.length,0);});
