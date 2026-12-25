import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source=path=>fs.readFileSync(new URL("../"+path,import.meta.url),"utf8");
function harness(cacheStore=new Map()){
 const events=new Map(),shown=[],opened=[],closed=[];
 const cache={match:async k=>cacheStore.has(k)?new Response(cacheStore.get(k)):undefined,put:async(k,r)=>cacheStore.set(k,await r.text()),delete:async k=>cacheStore.delete(k)};
 const self={location:{origin:"https://erp.example.test"},registration:{showNotification:async(title,options)=>shown.push({title,options}),getNotifications:async()=>shown.map(x=>({close:()=>closed.push(x.title)}))},clients:{claim:async()=>{},matchAll:async()=>[],openWindow:async url=>opened.push(url)},skipWaiting:async()=>{},addEventListener:(name,handler)=>events.set(name,handler)};
 vm.runInNewContext(source("public/firebase-messaging-sw.js"),{self,caches:{open:async()=>cache},URL,Response,Date,Set,Map,Promise,Number,String,Array,console});
 async function event(type,props){let promise;events.get(type)({...props,waitUntil:p=>{promise=p}});await promise;}
 async function message(type,principal){let reply;await event("message",{data:{type,principal},source:{url:"https://erp.example.test/employee"},ports:[{postMessage:r=>reply=r}]});return reply;}
 const employee={id:"e1",companyId:"a",role:"employee"};
 const data={notificationId:"67",recipient_id:"e1",recipient_company_id:"a",recipient_role:"employee",type:"job_assigned",title:"New Job Assigned",body:"Check your task.",url:"/employee/jobs/5"};
 const push=extra=>event("push",{data:{json:()=>({data:{...data,...extra}})}});
 return {employee,data,push,message,event,shown,opened,closed,cacheStore};
}
test("browser registration and delivery use one worker, explicit permission, and scoped revocation",()=>{
 const page=source("contexts/notification-context.tsx"),lib=source("lib/browser-push.ts");
 assert.doesNotMatch(page,/setupFCMRef|onMessage\(messaging|new Notification\(/);
 assert.match(page,/await Notification.requestPermission\(\)/);
 assert.match(lib,/if\(status!=="connecting"\)return status/);
 assert.match(lib,/serviceWorker.register\(SCRIPT,\{scope:SCOPE\}\)/);
 assert.match(lib,/method:"DELETE"/);
 assert.match(lib,/storedPushPrincipalMatches/);
 assert.match(source("lib/auth.ts"),/revokeBrowserPush\(pushPrincipal\(previousUser\)\)/);
});
test("push worker survives restart, rejects wrong tenants and duplicate/expired events, validates click URL",async()=>{
 const h=harness();assert.equal((await h.message("SMARTERP_PUSH_PREPARE",h.employee)).ok,true);
 await h.message("SMARTERP_PUSH_BIND",h.employee);
 await h.push({recipient_company_id:"b"});await h.push({recipient_id:"e2"});await h.push({recipient_role:"owner"});assert.equal(h.shown.length,0);
 await h.push({expires_at:"2000-01-01T00:00:00Z"});assert.equal(h.shown.length,0);
 await h.push({});await h.push({});assert.equal(h.shown.length,1);assert.equal(h.shown[0].title,"New Job Assigned");
 const restarted=harness(h.cacheStore);await restarted.push({});assert.equal(restarted.shown.length,0);
 await restarted.push({notificationId:"68",url:"/owner/../customer/profile"});assert.equal(restarted.shown.length,1);assert.equal(restarted.shown[0].options.data.url,"/employee/notifications");
 await restarted.event("notificationclick",{notification:{close(){},data:h.shown[0].options.data}});assert.deepEqual(restarted.opened,["https://erp.example.test/employee/jobs/5"]);
 await restarted.message("SMARTERP_PUSH_CLEAR",h.employee);await restarted.push({notificationId:"69"});assert.equal(restarted.shown.length,1);
 await restarted.event("notificationclick",{notification:{close(){},data:h.shown[0].options.data}});assert.equal(restarted.opened.length,1);
});
test("switching browser accounts clears prior identity before binding a new one",async()=>{
 const h=harness(),owner={id:"o2",companyId:"b",role:"owner"};
 await h.message("SMARTERP_PUSH_BIND",h.employee);assert.equal((await h.message("SMARTERP_PUSH_PREPARE",owner)).changed,true);
 await h.push({});assert.equal(h.shown.length,0);
 await h.message("SMARTERP_PUSH_BIND",owner);await h.push({recipient_id:"o2",recipient_company_id:"b",recipient_role:"owner",url:"/owner/attendance",notificationId:"70",title:"Employee Clocked In"});
 assert.equal(h.shown.length,1);assert.equal(h.shown[0].options.data.url,"/owner/attendance");
 assert.equal((await h.message("SMARTERP_PUSH_CLEAR",h.employee)).matched,false);
});
