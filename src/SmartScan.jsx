import { useEffect, useRef, useState } from 'react';
import { Upload, ScanLine, ShieldCheck, X } from 'lucide-react';
import { extractCpfCandidates } from './services/cnhCpf';
import { extractCnhName } from './services/cnhName';
import { createLocalWorker, prepareImage, enhanceDocument } from './services/localOcr';
import './SmartScan.css';

export default function SmartScan({ onConfirm, validateCpf, formatCpf, disabled, onActiveChange }) {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [progress,setProgress] = useState(0);
  const [stage,setStage] = useState('upload');
  const [name,setName] = useState('');
  const [cpf,setCpf] = useState('');
  const [correcting,setCorrecting] = useState(false);
  const input = useRef(null), operation = useRef(null), submitted = useRef(false);
  const stop = () => {
    const job = operation.current;
    operation.current = null;
    if (job?.worker) void job.worker.terminate().catch(()=>{});
    if (job?.timer) clearTimeout(job.timer);
  };
  function reset(text='') { stop(); setBusy(false); setStage('upload'); setName(''); setCpf(''); setCorrecting(false); setMessage(text); submitted.current=false; onActiveChange?.(false); }
  useEffect(() => () => { stop(); onActiveChange?.(false); }, []);
  useEffect(() => { if(disabled) reset(); }, [disabled]);
  async function read(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file || disabled || operation.current) return;
    reset(); setProgress(0);
    if (!(file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) || file.size > 12*1024*1024) {
      setMessage('Selecione uma imagem de CNH, RG ou CIN de até 12 MB. PDF não é suportado.'); return;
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
      let candidates = extractCpfCandidates(data.text,validateCpf);
      let detectedName = extractCnhName(data.text);
      if(candidates.length!==1 || !detectedName) {
        try {
          setProgress(0);
          await worker.setParameters({tessedit_pageseg_mode:'11'});
          const second=await worker.recognize(enhanceDocument(canvas));
          if(!active()) return;
          candidates=[...new Set([...candidates,...extractCpfCandidates(second.data.text,validateCpf)])];
          const secondName=extractCnhName(second.data.text);
          if(!detectedName) detectedName=secondName;
          else if(secondName && detectedName.normalize('NFD').replace(/\p{M}/gu,'').toUpperCase()!==secondName.normalize('NFD').replace(/\p{M}/gu,'').toUpperCase()) detectedName='';
        } catch { /* Original pass remains available. */ }
      }
      if(!active()) return;
      setName(detectedName); setCpf(candidates.length===1 ? formatCpf(candidates[0]) : ''); setStage('confirm');
      setMessage(candidates.length===1 ? 'Confira o CPF com o documento original.' : 'CPF ausente ou ambíguo. Use Corrigir CPF para informar o número completo.');
    } catch { if(active()) { setMessage('Não foi possível ler a imagem. Tente JPG/PNG ou consulte manualmente.'); onActiveChange?.(false); } }
    finally { if(active()) { stop(); setBusy(false); } }
  }
  const valid = validateCpf(cpf);
  function confirm() {
    if(disabled || submitted.current || !valid || correcting || stage!=='confirm') return;
    submitted.current=true;
    const confirmedCpf=cpf.replace(/\D/g,'');
    reset();
    onConfirm(confirmedCpf);
  }
  return <section className="smartScanV74" aria-label="Leitura de CNH, RG ou CIN">
    <div className="smartScanHeader"><span className="smartScanIcon"><ScanLine size={23}/></span><div><strong>Escanear documento</strong><small>CNH, RG ou Carteira de Identidade Nacional (CIN).</small></div></div>
    <input ref={input} type="file" accept="image/*" onChange={read} hidden aria-label="Selecionar imagem do documento"/>
    {stage==='upload' && !busy && <div className="smartScanActions"><button type="button" disabled={disabled} onClick={()=>input.current?.click()}><Upload size={18}/> Carregar documento</button></div>}
    {busy && <div className="smartScanProgress" role="status"><span>{progress ? `Lendo documento: ${progress}%` : 'Preparando leitura local…'}</span><progress max="100" value={progress||undefined}/><button type="button" onClick={()=>reset('Leitura cancelada.')}><X size={16}/> Cancelar leitura</button></div>}
    {message && <p role="status" className="smartScanMessage">{message}</p>}
    {stage==='confirm' && <div className="smartScanConfirm"><strong>Dados identificados</strong><div className="smartScanReadOnly"><small>Nome</small><span>{name}</span><small>CPF</small><strong>{cpf || 'Não identificado'}</strong></div>
    {!correcting && <button type="button" className="smartScanCorrect" disabled={disabled} onClick={()=>setCorrecting(true)}>Corrigir CPF</button>}
    {correcting && <><label>CPF completo<input autoFocus value={cpf} inputMode="numeric" autoComplete="off" onChange={e=>setCpf(formatCpf(e.target.value))} placeholder="000.000.000-00"/></label><button type="button" disabled={disabled||!valid} onClick={()=>{setCorrecting(false);setMessage('Confira o CPF com o documento original.');}}>Salvar CPF</button></>}
    <button type="button" className="smartScanConfirmPrimary" disabled={disabled||!valid||correcting} onClick={confirm}>Confirmar</button><button type="button" onClick={()=>reset()}>Carregar outro documento</button></div>}
    <small className="smartScanPrivacy"><ShieldCheck size={16}/> Leitura local. Não verifica a autenticidade do documento. Consulte somente documentos autorizados.</small>
  </section>;
}
