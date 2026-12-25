import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
if(!process.argv.includes('--disposable'))throw Error('Use --disposable for an isolated local browser fixture.');
const worker=await fs.readFile(path.join(process.cwd(),'public/firebase-messaging-sw.js'),'utf8');
const server=http.createServer((req,res)=>{
 if(req.url==='/firebase-messaging-sw.js'){res.writeHead(200,{'Content-Type':'application/javascript','Cache-Control':'no-store'});return res.end(worker)}
 if(req.url==='/icon.png'){res.writeHead(200,{'Content-Type':'image/png'});return res.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jG1kAAAAASUVORK5CYII=','base64'))}
 res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>SmartERP synthetic browser push test</title><p>Local notification fixture only.</p>');
});
await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'smarterp-browser-push-'));
let chrome,ws,nextId=0,session,registrationId;const pending=new Map();
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label,ms=18000){for(let start=Date.now();Date.now()-start<ms;){try{const result=await fn();if(result)return result}catch{}await wait(200)}throw Error(label+' timeout')}
const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{let id=++nextId;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));setTimeout(()=>{if(pending.delete(id))reject(Error(method+' timeout'))},12000).unref()});
async function evaluate(expression){const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},session);if(result.exceptionDetails)throw Error('Browser evaluation failed: '+JSON.stringify(result.exceptionDetails.exception?.description||result.exceptionDetails.text));return result.result?.value}
try{
 chrome=spawn(process.env.SMARTERP_VISUAL_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--disable-background-networking','--no-first-run','--no-default-browser-check','--disable-extensions','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
 const port=await until(async()=>Number((await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]),'Chrome');
 const info=await(await fetch('http://127.0.0.1:'+port+'/json/version')).json();ws=new WebSocket(info.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true})});
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result)}if(m.method==='ServiceWorker.workerRegistrationUpdated')for(const r of m.params.registrations)if(r.scopeURL===origin+'/firebase-push/')registrationId=r.registrationId});
 const context=await send('Target.createBrowserContext');
 const target=await send('Target.createTarget',{url:'about:blank',browserContextId:context.browserContextId});session=(await send('Target.attachToTarget',{targetId:target.targetId,flatten:true})).sessionId;
 await send('Page.enable',{},session);await send('Runtime.enable',{},session);await send('Network.enable',{},session);
 await send('Network.setBlockedURLs',{urls:['https://*']},session);
 await send('Browser.setPermission',{permission:{name:'notifications'},setting:'granted',origin,browserContextId:context.browserContextId});
 await send('Page.navigate',{url:origin},session);await until(()=>evaluate('location.origin===' + JSON.stringify(origin)),'local page');
 await send('ServiceWorker.enable',{},session);
 const setup=await evaluate(`(async()=>{window.reg=await navigator.serviceWorker.register('/firebase-messaging-sw.js',{scope:'/firebase-push/'});for(let i=0;i<80&&!reg.active;i++)await new Promise(r=>setTimeout(r,100));if(!reg.active)throw Error('Inactive worker');window.msg=(type,principal)=>new Promise(resolve=>{const c=new MessageChannel();c.port1.onmessage=e=>resolve(e.data);reg.active.postMessage({type,principal},[c.port2])});const principal={id:'fixture-employee',companyId:'fixture-tenant',role:'employee'};return {permission:Notification.permission,scope:reg.scope,reply:await msg('SMARTERP_PUSH_BIND',principal)}})()`);
 assert.equal(setup.permission,'granted');assert.equal(setup.scope,origin+'/firebase-push/');assert.equal(setup.reply.ok,true);await until(()=>registrationId,'service worker registration');
 const payload={data:{notificationId:'12345',recipient_id:'fixture-employee',recipient_company_id:'fixture-tenant',recipient_role:'employee',url:'/employee/jobs',title:'New Job Assigned',body:'Synthetic test only'}};
 await send('ServiceWorker.deliverPushMessage',{origin,registrationId,data:JSON.stringify(payload)},session);
 const displayed=await until(async()=>{const list=await evaluate('(async()=> (await reg.getNotifications()).map(n=>({title:n.title,tag:n.tag,body:n.body})))()');return list.length?list:null},'Chrome notification');
 assert.equal(displayed[0].tag,'smarterp-12345');assert.equal(displayed[0].title,'New Job Assigned');
 await send('ServiceWorker.deliverPushMessage',{origin,registrationId,data:JSON.stringify(payload)},session);
 await wait(400);assert.equal(await evaluate('(async()=> (await reg.getNotifications()).length)()'),1);
 await evaluate("msg('SMARTERP_PUSH_CLEAR',{id:'fixture-employee',companyId:'fixture-tenant',role:'employee'})");
 await send('ServiceWorker.deliverPushMessage',{origin,registrationId,data:JSON.stringify({...payload,data:{...payload.data,notificationId:'12346'}})},session);
 await wait(450);assert.equal(await evaluate('(async()=> (await reg.getNotifications()).filter(n=>n.tag==="smarterp-12346").length)()'),0);
 console.log('PASS: actual isolated Chromium worker registered, accepted simulated Web Push, displayed the notification, deduped repeated event, and dropped stale post-clear message. No Firebase/real user delivery.');
 await send('Target.disposeBrowserContext',{browserContextId:context.browserContextId}).catch(()=>{});
}finally{if(ws?.readyState===1){await send('Browser.close').catch(()=>{});ws.close()}if(chrome&&!chrome.killed)chrome.kill();server.closeAllConnections();server.close()}
