import {useEffect,useState} from 'react';
import {Bell, BellOff} from 'lucide-react';
import {supportedPush,decodeVapid,pushApi,disableAdminPush} from './services/adminPush';
import './AdminPushPanel.css';
export default function AdminPushPanel({session,nativeMode}){
  const token=session?.access_token;
  const [ready,setReady]=useState(null),[enabled,setEnabled]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[retry,setRetry]=useState(0);
  const apple=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const available=!nativeMode&&supportedPush()&&(!apple||standalone);
  useEffect(()=>{
    if(!available||!token)return;
    let alive=true;
    (async()=>{
      try{
        const {publicKey}=await pushApi(token);
        await navigator.serviceWorker.register('/admin-push-sw.js',{scope:'/'});
        const reg=await navigator.serviceWorker.ready;
        const sub=await reg.pushManager.getSubscription();
        const status=sub?await pushApi(token,{action:'status',endpoint:sub.endpoint}):{enabled:false};
        if(alive){setReady({reg,key:decodeVapid(publicKey)});setEnabled(status.enabled&&Notification.permission==='granted');setMessage('');}
      }catch(e){if(alive){setReady(null);setMessage(e.message||'Não foi possível preparar notificações.');}}
    })();return()=>{alive=false;};
  },[token,available,retry]);
  async function enable(){
    if(!ready||busy)return;
    setBusy(true);setMessage('');
    let created=null;
    try{
      // Solicitar a permissão diretamente a partir do clique do usuário (iOS).
      const permission=await Notification.requestPermission();
      if(permission!=='granted')throw new Error('Permissão não concedida. Verifique os ajustes de notificações do dispositivo.');
      let sub=await ready.reg.pushManager.getSubscription();
      if(!sub){sub=await ready.reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:ready.key});created=sub;}
      await pushApi(token,{action:'enable',subscription:sub.toJSON()});setEnabled(true);setMessage('Notificações ativadas neste dispositivo.');
    }catch(e){if(created)await created.unsubscribe().catch(()=>{});setMessage(e.message||'Não foi possível ativar.');}finally{setBusy(false);}
  }
  async function disable(){setBusy(true);try{await disableAdminPush(token);setMessage('Notificações desativadas neste dispositivo.');}catch{setMessage('Falha na revogação. Confira a conexão e tente novamente.');}finally{const sub=await ready?.reg.pushManager.getSubscription().catch(()=>null);setEnabled(!!sub);setBusy(false);}}
  async function test(){setBusy(true);try{const sub=await ready.reg.pushManager.getSubscription();if(!sub)throw new Error('Ative as notificações novamente.');await pushApi(token,{action:'test',endpoint:sub.endpoint});setMessage('Teste aceito pelo serviço push. Confira se a notificação chegou.');}catch(e){setMessage(e.message);}finally{setBusy(false);}}
  return <section className="adminPushPanelV77" aria-label="Notificações push do gestor">
    <div className="adminPushHeadV77"><div className="adminPushIconV77">{enabled?<Bell size={24}/>:<BellOff size={24}/>}</div><div><strong>Notificações do gestor</strong><span>{enabled?'Ativas neste dispositivo':'Receba alertas mesmo com o painel fechado'}</span></div></div>
    <div className="adminPushEventsV77">{['Novo Cadastro','Consulta Interna Realizada','Consulta Externa Realizada','Compra de Crédito Realizada'].map(t=><span key={t}>{t}</span>)}</div>
    {nativeMode?<p>Use a versão web instalada no navegador. O APK Android não inclui push nativo nesta atualização.</p>:apple&&!standalone?<p>No iPhone, adicione o Locacheck à Tela de Início pelo Safari e abra o ícone instalado para ativar.</p>:!available?<p>Este navegador não oferece Web Push. Utilize um navegador compatível em HTTPS.</p>:<div className="adminPushActionsV77">{enabled?<><button className="btn secondary" type="button" disabled={busy||!ready} onClick={test}>Enviar teste</button><button className="btn outline" type="button" disabled={busy} onClick={disable}>Desativar</button></>:<><button className="btn" type="button" disabled={busy||!ready} onClick={enable}>Ativar notificações</button>{!ready&&<button className="btn secondary" type="button" onClick={()=>setRetry(n=>n+1)}>Verificar configuração</button>}</>}</div>}
    {message&&<p role="status">{message}</p>}
  </section>;
}
