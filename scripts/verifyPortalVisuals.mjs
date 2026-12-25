
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
// Read-only synthetic visual check. Run only after a loopback-configured Next build.
// This tests rendered layouts, not production authentication or API correctness.
if(!process.argv.includes('--disposable'))throw Error('Pass --disposable to use synthetic visual fixtures only.');
const root=process.cwd(),out=await fs.mkdtemp(path.join(os.tmpdir(),'smarterp-portal-visual-'));
console.log('VISUAL_OUTPUT='+out);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const appRoles=['owner','hr','employee','customer','superadmin'];
const profiles=Object.fromEntries(appRoles.map((r,i)=>[r,{id:100+i,userId:100+i,company_id:r==='superadmin'?null:1,companyId:r==='superadmin'?null:1,customer_id:r==='customer'?103:undefined,role:r==='superadmin'?'super_admin':r,name:['Aarav Mehta','Meera Nair','Arjun Rao','Ananya Patel','Platform Admin'][i],email:r+'@example.test',company_name:'Aster Industrial Services',position:'Field Technician',is_active:true}]));
const jwt=(p)=>[Buffer.from(JSON.stringify({typ:'JWT',alg:'HS256'})).toString('base64url'),Buffer.from(JSON.stringify({sub:String(p.id),id:p.id,role:p.role,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'),'syntheticFixtureOnly'].join('.');
const now=new Date().toISOString();
const fixtureJobs=[{id:15,title:'Spindle inspection and service',status:'in_progress',employee_status:'accepted',progress:65,scheduled_at:now,created_at:now,assigned_to:'102',priority:'high',description:'Inspect spindle assembly'},{id:16,title:'PM inspection',status:'completed',progress:100,completed_at:now,created_at:now,assigned_to:'102',priority:'normal'}];
const groups=Object.fromEntries(['unassignedJobs','priorityJobs','lowStock','overdueInvoices'].map((k,i)=>[k,{count:i+1,records:[{id:'15',title:['Installation request','Spindle inspection','Bearing 6205','Invoice INV-120'][i]}]}]));
const series=Array.from({length:12},(_,i)=>({date:'2026-12-'+String(i+10).padStart(2,'0'),count:(i*7)%19+2}));
const srv=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1:3999'),p=u.pathname;
 const role=(req.headers.cookie||'').match(/fixture_role=([a-z]+)/)?.[1];const user=profiles[role];
 const headers={'Access-Control-Allow-Origin':'http://127.0.0.1:3001','Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':req.headers['access-control-request-headers']||'Content-Type,Authorization','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Cache-Control':'no-store'};
 const json=(data,status=200)=>{res.writeHead(status,{...headers,'Content-Type':'application/json'});res.end(JSON.stringify(data))};
 if(req.method==='OPTIONS'){res.writeHead(204,headers);return res.end()}
 if(p==='/api/health'||p==='/health')return json({status:'ok',database:'connected'});
 if(p==='/api/customer/auth/csrf')return json({csrfToken:'synthetic-fixture-csrf'});
 if(!user)return json({error:'Fixture identity unavailable'},401);
 if(p==='/api/auth/refresh')return json({success:true,user,accessToken:jwt(user),refreshToken:'test-only-'+role});
 if(p==='/api/auth/me')return json(user);
 if(p==='/api/admin/access')return json({authorized:role==='superadmin'},role==='superadmin'?200:403);
 if(req.method!=='GET')return json({message:'Read-only visual fixture; writes disabled'},405);
 if(p==='/api/customer/profile')return role==='customer'?json(user):json({message:'Not customer'},401);
 if(p==='/api/customer/jobs')return json({success:true,data:{jobs:fixtureJobs,total:2}});
 if(p==='/api/customer/notifications')return json({success:true,data:[]});
 if(p==='/api/customer/notifications/unread-count')return json({success:true,count:0});
 if(p==='/api/settings/profile')return json({user});
 if(p==='/api/settings/company'||p==='/api/settings/company-info')return json({name:'Aster Industrial Services',legal_name:'Aster Industrial Services'});
 if(p==='/api/dashboard/owner/metrics')return json({activeJobs:12,activeEmployees:28,todayAttendance:24,budgetUtilization:'62',totalBudget:120000,totalSpent:74400,activeProjects:[]});
 if(p==='/api/dashboard/owner/recent-activity')return json([{id:1,type:'job',title:'Job updated',message:'Spindle inspection underway',priority:'normal',created_at:now}]);
 if(p==='/api/dashboard/owner/action-center')return json({groups,checkedAt:now});
 if(p==='/api/work-requests')return json({requests:[]});
 if(p==='/api/finance/summary')return json({success:true,summary:{total_invoiced:84000,total_paid:60000,total_outstanding:24000,paid_count:8,pending_count:3,overdue_count:1,overdue_amount:4000}});
 if(p==='/api/ai/credits')return json({creditsRemaining:220,monthlyAllocation:500,planTier:'starter'});
 if(p==='/api/hr/analytics')return json({analytics:{totalHeadcount:28,presentToday:24,lateToday:2,pendingRequests:2,activeRecruitment:4,assignedAssets:12}});
 if(p==='/api/hr/requests')return json({requests:[{id:1,employee_name:'Kiran Sharma',request_type:'leave',details:{reason:'Personal leave'}},{id:2,employee_name:'Nisha Iyer',request_type:'attendance_correction',details:{reason:'Shift correction'}}]});
 if(p==='/api/attendance/today')return json({check_in_time:null,check_out_time:null,working_hours:0,is_late:false,status:'pending'});
 if(p==='/api/attendance/history')return json([{date:now,working_hours:7.5}]);
 if(p==='/api/material-requests')return json([{id:1,status:'pending'}]);
 if(p==='/api/jobs')return json(fixtureJobs);
 if(p==='/api/subscription/status')return json({success:true,plan:{id:'starter',name:'Starter'},status:'active',is_on_trial:false,subscription_status:'active',features:{},limits:{}});
 if(p==='/api/admin/dashboard')return json({stats:{totalCompanies:32,totalUsers:184,activeSubscriptions:24,trialUsers:8,recentActivity24h:15,activeUsers30d:120,companyGrowthMoM:8.5,userGrowthMoM:12.4},charts:{companyGrowth:series,userGrowth:series,subscriptionDistribution:[{name:'Starter',value:12},{name:'Professional',value:9},{name:'Enterprise',value:3}]},pulse:[]});
 if(p==='/api/v1/superadmin/security/dashboard')return json({success:true,stats:{healthStatus:{threatLevel:'NORMAL'}}});
 if(p==='/api/notifications/sse'){res.writeHead(200,{...headers,'Content-Type':'text/event-stream'});res.end('event: connected\ndata: {}\n\n');return;}
 // Unimplemented integrations are unavailable in this read-only fixture.
 return json([],200);
});
const listen=(s,port)=>new Promise((resolve,reject)=>s.once('error',reject).listen(port,'127.0.0.1',resolve));
let front,chrome,ws;const contexts=[];let nextId=0;const pending=new Map();
const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const id=++nextId;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));setTimeout(()=>{if(pending.delete(id))reject(new Error('CDP timeout '+method))},18000).unref()});
async function evaluate(s,expression){const resp=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},s);if(resp.exceptionDetails)throw Error('Browser evaluation exception');return resp.result?.value}
async function until(fn,label,ms=30000){let last;for(let start=Date.now();Date.now()-start<ms;){try{last=await fn();if(last)return last}catch(e){last=e.message}await wait(350)}throw Error(label+' did not become ready: '+JSON.stringify(last))}
try{
 await listen(srv,3999);
 const portCheck=http.createServer();await listen(portCheck,3001);await new Promise(resolve=>portCheck.close(resolve));
 const env={...process.env,NEXT_PUBLIC_APP_ENV:'development',NEXT_PUBLIC_API_URL:'http://127.0.0.1:3999',NEXT_PUBLIC_RAZORPAY_KEY_ID:'rzp_test_fixture',NEXT_PUBLIC_SENTRY_DSN:'',SENTRY_DSN:'',NEXT_TELEMETRY_DISABLED:'1'};
 for(const key of Object.keys(env))if(/^NEXT_PUBLIC_FIREBASE_|^NEXT_PUBLIC_VAPID_KEY$|^SENTRY_AUTH_TOKEN$/.test(key))env[key]='';
 front=spawn(process.execPath,[path.join(root,'node_modules/next/dist/bin/next'),'start','-H','127.0.0.1','-p','3001'],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe']});
 front.stdout.on('data',d=>process.stdout.write(d)); front.stderr.on('data',d=>process.stderr.write(d.toString().slice(0,1000)));
 await until(async()=>{const r=await fetch('http://127.0.0.1:3001/');return r.ok&&front.exitCode===null},'Next server');
 const exe=process.env.SMARTERP_VISUAL_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',profileDir=path.join(out,'isolated-chrome-profile');
 chrome=spawn(exe,['--headless=new','--disable-gpu','--disable-background-networking','--no-first-run','--no-default-browser-check','--disable-extensions','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profileDir,'about:blank'],{windowsHide:true,stdio:'ignore'});
 const port=await until(async()=>Number((await fs.readFile(path.join(profileDir,'DevToolsActivePort'),'utf8')).split('\n')[0]),'Chrome devtools');
 const info=await (await fetch('http://127.0.0.1:'+port+'/json/version')).json();
 ws=new WebSocket(info.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true})});
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){let p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result)}});
 const results=[];
 for(const role of appRoles){
  const {browserContextId}=await send('Target.createBrowserContext');contexts.push(browserContextId);
  const {targetId}=await send('Target.createTarget',{url:'about:blank',browserContextId});
  const {sessionId:s}=await send('Target.attachToTarget',{targetId,flatten:true});
  await send('Page.enable',{},s);await send('Network.enable',{},s);await send('Runtime.enable',{},s);
  await send('Network.setBlockedURLs',{urls:['https://*']},s);
  await send('Network.setCookie',{name:'fixture_role',value:role,url:'http://127.0.0.1:3999',httpOnly:true,sameSite:'Lax'},s);
  const user=profiles[role],key=role==='superadmin'?'smarterp_admin_user':'smarterp_user';
  const seed='if (location.origin==="http://127.0.0.1:3001"){ localStorage.setItem("theme","light");localStorage.setItem("cookie_consent","rejected");localStorage.setItem("smarterp_onboarding_completed","true");sessionStorage.setItem('+JSON.stringify("smarterp:notification-prompt-dismissed:"+user.id+":"+(user.companyId??""))+',"1");'+(role==='customer'?'': 'localStorage.setItem('+JSON.stringify(key)+','+JSON.stringify(JSON.stringify(user))+');')+'}';
  await send('Page.addScriptToEvaluateOnNewDocument',{source:seed},s);
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false},s);
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'},{name:'prefers-reduced-motion',value:'no-preference'}]},s);
  const route=role==='customer'?'/customer/dashboard':'/'+role;
  await send('Page.navigate',{url:'http://127.0.0.1:3001'+route},s);
  try {
   await until(()=>evaluate(s,'!!document.querySelector("[data-art='+role+']") && !!document.querySelector(".erp-hero h1") && document.querySelector(".erp-hero h1").getBoundingClientRect().width>0'),role+' desktop',35000);
   await wait(1600);
   const inspect=()=>evaluate(s,'(()=>{let h=document.querySelector(".erp-hero"),a=document.querySelector(".erp-hero-art"),r=h.getBoundingClientRect(),controls=[...h.querySelectorAll("button,a")].filter(e=>e.getBoundingClientRect().width>0);return {pathname:location.pathname,title:h.querySelector("h1").textContent.trim(),width:innerWidth,heroWidth:Math.round(r.width),heroHeight:Math.round(r.height),heroScroll:h.scrollWidth,heroClient:h.clientWidth,art:getComputedStyle(a).display,navCurrent:document.querySelectorAll("[aria-current=page]").length,metricCount:document.querySelectorAll(".erp-metric").length,controls:controls.map(e=>({label:e.textContent.trim(),width:Math.round(e.getBoundingClientRect().width),height:Math.round(e.getBoundingClientRect().height),within:e.getBoundingClientRect().right<=r.right+2})),bodyScroll:document.documentElement.scrollWidth,animation:getComputedStyle(a.firstElementChild).animationName}})()');
   const desktop=await inspect();assert.equal(desktop.pathname,route);assert.equal(desktop.art,'grid');assert.ok(desktop.metricCount>=4,'No metric grid: '+JSON.stringify(desktop));assert.ok(desktop.heroScroll<=desktop.heroClient+2,'Hero overflow '+JSON.stringify(desktop));assert.ok(desktop.controls.every(x=>x.within),'Desktop actions overflow');
   const shot=await send('Page.captureScreenshot',{format:'png',fromSurface:true},s);await fs.writeFile(path.join(out,role+'-desktop.png'),Buffer.from(shot.data,'base64'));
   await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true},s);await wait(500);
   const mobile=await inspect();assert.equal(mobile.art,'grid');assert.ok(mobile.heroScroll<=mobile.heroClient+2,'Mobile hero overflow '+JSON.stringify(mobile));assert.ok(mobile.controls.every(x=>x.within),'Mobile actions overflow '+JSON.stringify(mobile));assert.ok(mobile.bodyScroll<=392,'Mobile page horizontal overflow');
   const shot2=await send('Page.captureScreenshot',{format:'png',fromSurface:true},s);await fs.writeFile(path.join(out,role+'-mobile.png'),Buffer.from(shot2.data,'base64'));
   await send('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false},s);
   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'},{name:'prefers-reduced-motion',value:'reduce'}]},s);await wait(150);
   const reduced=await inspect();assert.equal(reduced.animation,'none');
   results.push({role,desktop,mobile,reduced:reduced.animation,passed:true});console.log('PASS '+role+' '+JSON.stringify({desktop:desktop.heroWidth,mobile:mobile.heroWidth,metrics:desktop.metricCount,reduced:reduced.animation}));
  }catch(e){
   const body=await evaluate(s,'({pathname:location.pathname,body:document.body.innerText.slice(0,900)})').catch(()=>null);
   const shot=await send('Page.captureScreenshot',{format:'png',fromSurface:true},s).catch(()=>null);
   if(shot)await fs.writeFile(path.join(out,role+'-failure.png'),Buffer.from(shot.data,'base64'));
   console.log('FAIL '+role+' '+e.message+' '+JSON.stringify(body));results.push({role,passed:false,error:e.message,body});
  }finally{await send('Target.disposeBrowserContext',{browserContextId}).catch(()=>{});contexts.pop()}
 }
 await fs.writeFile(path.join(out,'results.json'),JSON.stringify(results,null,2));if(results.some(x=>!x.passed))process.exitCode=1;
}finally{
 for(const browserContextId of contexts)await send('Target.disposeBrowserContext',{browserContextId}).catch(()=>{});
 if(ws?.readyState===1){await send('Browser.close').catch(()=>{});ws.close()}
 if(chrome&&!chrome.killed)chrome.kill();if(front&&!front.killed)front.kill();srv.closeAllConnections();srv.close();
}
