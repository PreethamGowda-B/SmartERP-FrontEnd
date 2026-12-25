"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiClient } from "@/lib/apiClient"
import { Banknote, RefreshCw, ShieldCheck, AlertTriangle } from "lucide-react"

export type CostSummary = {
 job_id:string; title:string; job_status:string; invoice_id:string|null; invoice_number:string|null; invoice_status:string|null;
 invoiced_subtotal:string|null; amount_due:string|null; material_cost:string; labor:string;travel:string;overhead:string;other:string;
 recorded_total_cost:string; recorded_contribution:string|null; reviewed_contribution:string|null; material_cost_missing:number; open_reservations:number;
 entry_count:number; status:"reviewed"|"review_stale"|"unreviewed"; eligible_for_review:boolean; blockers:string[]; snapshot:string;
 reviewed_at:string|null;review_reference:string|null
}
export function costMoney(value:string|null|undefined){
 if(value==null)return "Not available"
 const m=/^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(value)
 if(!m)return "Needs reconciliation"
 return (m[1]?"-":"")+"₹"+BigInt(m[2]).toLocaleString("en-IN")+"."+(m[3]||"").padEnd(2,"0")
}
type Entry={id:string;category:string;entry_type:"cost"|"reversal";amount:string;incurred_on:string;evidence_reference:string;description:string;reverses_id:string|null;reversed:boolean;recorded_at:string}
type Data={summary:CostSummary;entries:Entry[]}
type Intent={path:string;body:Record<string,string|boolean>;label:string}
const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10)
const categories=["labor","travel","overhead","other"] as const

export function JobActualCostPanel({jobId,refreshVersion=0}:{jobId:string;refreshVersion?:number}){
 const base="/api/jobs/"+encodeURIComponent(jobId)+"/actual-costs"
 const [data,setData]=useState<Data|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false)
 const [loadedVersion,setLoadedVersion]=useState<number|null>(null)
 const [error,setError]=useState(""),[notice,setNotice]=useState(""),[pending,setPending]=useState<Intent|null>(null)
 const [category,setCategory]=useState<string>("labor"),[amount,setAmount]=useState(""),[incurred,setIncurred]=useState(today),[evidence,setEvidence]=useState(""),[description,setDescription]=useState("")
 const [reverse,setReverse]=useState<Entry|null>(null),[reason,setReason]=useState(""),[correction,setCorrection]=useState("")
 const [reviewRef,setReviewRef]=useState(""),[confirm,setConfirm]=useState(false)
 const flight=useRef(false),seq=useRef(0),latestVersion=useRef(refreshVersion)
 latestVersion.current=refreshVersion
 const refresh=useCallback(async()=>{
  const n=++seq.current,version=latestVersion.current;setLoading(true)
  try{const r=await apiClient<Data>(base,{skipCache:true} as RequestInit);if(n===seq.current){setData(r);setLoadedVersion(version);setError("")}}
  catch(e:any){if(n===seq.current){setData(null);setError(e?.message||"Cost records unavailable.")}}
  finally{if(n===seq.current)setLoading(false)}
 },[base])
 useEffect(()=>{setConfirm(false);void refresh();return()=>{seq.current++}},[refresh,refreshVersion])
 async function execute(intent:Intent){
  if(flight.current)return
  flight.current=true;setBusy(true);setPending(intent);setError("");setNotice("")
  try{await apiClient(intent.path,{method:"POST",body:JSON.stringify(intent.body)});setPending(null);setAmount("");setEvidence("");setDescription("");setReverse(null);setReason("");setCorrection("");setConfirm(false);setReviewRef("");setNotice(intent.label+" recorded.");await refresh()}
  catch(e:any){setError((e?.message||"Request could not be confirmed.")+" Refresh or retry the same request.")}
  finally{flight.current=false;setBusy(false)}
 }
 const current=loadedVersion===refreshVersion&&!loading
 const s=current?data?.summary:undefined,disabled=busy||!!pending||!current
 return <Card className="border-border/70 shadow-xs">
  <CardHeader className="pb-3"><div className="flex justify-between items-start gap-3">
   <div><CardTitle className="text-sm font-bold flex items-center gap-2"><Banknote className="h-4 w-4 text-primary"/> Actual job costing</CardTitle><CardDescription className="mt-1 text-xs">Internal owner/admin records only. Enter supported costs, not customer billable rates or estimates.</CardDescription></div>
   <Button variant="outline" size="icon" aria-label="Refresh actual costs" onClick={()=>void refresh()} disabled={loading||busy}><RefreshCw className={"h-4 w-4 "+(loading?"animate-spin":"")}/></Button>
  </div></CardHeader>
  <CardContent className="space-y-4">
   {error&&<div role="alert" className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"><AlertTriangle className="h-4 w-4 shrink-0"/>{error}</div>}
   {notice&&<p role="status" className="text-xs text-emerald-700">{notice}</p>}
   {pending&&<div className="rounded-lg border p-3 text-xs flex flex-wrap gap-2 items-center"><span className="flex-1">Previous request not confirmed. Retry the same ID to avoid double counting.</span><Button size="sm" disabled={busy} onClick={()=>void execute(pending)}>Retry same request</Button><Button variant="outline" size="sm" disabled={busy||loading} onClick={()=>{setPending(null);setConfirm(false);void refresh()}}>Dismiss &amp; refresh</Button></div>}
   {!s&&!error&&<p className="text-xs text-muted-foreground">Refreshing actual job costs...</p>}
   {s&&<>
    <div className="grid gap-2 sm:grid-cols-3">
     <div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Issued subtotal (excl. GST)</p><p className="font-bold text-lg">{costMoney(s.invoiced_subtotal)}</p></div>
     <div className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Recorded total cost</p><p className="font-bold text-lg">{costMoney(s.recorded_total_cost)}</p></div>
     <div className="rounded-xl border p-3"><p className="text-xs text-muted-foreground">Reviewed job contribution</p><p className="font-bold text-lg">{s.reviewed_contribution===null?"Not reviewed":costMoney(s.reviewed_contribution)}</p><p className="text-[10px] text-muted-foreground">Not company net profit or cash flow</p></div>
    </div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{(["material_cost",...categories] as const).map(k=><div key={k} className="border rounded-lg p-2"><p className="capitalize text-xs text-muted-foreground">{k==="material_cost"?"Materials":k}</p><p className="text-sm font-semibold">{costMoney(s[k])}</p></div>)}</div>
    <p className="text-xs text-muted-foreground">Recorded costs only; zero may mean not entered. Material costs come from settled stock allocations. Do not enter materials a second time here.</p>
    {s.recorded_contribution!==null&&s.status!=="reviewed"&&<p className="text-xs text-amber-700">Provisional subtotal less recorded costs: {costMoney(s.recorded_contribution)}. May overstate contribution while costs are missing.</p>}
    {s.blockers.length>0&&<ul className="text-xs text-amber-700 list-disc pl-5">{s.blockers.map(b=><li key={b}>{b}</li>)}</ul>}
    {s.status==="review_stale"&&<p className="text-xs text-amber-700">An earlier review is stale because the cost or invoice snapshot changed, or a blocker exists.</p>}
    <form className="rounded-xl border p-3 space-y-3" onSubmit={e=>{e.preventDefault();if(disabled)return;void execute({path:base,body:{request_id:crypto.randomUUID(),category,amount,incurred_on:incurred,evidence_reference:evidence.trim(),description:description.trim()},label:"Actual cost"})}}>
     <p className="text-sm font-semibold">Record supported cost</p>
     <div className="grid gap-2 sm:grid-cols-3">
      <label className="text-xs">Category<select className="block w-full mt-1 rounded-md border bg-background p-2 text-sm" value={category} onChange={e=>setCategory(e.target.value)} disabled={disabled}>{categories.map(k=><option key={k} value={k}>{k==="labor"?"Labor":k[0].toUpperCase()+k.slice(1)}</option>)}</select></label>
      <label className="text-xs">Actual amount (INR)<Input className="mt-1" type="number" min="0.01" max="999999999.99" step="0.01" required value={amount} onChange={e=>setAmount(e.target.value)} disabled={disabled}/></label>
      <label className="text-xs">Incurred date<Input className="mt-1" type="date" min="1900-01-01" max={today()} required value={incurred} onChange={e=>setIncurred(e.target.value)} disabled={disabled}/></label>
     </div>
     <label className="block text-xs">Evidence (payroll allocation, receipt, vendor or overhead reference)<Input className="mt-1" required minLength={3} maxLength={250} value={evidence} onChange={e=>setEvidence(e.target.value)} disabled={disabled}/></label>
     <label className="block text-xs">Description<Input className="mt-1" required minLength={3} maxLength={500} value={description} onChange={e=>setDescription(e.target.value)} disabled={disabled}/></label>
     <Button size="sm" type="submit" disabled={disabled}>Record actual cost</Button>
    </form>
    <div className="space-y-2"><p className="text-sm font-semibold">Cost history ({s.entry_count})</p>{!data!.entries.length&&<p className="text-xs text-muted-foreground">No non-material costs recorded.</p>}
     {s.entry_count>data!.entries.length&&<p className="text-xs text-muted-foreground">Showing latest 500 entries; totals include every entry.</p>}
     {data!.entries.map(e=><div className="border rounded-lg p-3 space-y-2" key={e.id}><div className="flex justify-between gap-2"><div><p className="text-sm font-semibold capitalize">{e.category} · {e.entry_type==="reversal"?"Reversal":e.reversed?"Reversed":"Actual cost"}</p><p className="text-xs text-muted-foreground">{e.incurred_on} · {e.description}</p><p className="text-xs">Evidence: {e.evidence_reference}</p></div><div className="text-right"><p className="font-semibold text-sm">{e.entry_type==="reversal"?"−":""}{costMoney(e.amount)}</p>{e.entry_type==="cost"&&!e.reversed&&<Button variant="outline" size="sm" className="mt-1" disabled={disabled} onClick={()=>{setReverse(e);setCorrection("");setReason("")}}>Reverse</Button>}</div></div>
     {reverse?.id===e.id&&<form className="space-y-2 border-t pt-2" onSubmit={v=>{v.preventDefault();if(disabled)return;void execute({path:base+"/"+e.id+"/reverse",body:{request_id:crypto.randomUUID(),evidence_reference:correction.trim(),description:reason.trim()},label:"Cost reversal"})}}>
      <p className="text-xs">Reverse the full original cost. The original entry remains visible; record a new cost if correction is needed.</p>
      <Input aria-label="Correction evidence" placeholder="Correction evidence reference" required minLength={3} maxLength={250} value={correction} onChange={v=>setCorrection(v.target.value)} disabled={disabled}/>
      <Input aria-label="Correction reason" placeholder="Correction reason" required minLength={8} maxLength={500} value={reason} onChange={v=>setReason(v.target.value)} disabled={disabled}/>
      <div className="flex gap-2"><Button type="submit" size="sm" disabled={disabled}>Confirm reversal</Button><Button type="button" variant="outline" size="sm" onClick={()=>setReverse(null)} disabled={disabled}>Cancel</Button></div>
     </form>}</div>)}
    </div>
    {s.status==="reviewed"?<div className="rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-900 p-3 text-xs flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0"/><div>Owner-reviewed contribution for the current snapshot.<br/>Evidence: {s.review_reference}</div></div>:s.eligible_for_review&&<form className="rounded-xl border p-3 space-y-2" onSubmit={e=>{e.preventDefault();if(disabled||!confirm)return;void execute({path:base+"/review",body:{request_id:crypto.randomUUID(),snapshot:s.snapshot,review_reference:reviewRef.trim(),confirm_all_costs:true},label:"Cost review"})}}>
     <p className="text-sm font-semibold">Review contribution</p>
     <p className="text-xs text-muted-foreground">Confirm material, labor, travel, overhead and other actual costs, including categories with genuinely zero cost. This is an owner attestation, not audited net profit.</p>
     <Input placeholder="Review evidence / reconciliation reference" aria-label="Review evidence" required minLength={8} maxLength={500} value={reviewRef} onChange={e=>setReviewRef(e.target.value)} disabled={disabled}/>
     <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)} disabled={disabled}/><span>All actual job costs are recorded and reconciled, including zero or non-applicable categories.</span></label>
     <Button type="submit" size="sm" disabled={disabled||!confirm}>Record cost review</Button>
    </form>}
   </>}
  </CardContent>
 </Card>
}
