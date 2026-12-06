import { useEffect, useRef, useState } from 'react';
import { Upload, ScanLine, ShieldCheck, X } from 'lucide-react';
import { extractCpfCandidates } from './services/cnhCpf';
import { extractCnhName } from './services/cnhName';
import { createLocalWorker, prepareImage } from './services/localOcr';
import './SmartScan.css';

export default function SmartScan({ onConsult, validateCpf, formatCpf, disabled, onActiveChange }) {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [progress,setProgress] = useState(0);
  const [stage,setStage] = useState('upload');
  const [name,setName] = useState('');
  const [cpf,setCpf] = useState('');
  const input = useRef(null), operation = useRef(null), submitted = useRef(false);
  const stop = () => {
    const job = operation.current;
    operation.current = null;
    if (job?.worker) void job.worker.terminate().catch(()=>{});
    if (job?.timer) clearTimeout(job.timer);
  };
  function reset(text='') { stop(); setBusy(false); setStage('upload'); setName(''); setCpf(''); setMessage(text); submitted.current=false; onActiveChange?.(false); }
  useEffect(() => () => { stop(); onActiveChange?.(false); }, []);
  useEffect(() => { if(disabled) reset(); }, [disabled]);
  async function read(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file || disabled || operation.current) return;
    reset(); setProgress(0);
    if (!(file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) || file.size > 12*1024*1024) {
      setMessage('Selecione uma imagem da CNH de até 12 MB. PDF não é suportado.'); return;
    }
    const job = {worker:null,timer:null}; operation.current = job; setBusy(true); onActiveChange?.(true);
    const active = () => operation.current === job;
    job.timer = setTimeout(() => { if(active()) reset('A leitura demorou demais. Tente outra imagem ou faça uma consulta manual.'); },90000);
    try {
      const canvas = await prepareImage(file);
      if(!active()) return;
      const worker = await createLocalWorker(m=>{ if(active() && m.status==='recognizing text') setProgress(Math.round((m.progress||0)*100)); });
      if(!active()) { await worker.terminate(); return; }
      job.worker = worker;
      const {data} = await worker.recognize(canvas);
      if(!active()) return;
      const candidates = extractCpfCandidates(data.text,validateCpf);
      const detectedName = extractCnhName(data.text);
      setName(detectedName); setCpf(candidates.length===1 ? formatCpf(candidates[0]) : ''); setStage('confirm');
      setMessage(detectedName && candidates.length===1 ? 'Confira os dados com o documento original.' : 'A leitura foi parcial ou ambígua. Preencha ou corrija os campos conforme o documento.');
    } catch { if(active()) { setMessage('Não foi possível ler a imagem. Tente JPG/PNG ou consulte manualmente.'); onActiveChange?.(false); } }
    finally { if(active()) { stop(); setBusy(false); } }
  }
  const valid = name.trim().length >= 3 && /\p{L}/u.test(name) && validateCpf(cpf);
  function choose(mode) {
    if(disabled || submitted.current || !valid || stage!=='choose') return;
    submitted.current=true;
    const confirmedCpf=cpf.replace(/\D/g,'');
    reset(); submitted.current=true;
    // Nome, foto e texto OCR ficam no componente. Só CPF confirmado segue para a consulta existente.
    onConsult({mode,cpf:confirmedCpf});
  }
  return <section className="smartScanV74" aria-label="Leitura de CNH">
    <div className="smartScanHeader"><span className="smartScanIcon"><ScanLine size={23}/></span><div><strong>Smart Scan CNH</strong><small>Consulte a partir de uma imagem do documento.</small></div></div>
    <input ref={input} type="file" accept="image/*" onChange={read} hidden aria-label="Selecionar imagem da CNH"/>
    {stage==='upload' && !busy && <div className="smartScanActions"><button type="button" disabled={disabled} onClick={()=>input.current?.click()}><Upload size={18}/> Carregar documento</button></div>}
    {busy && <div className="smartScanProgress" role="status"><span>{progress ? `Lendo documento: ${progress}%` : 'Preparando leitura local…'}</span><progress max="100" value={progress||undefined}/><button type="button" onClick={()=>reset('Leitura cancelada.')}><X size={16}/> Cancelar leitura</button></div>}
    {message && <p role="status" className="smartScanMessage">{message}</p>}
    {stage==='confirm' && <div className="smartScanConfirm"><strong>Confirme os dados</strong><label>Nome completo<input value={name} maxLength={100} autoComplete="off" onChange={e=>setName(e.target.value)} placeholder="Nome conforme CNH"/></label><label>CPF completo<input value={cpf} inputMode="numeric" autoComplete="off" onChange={e=>setCpf(formatCpf(e.target.value))} placeholder="000.000.000-00"/></label><button type="button" disabled={disabled||!valid} onClick={()=>{setStage('choose');setMessage('');}}>Confirmar dados</button><button type="button" onClick={()=>reset()}>Carregar outro documento</button></div>}
    {stage==='choose' && <div className="smartScanConfirm"><strong>Qual consulta deseja realizar?</strong><div className="smartScanIdentity"><span>{name}</span><span>{formatCpf(cpf)}</span></div><div className="smartScanChoices"><button type="button" disabled={disabled} onClick={()=>choose('internal')}><strong>Consulta simples · 1 crédito</strong><small>Somente a base interna de locadoras.</small></button><button type="button" disabled={disabled} onClick={()=>choose('external_advanced')}><strong>Consulta completa · 3 créditos</strong><small>Base interna + consulta externa completa já existente, conforme disponibilidade e autorização.</small></button></div><button type="button" onClick={()=>setStage('confirm')}>Voltar e corrigir</button><button type="button" onClick={()=>reset()}>Cancelar</button></div>}
    <small className="smartScanPrivacy"><ShieldCheck size={16}/> Leitura local. Não verifica a autenticidade da CNH. Consulte somente documentos autorizados.</small>
  </section>;
}
