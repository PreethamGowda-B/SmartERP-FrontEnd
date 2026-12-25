/* SmartERP's isolated Web Push worker. FCM registration uses getToken with this
 * dedicated registration; the Push API delivers a JSON envelope. No Firebase
 * credential or application data needs to be persisted in the worker.
 * User-visible notifications are shown only for the current account binding.
 */
const BINDING_CACHE = 'smarterp-push-binding-v1';
const BINDING_KEY = new URL('/firebase-push/_binding',self.location.origin).href;
const SEEN_KEY = new URL('/firebase-push/_seen',self.location.origin).href;
const PORTALS = new Set(['owner','admin','hr','employee']);
let operation = Promise.resolve();
const serialize = fn => {const next=operation.then(fn,fn);operation=next.catch(()=>{});return next};
async function read(cache,key) { const item=await cache.match(key); if(!item)return null;try{return await item.json()}catch{return null} }
const write = (cache,key,value)=>cache.put(key,new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}}));
const validPrincipal=p=>p&&typeof p.id==='string'&&p.id.length>0&&p.id.length<=128&&typeof p.companyId==='string'&&p.companyId.length>0&&p.companyId.length<=128&&PORTALS.has(p.role);
const same=(a,b)=>Boolean(a&&b&&a.id===b.id&&a.companyId===b.companyId&&a.role===b.role);
const baseFor=role=>role==='hr'?'/hr':role==='employee'?'/employee':'/owner';
function destination(value,role) {
  const base=baseFor(role),fallback=base+'/notifications';
  if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//')||value.includes('\\')||/[\r\n]/.test(value))return fallback;
  try{
    const target=new URL(value,self.location.origin);
    if(target.origin!==self.location.origin||!(target.pathname===base||target.pathname.startsWith(base+'/')))return fallback;
    return target.pathname+target.search+target.hash;
  }catch{return fallback}
}
self.addEventListener('install',event=>{event.waitUntil(self.skipWaiting())});
self.addEventListener('activate',event=>{event.waitUntil(self.clients.claim())});

self.addEventListener('message',event=>{
  const msg=event.data,principal=msg?.principal,port=event.ports?.[0];
  if(!port||!validPrincipal(principal)||!event.source?.url||new URL(event.source.url).origin!==self.location.origin)return;
  event.waitUntil(serialize(async()=>{
    const cache=await caches.open(BINDING_CACHE),existing=await read(cache,BINDING_KEY);
    if(msg.type==='SMARTERP_PUSH_STATUS')return {ok:true,matched:same(existing,principal)};
    if(msg.type==='SMARTERP_PUSH_PREPARE'){
      const changed=Boolean(existing&&!same(existing,principal));
      if(changed){await cache.delete(BINDING_KEY);await cache.delete(SEEN_KEY);}
      return {ok:true,changed};
    }
    if(msg.type==='SMARTERP_PUSH_BIND'){
      if(existing&&!same(existing,principal))await cache.delete(SEEN_KEY);
      await write(cache,BINDING_KEY,principal);return {ok:true};
    }
    if(msg.type==='SMARTERP_PUSH_CLEAR'){
      const matched=same(existing,principal);
      if(matched){await cache.delete(BINDING_KEY);await cache.delete(SEEN_KEY);for(const n of await self.registration.getNotifications())n.close();}
      return {ok:true,matched};
    }
    return {ok:false};
  }).then(result=>port.postMessage(result)).catch(()=>port.postMessage({ok:false})));
});

self.addEventListener('push',event=>{
  event.waitUntil(serialize(async()=>{
    let payload;try{payload=event.data?.json()}catch{return}
    const data=payload?.data;
    if(!data?.notificationId||!data.recipient_id||!data.recipient_company_id)return;
    const cache=await caches.open(BINDING_CACHE),binding=await read(cache,BINDING_KEY);
    if(!validPrincipal(binding)||String(data.recipient_id)!==binding.id||String(data.recipient_company_id)!==binding.companyId||String(data.recipient_role)!==binding.role)return;
    if(data.expires_at && (!Number.isFinite(Date.parse(data.expires_at))||Date.parse(data.expires_at)<=Date.now()))return;
    const id=String(data.notificationId).slice(0,128);
    const seen=await read(cache,SEEN_KEY)||[];
    if(Array.isArray(seen)&&seen.includes(id))return;
    const title=String(payload.notification?.title||data.title||'SmartERP notification').slice(0,140);
    const body=String(payload.notification?.body||data.body||'Open SmartERP to review.').slice(0,220);
    const url=destination(data.url,binding.role);
    await self.registration.showNotification(title,{body,icon:'/icon.png',badge:'/icon.png',tag:'smarterp-'+id,renotify:false,data:{url,principal:binding}});
    await write(cache,SEEN_KEY,[...(Array.isArray(seen)?seen:[]),id].slice(-128));
  }).catch(()=>{}));
});

self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil(serialize(async()=>{
    const cache=await caches.open(BINDING_CACHE),binding=await read(cache,BINDING_KEY);
    if(!validPrincipal(binding)||!same(binding,event.notification.data?.principal))return;
    const url=new URL(destination(event.notification.data?.url,binding.role),self.location.origin).href;
    const all=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of all)if(client.url===url&&'focus' in client)return client.focus();
    return self.clients.openWindow(url);
  }).catch(()=>{}));
});
