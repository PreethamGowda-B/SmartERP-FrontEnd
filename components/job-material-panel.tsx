"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Package, RefreshCw, AlertTriangle } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiClient } from "@/lib/apiClient"

type Allocation = {
  id: string; item_name: string; unit: string; reserved_quantity: string; consumed_quantity: string | null;
  actual_cost: string | null; cost_reference: string | null; state: "reserved" | "settled"
}
type Stock = { id: number; name: string; unit: string; quantity: string; reserved_quantity: string; available_quantity: string }
type Data = {
  allocations: Allocation[]; items: Stock[]; canReserve: boolean; quantityScale?: number;
  requests: {id:number;item_name:string;quantity:string;unit:string|null;status:string;purchase_status:string|null}[];
  summary: {allocation_count: number; open_count: number; missing_cost_count: number; consumed_count: number; recorded_material_cost: string|null};
  invoice: {invoice_number: string; subtotal: string; status: string}|null
}
type Pending = { path: string; body: Record<string, string|null>; label: string }
const money = (value: string|number) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Number(value))

export function JobMaterialPanel({jobId,onRecordsChanged,refreshVersion=0}: {jobId: string; onRecordsChanged?:()=>void; refreshVersion?:number}) {
  const [data,setData]=useState<Data|null>(null)
  const [search,setSearch]=useState("")
  const [item,setItem]=useState("")
  const [quantity,setQuantity]=useState("")
  const [selected,setSelected]=useState<Allocation|null>(null)
  const [costOnly,setCostOnly]=useState(false)
  const [consumed,setConsumed]=useState("")
  const [cost,setCost]=useState("")
  const [reference,setReference]=useState("")
  const [loading,setLoading]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState("")
  const [pending,setPending]=useState<Pending|null>(null)
  const [notice,setNotice]=useState("")
  const inFlight=useRef(false)
  const generation=useRef(0)
  const base="/api/jobs/"+encodeURIComponent(jobId)+"/materials"
  const refresh=useCallback(async(term:string)=>{
    const seq=++generation.current
    setLoading(true)
    try {
      const res=await apiClient<Data>(base+"?search="+encodeURIComponent(term),{skipCache:true} as RequestInit)
      if(seq===generation.current){setData(res);setError("")}
    } catch(e:any){
      if(seq===generation.current){setData(null);setError(e?.message||"Material records are unavailable.")}
    } finally {if(seq===generation.current)setLoading(false)}
  },[base])
  useEffect(()=>{const timer=setTimeout(()=>{void refresh(search)},250);return()=>{clearTimeout(timer);generation.current++}},[search,refresh,refreshVersion])
  const execute=async(action:Pending)=>{
    if(inFlight.current)return
    inFlight.current=true;setBusy(true);setPending(action);setError("");setNotice("")
    try {
      await apiClient(action.path,{method:"POST",body:JSON.stringify(action.body)})
      setPending(null);setSelected(null);setQuantity("");setItem("");setConsumed("");setCost("");setReference("")
      setNotice(action.label+" recorded.")
      onRecordsChanged?.()
      await refresh(search)
    }catch(e:any){
      // A network error may follow a committed write; refresh dependent costing too.
      onRecordsChanged?.()
      setError((e?.message||"Operation could not be confirmed.")+" Refresh to check the record, or retry the same request.")
    }finally{inFlight.current=false;setBusy(false)}
  }
  const selectedStock=data?.items.find(s=>String(s.id)===item)
  const quantityScale=typeof data?.quantityScale==="number"&&Number.isInteger(data.quantityScale)?Math.min(3,Math.max(0,data.quantityScale)):0
  const quantityStep=10**(-quantityScale)
  const moneyKnown=data?.summary.recorded_material_cost!=null
  const canCompare=!!data?.invoice&&moneyKnown&&data.summary.consumed_count>0&&data.summary.missing_cost_count===0&&data.summary.open_count===0
  return <Card className="border-border/70 shadow-xs">
    <CardHeader className="pb-3">
      <div className="flex items-start justify-between gap-3">
        <div><CardTitle className="text-sm font-bold flex items-center gap-2"><Package className="h-4 w-4 text-primary"/> Job materials &amp; cost control</CardTitle>
        <CardDescription className="mt-1 text-xs">Set stock aside for this job, then record only the quantity physically consumed. Unused stock becomes available again.</CardDescription></div>
        <Button variant="outline" size="icon" aria-label="Refresh material records" disabled={loading||busy} onClick={()=>{onRecordsChanged?.();void refresh(search)}}><RefreshCw className={"h-4 w-4 "+(loading?"animate-spin":"")}/></Button>
      </div>
    </CardHeader>
    <CardContent className="space-y-4">
      {error&&<div role="alert" className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"><AlertTriangle className="h-4 w-4 shrink-0"/><span>{error}</span></div>}
      {notice&&<p role="status" className="text-xs text-emerald-700">{notice}</p>}
      {pending&&<div className="flex flex-wrap items-center gap-2 border rounded-lg p-3 text-xs">
        <span className="flex-1">A previous request has not been confirmed. Retry with the same details to avoid duplication.</span>
        <Button size="sm" disabled={busy} onClick={()=>void execute(pending)}>Retry same request</Button>
        <Button size="sm" variant="outline" disabled={busy||loading} onClick={()=>{setPending(null);setSelected(null);setItem("");setQuantity("");setError("");onRecordsChanged?.();void refresh(search)}}>Dismiss &amp; refresh</Button>
      </div>}
      {!data&&!error&&<p className="text-xs text-muted-foreground">Loading recorded materials...</p>}
      {data&&<>
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Open reservations</p><p className="font-bold text-xl">{data.summary.open_count}</p></div>
          <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Recorded material cost</p><p className="font-bold text-lg">{moneyKnown?money(data.summary.recorded_material_cost!):"Not recorded"}</p>{data.summary.missing_cost_count>0&&<p className="text-xs text-amber-700">{data.summary.missing_cost_count} consumed line(s) missing cost</p>}</div>
          <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Issued revenue (excl. GST)</p><p className="font-bold text-lg">{data.invoice?money(data.invoice.subtotal):"Not issued"}</p></div>
        </div>
        {canCompare&&<p className="text-xs">Issued subtotal less recorded material cost: <strong>{money(Number(data.invoice!.subtotal)-Number(data.summary.recorded_material_cost))}</strong>. This is not profit: labour, travel, overhead, and any unrecorded costs are excluded.</p>}
        {data.summary.open_count>0&&<p className="text-xs text-amber-700">Settle or release all open reservations before issuing this job invoice.</p>}
        {data.canReserve&&<form className="space-y-2 rounded-lg border p-3" onSubmit={e=>{e.preventDefault();if(!selectedStock||pending||!Number.isFinite(Number(quantity))||Number(quantity)<=0||Number(quantity)>Number(selectedStock.available_quantity))return;void execute({path:base,body:{request_id:crypto.randomUUID(),inventory_item_id:String(selectedStock.id),quantity},label:"Stock reservation"})}}>
          <p className="font-semibold text-xs">Reserve stock</p>
          {quantityScale===0&&<p className="text-xs text-muted-foreground">Inventory accepts whole units only.</p>}
          <label className="text-xs text-muted-foreground block" htmlFor="job-stock-search">Search inventory (up to 50 matches)</label>
          <Input id="job-stock-search" value={search} onChange={e=>{setSearch(e.target.value);setItem("")}} placeholder="Find a material" disabled={busy||!!pending}/>
          <label className="text-xs text-muted-foreground block" htmlFor="job-stock-item">Inventory item</label>
          <select className="w-full rounded-md border bg-background p-2 text-sm" id="job-stock-item" value={item} onChange={e=>setItem(e.target.value)} disabled={busy||!!pending||loading} required>
            <option value="">Select available stock</option>
            {data.items.map(s=><option value={s.id} key={s.id}>{s.name} ({s.available_quantity} {s.unit} available)</option>)}
          </select>
          <div className="flex items-end gap-2">
            <div className="flex-1"><label htmlFor="job-stock-quantity" className="text-xs text-muted-foreground">Quantity {selectedStock?.unit||""}</label><Input id="job-stock-quantity" type="number" min={quantityStep} step={quantityStep} max={selectedStock?.available_quantity} value={quantity} onChange={e=>setQuantity(e.target.value)} required disabled={busy||!!pending}/></div>
            <Button type="submit" disabled={busy||!!pending||loading||!selectedStock||!quantity}>Reserve</Button>
          </div>
        </form>}
        {data.requests?.length>0&&<div className="rounded-lg border p-3 space-y-2">
          <div className="flex justify-between gap-2"><p className="font-semibold text-xs">Linked procurement requests</p><a href="/owner/inventory?tab=materials" className="text-xs text-primary underline">Review purchases</a></div>
          {data.requests.map(r=><div key={r.id} className="flex justify-between gap-2 text-xs"><span>{r.item_name} · {r.quantity} {r.unit||""}</span><span className="text-muted-foreground text-right capitalize">{r.status?.replaceAll("_"," ")}{r.purchase_status&&" · "+r.purchase_status.replaceAll("_"," ")}</span></div>)}
          <p className="text-xs text-muted-foreground">Purchase requests and verified receipts are not evidence of physical consumption. Reserve and settle actual stock separately.</p>
        </div>}
        <div className="space-y-2">
          <p className="text-xs font-semibold">Material history ({data.summary.allocation_count})</p>
          {!data.allocations.length&&<p className="text-xs text-muted-foreground">No job material allocations recorded.</p>}
          {data.summary.allocation_count>data.allocations.length&&<p className="text-xs text-muted-foreground">Showing latest 500 entries; totals include all records.</p>}
          {data.allocations.map(a=><div key={a.id} className="rounded-lg border p-3 space-y-2">
            <div className="flex justify-between items-start gap-2"><div><p className="text-sm font-semibold">{a.item_name}</p><p className="text-xs text-muted-foreground">{a.reserved_quantity} {a.unit} reserved {a.state==="settled"&&" · "+a.consumed_quantity+" consumed"}</p></div>
            {a.state==="reserved"?<Button size="sm" variant="outline" disabled={busy||!!pending} onClick={()=>{setSelected(a);setCostOnly(false);setConsumed("");setCost("");setReference("")}}>Settle / release</Button>:<span className="text-xs text-muted-foreground">Settled</span>}</div>
            {a.state==="settled"&&Number(a.consumed_quantity)>0&&<div className="flex items-center justify-between gap-2"><p className="text-xs">Recorded cost: {a.actual_cost==null?"Unknown":money(a.actual_cost)} {a.cost_reference&&" · "+a.cost_reference}</p>{a.actual_cost==null&&<Button size="sm" variant="outline" disabled={busy||!!pending} onClick={()=>{setSelected(a);setCostOnly(true);setCost("");setReference("")}}>Record cost</Button>}</div>}
            {selected?.id===a.id&&costOnly&&<form className="space-y-2 pt-2 border-t" onSubmit={e=>{e.preventDefault();if(pending)return;void execute({path:base+"/"+a.id+"/cost",body:{actual_cost:cost,cost_reference:reference.trim()},label:"Actual material cost"})}}>
              <label className="text-xs block" htmlFor="later-cost">Total actual cost (INR)</label>
              <Input id="later-cost" type="number" min="0" step="0.01" required value={cost} onChange={e=>setCost(e.target.value)} disabled={busy||!!pending}/>
              <label className="text-xs block" htmlFor="later-cost-reference">Supplier bill or valuation reference</label>
              <Input id="later-cost-reference" minLength={3} maxLength={250} required value={reference} onChange={e=>setReference(e.target.value)} disabled={busy||!!pending}/>
              <p className="text-xs text-muted-foreground">Records the missing cost only. Does not alter stock or any customer invoice.</p>
              <div className="flex gap-2"><Button type="submit" size="sm" disabled={busy||!!pending||cost===""}>Save cost</Button><Button type="button" variant="outline" size="sm" disabled={busy||!!pending} onClick={()=>setSelected(null)}>Cancel</Button></div>
            </form>}
            {selected?.id===a.id&&!costOnly&&<form className="space-y-2 pt-2 border-t" onSubmit={e=>{e.preventDefault();if(pending)return;void execute({path:base+"/"+a.id+"/settle",body:{consumed_quantity:consumed,actual_cost:cost||null,cost_reference:reference.trim()||null},label:"Material settlement"})}}>
              <label className="text-xs block" htmlFor="consumed">Quantity actually consumed (enter 0 to release all)</label>
              <Input id="consumed" type="number" min="0" max={a.reserved_quantity} step={quantityStep} value={consumed} onChange={e=>{setConsumed(e.target.value);if(Number(e.target.value)===0){setCost("");setReference("")}}} required disabled={busy||!!pending}/>
              {Number(consumed)>0&&<><label className="text-xs block" htmlFor="cost">Actual total cost of consumed stock (optional, INR)</label><Input id="cost" type="number" min="0" step="0.01" value={cost} onChange={e=>{setCost(e.target.value);if(!e.target.value)setReference("")}} disabled={busy||!!pending}/>{cost!==""&&<><label className="text-xs block" htmlFor="cost-reference">Cost evidence (supplier bill, valuation reference)</label><Input id="cost-reference" minLength={3} maxLength={250} value={reference} onChange={e=>setReference(e.target.value)} required disabled={busy||!!pending}/></>}</>}
              <p className="text-xs text-muted-foreground">This records physical consumption and releases the remaining reservation. It does not invoice the customer. Confirm actual usage before saving.</p>
              <div className="flex gap-2"><Button type="submit" size="sm" disabled={busy||!!pending||consumed===""}>Confirm settlement</Button><Button type="button" variant="outline" size="sm" disabled={busy||!!pending} onClick={()=>setSelected(null)}>Cancel</Button></div>
            </form>}
          </div>)}
        </div>
      </>}
    </CardContent>
  </Card>
}
