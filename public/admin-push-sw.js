// Sem cache de páginas, consultas, tokens ou dados pessoais.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
const titles=new Set(['Novo Cadastro','Consulta Interna Realizada','Consulta Externa Realizada','Compra de Crédito Realizada','Notificação de teste']);
self.addEventListener('push',event=>{
  let data={};try{data=event.data?.json()||{}}catch{}
  const title=titles.has(data.title)?data.title:'Locacheck';
  const tag=typeof data.tag==='string'&&/^lc-[a-f0-9-]{36}$/i.test(data.tag)?data.tag:undefined;
  event.waitUntil(self.registration.showNotification(title,{body:title==='Notificação de teste'?'O dispositivo está recebendo notificações do Locacheck.':'Abra o painel gestor para acompanhar.',icon:'/push-icon-192.png',tag}));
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
