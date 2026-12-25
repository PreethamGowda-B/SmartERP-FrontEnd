"use client"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { OwnerLayout } from "@/components/owner-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiClient } from "@/lib/apiClient"
import { costMoney, type CostSummary } from "@/components/job-actual-cost-panel"
import { ArrowLeft, TrendingUp, RefreshCw } from "lucide-react"
type Report={jobs:CostSummary[];page:number;page_size:number;total:number}
export default function JobProfitabilityPage(){
 const [search,setSearch]=useState(""),[page,setPage]=useState(1),[report,setReport]=useState<Report|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true),[refresh,setRefresh]=useState(0)
 const seq=useRef(0)
 useEffect(()=>{const n=++seq.current;setLoading(true);setError("");const timer=setTimeout(async()=>{
  try{const r=await apiClient<Report>("/api/finance/job-profitability?page="+page+"&search="+encodeURIComponent(search),{skipCache:true} as RequestInit);if(n===seq.current)setReport(r)}
  catch(e:any){if(n===seq.current){setReport(null);setError(e?.message||"Job profitability records unavailable.")}}
  finally{if(n===seq.current)setLoading(false)}
 },250);return()=>{clearTimeout(timer);seq.current++}},[page,search,refresh])
 return <OwnerLayout><div className="space-y-5">
  <Link href="/owner/finance" className="text-xs inline-flex items-center gap-1 text-muted-foreground"><ArrowLeft className="h-4 w-4"/> Finance</Link>
  <div><h1 className="text-2xl font-bold flex gap-2 items-center"><TrendingUp className="h-6 w-6 text-primary"/> Job profitability</h1><p className="text-sm text-muted-foreground mt-1">Actual costs, issued revenue excluding GST and reviewed contribution per service job. This is not a company profit-and-loss statement.</p></div>
  <Card><CardHeader><div className="flex flex-wrap items-end justify-between gap-3"><div><CardTitle className="text-base">Job cost register</CardTitle><CardDescription>Unreviewed or stale cost records never appear as reviewed profit.</CardDescription></div><div className="flex gap-2"><Input placeholder="Search job title" aria-label="Search job title" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/><Button variant="outline" size="icon" aria-label="Refresh report" onClick={()=>setRefresh(v=>v+1)} disabled={loading}><RefreshCw className={"h-4 w-4 "+(loading?"animate-spin":"")}/></Button></div></div></CardHeader>
   <CardContent>{error?<p role="alert" className="text-sm text-destructive">{error}</p>:loading?<p className="text-sm text-muted-foreground">Loading job costs...</p>:report&&<>
    <div className="overflow-x-auto"><table className="w-full text-sm text-left min-w-[720px]"><thead className="text-xs text-muted-foreground border-b"><tr>{["Job / invoice","Issued subtotal","Recorded costs","Reviewed contribution","Review status"].map(h=><th key={h} className="p-3 font-semibold">{h}</th>)}</tr></thead>
     <tbody>{report.jobs.map(j=><tr className="border-b" key={j.job_id}><td className="p-3"><Link className="font-semibold text-primary hover:underline" href={"/owner/jobs/"+encodeURIComponent(j.job_id)}>{j.title||"Untitled job"}</Link><p className="text-xs text-muted-foreground">{j.invoice_number||"Not issued"}</p></td><td className="p-3">{costMoney(j.invoiced_subtotal)}</td><td className="p-3">{costMoney(j.recorded_total_cost)}{j.material_cost_missing>0&&<p className="text-xs text-amber-700">{j.material_cost_missing} missing material cost(s)</p>}</td><td className="p-3 font-semibold">{j.reviewed_contribution===null?"Not reviewed":costMoney(j.reviewed_contribution)}</td><td className="p-3"><span className={"rounded-full px-2 py-1 text-xs "+(j.status==="reviewed"?"bg-emerald-100 text-emerald-800":"bg-amber-100 text-amber-900")}>{j.status.replaceAll("_"," ")}</span>{j.blockers.length>0&&<p className="mt-1 text-xs text-muted-foreground">{j.blockers[0]}</p>}</td></tr>)}</tbody>
    </table></div>
    {!report.jobs.length&&<p className="py-8 text-sm text-center text-muted-foreground">No matching jobs.</p>}
    <div className="flex items-center justify-between gap-3 pt-4 text-xs"><p>{report.total} matching jobs · Page {report.page} of {Math.max(1,Math.ceil(report.total/report.page_size))}</p><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page===1} onClick={()=>setPage(v=>v-1)}>Previous</Button><Button variant="outline" size="sm" disabled={page*report.page_size>=report.total} onClick={()=>setPage(v=>v+1)}>Next</Button></div></div></>}
   </CardContent></Card>
 </div></OwnerLayout>
}
