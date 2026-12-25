import { apiClient } from "@/lib/apiClient"

export type BrowserPushStatus = "unsupported" | "permission_required" | "blocked" | "connecting" | "enabled" | "disabled" | "unavailable"
export type PushPrincipal = { id: string; companyId: string; role: string }
const SCOPE = "/firebase-push/"
const SCRIPT = "/firebase-messaging-sw.js"
const STAFF = new Set(["owner","admin","hr","employee"])
let current: {key:string; token:string; ready:boolean} | null = null
let queue: Promise<unknown> = Promise.resolve()
let epoch = 0

export function pushPrincipal(user: { id?: string | number; companyId?: string | number | null; company_id?: string | number | null; role?: string } | null | undefined): PushPrincipal | null {
  if (!user?.id || !STAFF.has(String(user.role))) return null
  const companyId=String(user.companyId ?? user.company_id ?? "")
  if (!companyId) return null
  return {id:String(user.id),companyId,role:String(user.role)}
}
const key = (principal: PushPrincipal) => principal.id+":"+principal.companyId
// Local profile is not authorization: it is a fail-closed cross-tab guard
// against reviving notifications after another tab logs out or switches accounts.
export function storedPushPrincipalMatches(principal:PushPrincipal):boolean{
  try{
    const profile=pushPrincipal(JSON.parse(localStorage.getItem("smarterp_user")||"null"))
    return !!profile&&profile.id===principal.id&&profile.companyId===principal.companyId&&profile.role===principal.role
  }catch{return false}
}
const preference = (principal: PushPrincipal) => "smarterp:browser-push-disabled:"+key(principal)
export function browserPushStatus(principal: PushPrincipal | null): BrowserPushStatus {
  if (!principal || typeof window==="undefined" || !window.isSecureContext || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return "unsupported"
  try {if(localStorage.getItem(preference(principal))==="1")return "disabled"}catch{}
  if(Notification.permission==="denied")return "blocked"
  return Notification.permission==="granted" ? "connecting":"permission_required"
}
function serialize<T>(fn:()=>Promise<T>):Promise<T>{
  const next=queue.then(fn,fn);queue=next.catch(()=>{});return next
}
async function activeWorker(reg:ServiceWorkerRegistration):Promise<ServiceWorker>{
  if(reg.active)return reg.active
  const waiting=reg.installing||reg.waiting
  if(!waiting)throw new Error("Push worker unavailable")
  const worker:ServiceWorker=waiting
  await new Promise<void>((resolve,reject)=>{
    const timer=setTimeout(()=>{worker.removeEventListener("statechange",change);reject(new Error("Push worker activation timed out"))},8000)
    function change(){if(worker.state==="activated"||worker.state==="redundant"){clearTimeout(timer);worker.removeEventListener("statechange",change);worker.state==="activated"?resolve():reject(new Error("Push worker unavailable"))}}
    worker.addEventListener("statechange",change);change()
  })
  return reg.active||worker
}
export async function sendPushWorkerMessage(reg:ServiceWorkerRegistration,message:Record<string,unknown>):Promise<{ok:boolean;changed?:boolean;matched?:boolean}>{
  const worker=await activeWorker(reg)
  return new Promise((resolve,reject)=>{
    const channel=new MessageChannel()
    const timeout=setTimeout(()=>{channel.port1.close();reject(new Error("Push worker did not confirm"))},3500)
    channel.port1.onmessage=(event)=>{clearTimeout(timeout);channel.port1.close();resolve(event.data||{ok:false})}
    worker.postMessage(message,[channel.port2])
  })
}

// Register only after explicit browser permission. A dedicated service worker
// scope preserves the existing root offline/PWA service worker.
export function registerBrowserPush(principal:PushPrincipal,isCurrent:()=>boolean):Promise<BrowserPushStatus>{
  const generation=epoch
  const stillCurrent=()=>isCurrent()&&storedPushPrincipalMatches(principal)
  return serialize(async()=>{
    if(!stillCurrent()||generation!==epoch)return "unsupported"
    const status=browserPushStatus(principal)
    if(status!=="connecting")return status
    if(current?.key===key(principal)){
      try{
        const registration=await navigator.serviceWorker.getRegistration(SCOPE)
        if(registration&&new URL(registration.scope).pathname===SCOPE){
          const check=await sendPushWorkerMessage(registration,{type:"SMARTERP_PUSH_STATUS",principal})
          if(check.ok&&check.matched&&current?.ready)return "enabled"
        }
      }catch{}
      current=null
    }
    try{
      const {messaging,VAPID_KEY}=await import("@/lib/firebase")
      if(!messaging||!VAPID_KEY)return "unavailable"
      const {getToken,deleteToken,isSupported}=await import("@firebase/messaging")
      if(!(await isSupported())||!stillCurrent()||generation!==epoch)return "unsupported"
      const reg=await navigator.serviceWorker.register(SCRIPT,{scope:SCOPE})
      // A previous account on this Chrome profile must not receive new activity
      // from the currently signed-in account. Worker confirms prior binding.
      const prepared=await sendPushWorkerMessage(reg,{type:"SMARTERP_PUSH_PREPARE",principal})
      if(!prepared.ok)return "unavailable"
      if(prepared.changed){current=null;await deleteToken(messaging).catch(()=>false)}
      if(!stillCurrent()||generation!==epoch)return "unsupported"
      let token=await getToken(messaging,{vapidKey:VAPID_KEY,serviceWorkerRegistration:reg})
      if(!token||!stillCurrent()||generation!==epoch)return "unavailable"
      const bindDevice=async(fcmToken:string)=>{const response=await apiClient<{ok:boolean;pushConfigured?:boolean}>("/api/notifications/devices",{method:"POST",body:JSON.stringify({fcmToken,deviceType:"web"}),timeoutMs:8000},0);if(!response?.ok)throw new Error("Device registration not confirmed");return response.pushConfigured===true}
      let ready=false
      try{ready=await bindDevice(token)}catch(error:any){
        if(error?.status!==409||!stillCurrent()||generation!==epoch)throw error
        // A stale device from an old login must be rotated, not reassigned.
        await deleteToken(messaging)
        token=await getToken(messaging,{vapidKey:VAPID_KEY,serviceWorkerRegistration:reg})
        if(!token||!stillCurrent()||generation!==epoch)return "unavailable"
        ready=await bindDevice(token)
      }
      if(!stillCurrent()||generation!==epoch)return "unavailable"
      const bound=await sendPushWorkerMessage(reg,{type:"SMARTERP_PUSH_BIND",principal})
      if(!bound.ok||!stillCurrent()||generation!==epoch)return "unavailable"
      current={key:key(principal),token,ready}
      return ready?"enabled":"unavailable"
    }catch{return "unavailable"}
  })
}

export function allowBrowserPush(principal:PushPrincipal){
  try{localStorage.removeItem(preference(principal))}catch{}
}

// Clear the worker binding before sign-out; attempt server revocation and
// unsubscribe without ever logging an FCM token. Old/stale session messages
// are checked by the worker even if revocation is temporarily unavailable.
export async function revokeBrowserPush(principal:PushPrincipal|null,disable=false):Promise<void>{
  epoch++
  if(!principal||typeof window==="undefined"||!("serviceWorker" in navigator))return
  if(disable){try{localStorage.setItem(preference(principal),"1")}catch{}}
  const previous=current?.key===key(principal)?current:null
  if(previous)current=null
  let matched=false
  try{
    const reg=await navigator.serviceWorker.getRegistration(SCOPE)
    if(reg&&new URL(reg.scope).pathname===SCOPE){
      const result=await sendPushWorkerMessage(reg,{type:"SMARTERP_PUSH_CLEAR",principal})
      matched=Boolean(result.ok&&result.matched)
    }
  }catch{}
  if(previous){
    await apiClient("/api/notifications/devices",{method:"DELETE",body:JSON.stringify({fcmToken:previous.token}),timeoutMs:2500},0).catch(()=>{})
  }
  if(matched||previous){
    try{
      const {messaging}=await import("@/lib/firebase")
      const {deleteToken}=await import("@firebase/messaging")
      if(messaging)await deleteToken(messaging)
    }catch{}
  }
}
