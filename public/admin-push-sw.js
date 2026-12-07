// Sem cache de páginas, consultas, tokens ou dados pessoais.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
// V78.5: o tipo do evento é a fonte da classificação, não texto arbitrário.
const events=Object.freeze({
  signup:['🚹 Novo usuário cadastrado','Uma nova conta foi cadastrada.'],
  internal:['🔎 Consulta Realizada','Uma consulta simples foi concluída.'],
  external:['🔎 Consulta Realizada','Uma consulta externa foi concluída.'],
  purchase:['✅ Compra realizada','Um pagamento de créditos foi confirmado.'],
  record:['❌ Ocorrência Registrada','Uma nova ocorrência foi enviada para análise.'],
  test:['Notificação de teste','O dispositivo está recebendo notificações do Locacheck.']
});
// Compatibilidade com mensagens em trânsito de versões anteriores.
const legacy=new Map([
  ['Novo Cadastro','signup'],['Consulta Interna Realizada','internal'],
  ['Consulta Externa Realizada','external'],['Compra de Crédito Realizada','purchase'],
  ['🚹 Novo usuário cadastrado','signup'],['🔎 Consulta Realizada','internal'],
  ['🔎 Consulta realizada','internal'],['✅ Compra realizada','purchase'],
  ['❌ Ocorrência Registrada','record'],['❌ Ocorrência registrada','record'],
  ['Notificação de teste','test']
]);
self.addEventListener('push',event=>{
  let data={};try{data=event.data?.json()||{}}catch{}
  // Quando o tipo não existe no payload antigo, aceitar somente títulos conhecidos.
  const kind=typeof data.kind==='string'?data.kind:legacy.get(data.title);
  let message=Object.hasOwn(events,kind)?events[kind]:['Locacheck','Abra o painel gestor para acompanhar.'];
  if(!data.kind && ['🔎 Consulta Realizada','🔎 Consulta realizada'].includes(data.title))message=['🔎 Consulta Realizada','Uma consulta foi concluída.'];
  const [title,body]=message;
  const tag=typeof data.tag==='string'&&/^lc-[a-f0-9-]{36}$/i.test(data.tag)?data.tag:undefined;
  event.waitUntil(self.registration.showNotification(title,{body,icon:'/push-icon-192.png',tag}));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const url=new URL('/',self.location.origin).href;
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const current=windows.find(c=>c.url===url);
    if(current)return current.focus();
    return self.clients.openWindow(url);
  })());
});
