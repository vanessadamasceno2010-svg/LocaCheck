import {useEffect,useState} from 'react';
import {Bell, BellOff} from 'lucide-react';
import {supportedPush,decodeVapid,pushApi,disableAdminPush,withTimeout} from './services/adminPush';
import './AdminPushPanel.css';
const LIMIT=15000;
export default function AdminPushPanel({session,nativeMode}){
  const token=session?.access_token;
  const [ready,setReady]=useState(null),[enabled,setEnabled]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[retry,setRetry]=useState(0),[preparing,setPreparing]=useState(false);
  const apple=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const available=!nativeMode&&supportedPush()&&(!apple||standalone);
  useEffect(()=>{
    if(!available||!token)return;
    let alive=true;setReady(null);setPreparing(true);setEnabled(false);
    const stage=s=>{if(alive)setMessage(s);};
    (async()=>{
      try{
        stage('1/3 — Verificando API e chaves na Vercel…');
        const {publicKey}=await pushApi(token);const key=decodeVapid(publicKey);
        stage('2/3 — Preparando serviço de notificações do navegador…');
        const registered=await withTimeout(navigator.serviceWorker.register('/admin-push-sw.js',{scope:'/',updateViaCache:'none'}),LIMIT,'O navegador não registrou o serviço push. Confira HTTPS e /admin-push-sw.js.');
        await withTimeout(registered.update(),5000,'Atualização do serviço push indisponível.').catch(()=>{});
        const reg=await withTimeout(navigator.serviceWorker.ready,LIMIT,'O serviço push não ficou ativo. Feche e reabra o aplicativo e tente novamente.');
        if(!reg.pushManager)throw new Error('O navegador não disponibilizou o gerenciador push.');
        stage('3/3 — Conferindo inscrição neste dispositivo…');
        const sub=await withTimeout(reg.pushManager.getSubscription(),LIMIT,'Não foi possível consultar a inscrição do navegador.');
        const status=sub?await pushApi(token,{action:'status',endpoint:sub.endpoint}):{enabled:false};
        if(alive){setReady({reg,key,sub});setEnabled(status.enabled&&Notification.permission==='granted');setMessage(Notification.permission==='denied'?'Permissão bloqueada. Autorize notificações nos ajustes do dispositivo e verifique novamente.':'Pronto. Toque em Ativar notificações ou Enviar teste.');}
      }catch(e){if(alive){setReady(null);setMessage(e.message||'Não foi possível preparar notificações.');}}
      finally{if(alive)setPreparing(false);}
    })();return()=>{alive=false;};
  },[token,available,retry]);
  async function enable(){
    if(!ready||busy)return;
    if(Notification.permission==='denied'){setMessage('Permissão bloqueada. Autorize o Locacheck nos ajustes de notificações do dispositivo.');return;}
    setBusy(true);setMessage('Confirme a permissão de notificações no dispositivo.');
    let created=null;
    try{
      // A inscrição deve iniciar diretamente no clique, antes de qualquer await de rede.
      const pending=ready.sub?Promise.resolve(ready.sub):ready.reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:ready.key});
      const sub=await pending;if(!ready.sub)created=sub;
      if(Notification.permission!=='granted')throw new Error('Permissão não concedida. Verifique os ajustes do dispositivo.');
      setMessage('Registrando dispositivo no Supabase…');
      await pushApi(token,{action:'enable',subscription:sub.toJSON()});setReady(old=>old?{...old,sub}:old);setEnabled(true);setMessage('Notificações ativadas neste dispositivo.');
    }catch(e){if(created)await withTimeout(created.unsubscribe(),5000,'Não foi possível cancelar a inscrição.').catch(()=>{});setMessage(e.name==='NotAllowedError'?'O navegador recusou a inscrição. Abra o Locacheck pelo ícone instalado e confira as permissões.':(e.message||'Não foi possível ativar.'));}finally{setBusy(false);}
  }
  async function disable(){setBusy(true);try{await disableAdminPush(token);setMessage('Notificações desativadas neste dispositivo.');}catch{setMessage('Falha na revogação. Confira a conexão e tente novamente.');}finally{const sub=await withTimeout(ready?.reg.pushManager.getSubscription(),5000,'Inscrição indisponível.').catch(()=>null);setReady(old=>old?{...old,sub}:old);setEnabled(!!sub);setBusy(false);}}
  async function test(){setBusy(true);try{const sub=await withTimeout(ready.reg.pushManager.getSubscription(),LIMIT,'Inscrição indisponível.');if(!sub)throw new Error('Ative as notificações novamente.');await pushApi(token,{action:'test',endpoint:sub.endpoint});setMessage('Teste aceito pelo serviço push. Confira se a notificação chegou.');}catch(e){setMessage(e.message);}finally{setBusy(false);}}
  return <section className="adminPushPanelV77" aria-label="Notificações push do gestor">
    <div className="adminPushHeadV77"><div className="adminPushIconV77">{enabled?<Bell size={24}/>:<BellOff size={24}/>}</div><div><strong>Notificações do gestor</strong><span>{enabled?'Ativas neste dispositivo':'Receba alertas mesmo com o painel fechado'} · V78.5</span></div></div>
    <div className="adminPushEventsV77">{['🔎 Consulta Realizada','❌ Ocorrência Registrada','✅ Compra realizada','🚹 Novo usuário cadastrado'].map(t=><span key={t}>{t}</span>)}</div>
    {nativeMode?<p>Use a versão web instalada no navegador. O APK Android não inclui push nativo nesta atualização.</p>:apple&&!standalone?<p>No iPhone, adicione o Locacheck à Tela de Início pelo Safari, marque Abrir como app web se disponível e abra o ícone instalado.</p>:!available?<p>Web Push indisponível. Utilize HTTPS e um navegador atualizado com suporte a notificações.</p>:!token?<p>Sessão indisponível. Entre novamente no painel gestor.</p>:<div className="adminPushActionsV77">{enabled?<><button className="btn secondary" type="button" disabled={busy||!ready} onClick={test}>Enviar teste</button><button className="btn outline" type="button" disabled={busy} onClick={disable}>Desativar</button></>:<><button className="btn" type="button" disabled={busy||!ready||preparing} onClick={enable}>{busy?'Ativando…':preparing?'Preparando…':'Ativar notificações'}</button><button className="btn secondary" type="button" disabled={busy||preparing} onClick={()=>setRetry(n=>n+1)}>Verificar configuração</button></>}</div>}
    {message&&<p role="status" aria-live="polite">{message}</p>}
  </section>;
}
