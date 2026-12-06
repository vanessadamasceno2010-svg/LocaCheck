import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, ScanLine, ShieldCheck, X } from 'lucide-react';
import { extractCpfCandidates } from './services/cnhCpf';
import { createLocalWorker, prepareImage } from './services/localOcr';
import './SmartScan.css';

export default function SmartScan({ onCpf, validateCpf, formatCpf, disabled }) {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [progress,setProgress] = useState(0);
  const [candidate,setCandidate] = useState('');
  const camera = useRef(null), gallery = useRef(null), operation = useRef(null);
  const stop = () => {
    const job = operation.current;
    operation.current = null;
    if (job?.worker) void job.worker.terminate().catch(()=>{});
    if (job?.timer) clearTimeout(job.timer);
  };
  useEffect(() => () => stop(), []);
  useEffect(() => { if(disabled) { stop(); setBusy(false); setCandidate(''); setMessage(''); } }, [disabled]);
  function cancel() { stop(); setBusy(false); setCandidate(''); setMessage('Leitura cancelada. Você pode digitar o CPF.'); }
  async function read(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file || disabled || operation.current) return;
    setCandidate(''); setMessage(''); setProgress(0);
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type) || file.size > 12*1024*1024) {
      setMessage('Selecione uma imagem JPG, PNG ou WebP de até 12 MB.'); return;
    }
    const job = {worker:null,timer:null}; operation.current = job; setBusy(true);
    const active = () => operation.current === job;
    job.timer = setTimeout(() => { if(active()) { stop(); setBusy(false); setMessage('A leitura demorou demais. Tente outra imagem ou digite o CPF.'); } },90000);
    try {
      const canvas = await prepareImage(file);
      if(!active()) return;
      const worker = await createLocalWorker(m=>{ if(active() && m.status==='recognizing text') setProgress(Math.round((m.progress||0)*100)); });
      if(!active()) { await worker.terminate(); return; }
      job.worker = worker;
      const {data} = await worker.recognize(canvas);
      if(!active()) return;
      const candidates = extractCpfCandidates(data.text,validateCpf);
      if(candidates.length===1) { setCandidate(candidates[0]); setMessage('Confira o CPF com o documento antes de preencher a consulta.'); }
      else setMessage(candidates.length ? 'Mais de um CPF possível. Digite manualmente o CPF correto.' : 'CPF não reconhecido com segurança. Tente outra foto ou digite manualmente.');
    } catch { if(active()) setMessage('Não foi possível ler a imagem. Tente outra foto ou digite o CPF.'); }
    finally { if(active()) { stop(); setBusy(false); } }
  }
  return <section className="smartScanV73" aria-label="Leitura de CNH">
    <div className="smartScanHeader"><span className="smartScanIcon"><ScanLine size={23}/></span><div><strong>Smart Scan CNH</strong><small>Leia o CPF pela câmera ou galeria.</small></div><span className="smartScanTag">V73</span></div>
    <input ref={camera} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={read} hidden/>
    <input ref={gallery} type="file" accept="image/jpeg,image/png,image/webp" onChange={read} hidden/>
    <div className="smartScanActions"><button type="button" disabled={disabled||busy} onClick={()=>camera.current?.click()}><Camera size={18}/> Fotografar CNH</button><button type="button" disabled={disabled||busy} onClick={()=>gallery.current?.click()}><ImagePlus size={18}/> Galeria</button></div>
    {busy && <div className="smartScanProgress" role="status"><span>{progress ? `Lendo documento: ${progress}%` : 'Preparando leitura local…'}</span><progress max="100" value={progress||undefined}/><button type="button" onClick={cancel}><X size={16}/> Cancelar leitura</button></div>}
    {message && <p role="status" className="smartScanMessage">{message}</p>}
    {candidate && <div className="smartScanConfirm"><strong>{formatCpf(candidate)}</strong><button type="button" disabled={disabled} onClick={()=>{onCpf(candidate);setCandidate('');setMessage('CPF preenchido. Clique em Buscar para consultar.');}}>Confirmar CPF</button><button type="button" onClick={()=>{setCandidate('');setMessage('Digite o CPF correto no campo de consulta.');}}>Descartar</button></div>}
    <small className="smartScanPrivacy"><ShieldCheck size={16}/> Foto processada neste dispositivo. Não verifica autenticidade da CNH. Utilize apenas documentos que você está autorizado a consultar.</small>
  </section>;
}
