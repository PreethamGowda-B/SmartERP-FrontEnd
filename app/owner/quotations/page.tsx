"use client"

import { Suspense, useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowRight, ClipboardList, FileText, History, Plus, Search, RefreshCw, ChevronLeft, ChevronRight } from "lucide-react"
import { OwnerLayout } from "@/components/owner-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { apiClient } from "@/lib/apiClient"
import { useAuth } from "@/contexts/auth-context"
import { toast } from "sonner"

type Quote = {
  id: string; quotation_number: string; title: string; customer_id: string; customer_name?: string
  machine_id: string | null; machine_name?: string; labor_amount: string; spares_amount: string; travel_amount: string
  total_amount: string; status: string; version_number: number; sent_at?: string | null; converted_at?: string | null
  job_id?: string | null; job_status?: string; invoice_id?: string | null; invoice_number?: string; invoice_status?: string
}
type Customer = { id: string; name: string; email?: string | null }
type Machine = { id: string; machine_name: string }
type Snapshot = Pick<Quote, "version_number" | "title" | "labor_amount" | "spares_amount" | "travel_amount" | "total_amount" | "status"> & { revised_at?: string; revision_notes?: string }
type Form = { customer_id: string; machine_id: string; title: string; labor_amount: string; spares_amount: string; travel_amount: string; revision_notes: string }
type Action = { quote: Quote; kind: "mark-sent" | "approve" | "reject" }
const evidenceLabels: Record<string, string> = { draft: "Draft", sent: "Shared (recorded)", approved: "Approved", rejected: "Rejected", converted_to_job: "Converted to job" }
const newForm = (): Form => ({ customer_id: "", machine_id: "", title: "", labor_amount: "0", spares_amount: "0", travel_amount: "0", revision_notes: "" })
const money = (value: string | number) => Number(value).toLocaleString("en-IN", { style: "currency", currency: "INR" })

export default function QuotationsPage() {
  return <Suspense fallback={<div className="p-6 text-sm">Loading quotations...</div>}><OwnerLayout><QuotationWorkspace /></OwnerLayout></Suspense>
}

function QuotationWorkspace() {
  const router = useRouter()
  const params = useSearchParams()
  const quoteId = params.get("quotation")
  const customerId = params.get("customer")
  const { user, isLoading } = useAuth()
  const allowed = ["owner", "admin", "super_admin"].includes(user?.role || "") && Boolean(user?.companyId || user?.company_id)
  const scope = JSON.stringify([user?.id, user?.companyId || user?.company_id, user?.role])
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState("")
  const [page, setPage] = useState(1)
  const [refresh, setRefresh] = useState(0)
  const key = JSON.stringify([scope, quoteId, customerId, query, filter, page, refresh])
  const [result, setResult] = useState<{ key: string; quotations: Quote[]; hasMore: boolean; error?: boolean } | null>(null)
  const current = !isLoading && allowed && result?.key === key ? result : null
  const rows = current?.quotations || []
  const [form, setForm] = useState<Form>(newForm)
  const [mode, setMode] = useState<"create" | "revise" | null>(null)
  const [modalScope, setModalScope] = useState("")
  const [editing, setEditing] = useState<Quote | null>(null)
  const [customerQuery, setCustomerQuery] = useState("")
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customerError, setCustomerError] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [machines, setMachines] = useState<Machine[]>([])
  const [machineError, setMachineError] = useState(false)
  const [action, setAction] = useState<Action | null>(null)
  const [history, setHistory] = useState<{ quote: Quote; versions?: Snapshot[]; error?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const createRequestId = useRef("")

  useEffect(() => {
    if (!allowed || isLoading) return
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      const search = new URLSearchParams({ page: String(quoteId ? 1 : page), limit: "25", q: quoteId ? "" : query.trim() })
      if (quoteId) search.set("id", quoteId)
      if (customerId) search.set("customer_id", customerId)
      if (filter && !quoteId) search.set("status", filter)
      try {
        const data = await apiClient<{ quotations: Quote[]; hasMore: boolean }>("/api/quotations?" + search, { signal: controller.signal, timeoutMs: 10000 }, 0)
        if (!controller.signal.aborted) setResult({ key, quotations: data.quotations || [], hasMore: data.hasMore })
      } catch {
        if (!controller.signal.aborted) setResult({ key, quotations: [], hasMore: false, error: true })
      }
    }, 200)
    return () => { clearTimeout(timer); controller.abort() }
  }, [allowed, isLoading, key, quoteId, customerId, query, filter, page])

  useEffect(() => {
    setMode(null); setEditing(null); setSelectedCustomer(null); setCustomers([]); setMachines([]); setForm(newForm()); setAction(null); setHistory(null); setModalScope("")
  }, [scope])

  const openCreate = useCallback(() => {
    createRequestId.current = crypto.randomUUID(); setModalScope(scope); setEditing(null); setForm({ ...newForm(), customer_id: customerId || "" })
    setSelectedCustomer(null); setCustomerQuery(""); setMode("create")
  }, [customerId, scope])

  useEffect(() => {
    if (mode !== "create" || !allowed) return
    const controller = new AbortController()
    setCustomerError(false)
    const timer = window.setTimeout(async () => {
      try {
        const search = new URLSearchParams({ q: customerQuery, limit: "50" })
        const data = await apiClient<{ customers: Customer[] }>("/api/customers?" + search, { signal: controller.signal, timeoutMs: 10000 }, 0)
        if (!controller.signal.aborted) setCustomers(data.customers || [])
      } catch { if (!controller.signal.aborted) { setCustomers([]); setCustomerError(true) } }
    }, 200)
    return () => { clearTimeout(timer); controller.abort() }
  }, [mode, allowed, customerQuery, scope])

  useEffect(() => {
    if (mode !== "create" || !form.customer_id || !allowed) return
    const controller = new AbortController()
    const id = form.customer_id
    setMachines([]); setMachineError(false)
    void apiClient<{ customer: Customer }>("/api/customers/" + encodeURIComponent(id), { signal: controller.signal }, 0)
      .then(data => { if (!controller.signal.aborted) setSelectedCustomer(data.customer) })
      .catch(() => { if (!controller.signal.aborted) setSelectedCustomer(null) })
    void apiClient<{ machines: Machine[] }>("/api/machines?customer_id=" + encodeURIComponent(id), { signal: controller.signal }, 0)
      .then(data => { if (!controller.signal.aborted) setMachines(data.machines || []) })
      .catch(() => { if (!controller.signal.aborted) setMachineError(true) })
    return () => controller.abort()
  }, [mode, allowed, form.customer_id, scope])

  function openRevision(quote: Quote) {
    setModalScope(scope); setEditing(quote); setForm({ customer_id: quote.customer_id, machine_id: quote.machine_id || "", title: quote.title, labor_amount: String(quote.labor_amount), spares_amount: String(quote.spares_amount), travel_amount: String(quote.travel_amount), revision_notes: "" }); setMode("revise")
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (inFlight.current || !mode) return
    inFlight.current = true; setBusy(true)
    try {
      const endpoint = editing ? "/api/quotations/" + encodeURIComponent(editing.id) + "/revise" : "/api/quotations"
      const data = await apiClient<{ quotation: Quote }>(endpoint, { method: "POST", body: JSON.stringify({ ...form, machine_id: form.machine_id || null, expected_version: editing?.version_number, client_request_id: !editing ? createRequestId.current : undefined }) }, 0)
      toast.success(editing ? "New draft revision saved" : "Quotation draft created")
      setMode(null); setEditing(null); setRefresh(n => n + 1)
      if (data.quotation?.id && !editing) { setPage(1); router.push("/owner/quotations?quotation=" + encodeURIComponent(data.quotation.id)) }
    } catch (err: any) { toast.error(err?.message || "Unable to save. Check the quotation list before retrying.") }
    finally { inFlight.current = false; setBusy(false) }
  }

  async function runAction() {
    if (!action || inFlight.current) return
    inFlight.current = true; setBusy(true)
    try {
      const data = await apiClient<{ job?: { id: string }; alreadyConverted?: boolean }>("/api/quotations/" + encodeURIComponent(action.quote.id) + "/" + action.kind,
        { method: "POST", body: JSON.stringify({ expected_version: action.quote.version_number }) }, 0)
      setAction(null); setRefresh(n => n + 1)
      if (action.kind === "approve" && data.job?.id) { toast.success(data.alreadyConverted ? "Existing service job recovered" : "Approval recorded and job created"); router.push("/owner/jobs/" + encodeURIComponent(data.job.id)) }
      else toast.success(action.kind === "mark-sent" ? "Sharing recorded" : "Rejection recorded")
    } catch (err: any) { toast.error(err?.message || "Status change unavailable. Refresh and retry if needed."); setRefresh(n => n + 1) }
    finally { inFlight.current = false; setBusy(false) }
  }

  async function openHistory(quote: Quote) {
    setModalScope(scope); setHistory({ quote })
    try {
      const response = await apiClient<{ quotation: Quote; history: Snapshot[] }>("/api/quotations/" + encodeURIComponent(quote.id) + "/history", { timeoutMs: 10000 }, 0)
      setHistory(old => old?.quote.id === quote.id ? { quote: response.quotation, versions: response.history || [] } : old)
    } catch { setHistory(old => old?.quote.id === quote.id ? { quote, error: true } : old) }
  }

  const options = selectedCustomer && !customers.some(c => String(c.id) === String(selectedCustomer.id)) ? [selectedCustomer, ...customers] : customers
  const total = [form.labor_amount, form.spares_amount, form.travel_amount].reduce((sum, amount) => sum + Number(amount || 0), 0)
  const fields = [{ key: "labor_amount", label: "Labor" }, { key: "spares_amount", label: "Spares" }, { key: "travel_amount", label: "Travel" }] as const

  if (!allowed && !isLoading) return <Card><CardContent className="p-6">Company owner or administrator access is required.</CardContent></Card>
  return <div className="mx-auto max-w-7xl space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-xs uppercase tracking-wider font-medium text-muted-foreground flex gap-2 items-center"><ClipboardList className="h-4 w-4" /> Sales and service operations</p><h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">Service quotations</h1><p className="text-muted-foreground text-sm mt-1">Create an estimate, record customer sharing and approval, and convert it to a service job.</p></div>
      <div className="flex gap-2"><Button variant="outline" onClick={() => setRefresh(n => n+1)}><RefreshCw className="h-4 w-4 mr-1" />Refresh</Button><Button disabled={!allowed} onClick={openCreate}><Plus className="h-4 w-4 mr-1" />New quotation</Button></div>
    </header>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
      {["1. Draft estimate", "2. Share with customer", "3. Record approval", "4. Deliver and invoice"].map(step => <div key={step} className="border rounded-lg px-3 py-2 bg-muted/30 font-medium">{step}</div>)}
    </div>
    <Card>
      <CardHeader className="flex flex-wrap flex-row gap-3 items-center justify-between"><CardTitle className="text-base">Quotation records</CardTitle>
        {quoteId || customerId ? <Button variant="outline" size="sm" onClick={() => { setPage(1); setQuery(""); setFilter(""); router.replace("/owner/quotations") }}>View all quotations</Button> :
          <div className="flex flex-wrap gap-2"><div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input aria-label="Search quotations" placeholder="Search quotations" className="pl-9" maxLength={100} value={query} onChange={e => {setQuery(e.target.value);setPage(1)}} /></div><select aria-label="Filter by status" className="border rounded-md px-3 text-sm bg-background" value={filter} onChange={e => {setFilter(e.target.value);setPage(1)}}><option value="">All statuses</option>{Object.entries(evidenceLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></div>}
      </CardHeader>
      <CardContent className="space-y-3">
        {!current ? <p role="status" className="py-10 text-sm text-center text-muted-foreground">Loading quotation records...</p> : current.error ? <div role="alert" className="border rounded-lg p-4 text-sm flex justify-between gap-3 items-center"><span>Quotation records could not be loaded.</span><Button variant="outline" size="sm" onClick={() => setRefresh(n=>n+1)}>Retry</Button></div> : rows.length === 0 ? <p className="text-center py-12 text-sm text-muted-foreground">No matching quotations.</p> : rows.map(quote =>
          <article key={quote.id} className="border rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap justify-between gap-3"><div className="min-w-0"><div className="flex gap-2 flex-wrap items-center"><span className="text-xs font-mono text-muted-foreground">{quote.quotation_number}</span><Badge variant="secondary">V{quote.version_number}</Badge><Badge variant={quote.status === "converted_to_job" ? "default" : "outline"}>{quote.status === "sent" && !quote.sent_at ? "Shared (legacy status)" : evidenceLabels[quote.status] || quote.status}</Badge></div><h2 className="text-lg font-semibold mt-2 break-words">{quote.title}</h2><p className="text-xs text-muted-foreground mt-1">{quote.customer_name || "Customer record unavailable"}{quote.machine_name ? " · " + quote.machine_name : ""}</p></div><div className="text-right"><p className="text-xs text-muted-foreground">Quoted amount</p><p className="font-bold text-xl">{money(quote.total_amount)}</p></div></div>
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/30 p-3 text-xs">{fields.map(field => <div key={field.key}><p className="text-muted-foreground">{field.label}</p><p className="font-medium">{money(quote[field.key])}</p></div>)}</div>
            <div className="flex flex-wrap gap-2 items-center">
              <Button size="sm" variant="outline" onClick={() => openHistory(quote)}><History className="h-4 w-4 mr-1" />Versions</Button>
              {!quote.job_id && ["draft","sent","rejected"].includes(quote.status) && <Button size="sm" variant="outline" onClick={() => openRevision(quote)}>Revise estimate</Button>}
              {quote.status === "draft" && !quote.job_id && <Button size="sm" onClick={() => { setModalScope(scope); setAction({ quote, kind: "mark-sent" }) }}>Record shared</Button>}
              {quote.status === "sent" && !quote.job_id && <Button size="sm" variant="outline" onClick={() => { setModalScope(scope); setAction({ quote, kind: "reject" }) }}>Record rejection</Button>}
              {["sent","approved"].includes(quote.status) && !quote.job_id && <Button size="sm" onClick={() => { setModalScope(scope); setAction({ quote, kind: "approve" }) }}>Record approval & create job</Button>}
              {quote.job_id && <Button asChild size="sm" variant="outline"><Link href={"/owner/jobs/" + encodeURIComponent(quote.job_id)}>Open job{quote.job_status ? " · " + quote.job_status.replaceAll("_"," ") : ""}<ArrowRight className="h-4 w-4 ml-1" /></Link></Button>}
              {quote.invoice_id && <Button size="sm" asChild variant="outline"><Link href={"/owner/finance/invoices?tab=invoices&invoice=" + encodeURIComponent(quote.invoice_id)}><FileText className="h-4 w-4 mr-1" />{quote.invoice_number || "Invoice"} {quote.invoice_status ? " · " + quote.invoice_status.replaceAll("_"," ") : ""}</Link></Button>}
            </div>
          </article>
        )}
        {!quoteId && current && !current.error && <div className="flex justify-between items-center gap-3 text-sm text-muted-foreground"><span>Page {page}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page===1} onClick={()=>setPage(p=>p-1)}><ChevronLeft className="h-4 w-4" />Previous</Button><Button variant="outline" size="sm" disabled={!current.hasMore} onClick={()=>setPage(p=>p+1)}>Next<ChevronRight className="h-4 w-4" /></Button></div></div>}
      </CardContent>
    </Card>
    <Dialog open={Boolean(mode) && allowed && !isLoading && modalScope === scope} onOpenChange={open => { if (!open && !busy) setMode(null) }}>
      <DialogContent className="max-w-xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>{editing ? "Revise quotation" : "Create quotation"}</DialogTitle><DialogDescription>{editing ? "A new draft version will be saved. The previous estimate remains in history." : "Save the estimate as a draft. Nothing is automatically sent to the customer."}</DialogDescription></DialogHeader>
        <form onSubmit={save} className="space-y-4">
          {!editing && <><div className="space-y-2"><Label htmlFor="quote-customer-search">Find customer</Label><Input id="quote-customer-search" value={customerQuery} maxLength={100} placeholder="Search customer name or contact" onChange={e=>setCustomerQuery(e.target.value)} />{customerError && <p className="text-xs text-destructive">Customer lookup unavailable.</p>}<select aria-label="Customer" required className="w-full rounded-md border p-2 bg-background text-sm" value={form.customer_id} onChange={e=>{setSelectedCustomer(options.find(c=>String(c.id)===e.target.value)||null);setForm(f=>({...f,customer_id:e.target.value,machine_id:""}))}}><option value="">Select a customer</option>{options.map(c=><option key={c.id} value={String(c.id)}>{c.name}</option>)}</select><Link href="/owner/customers" className="text-xs text-primary hover:underline">Manage customer records</Link></div><div className="space-y-1"><Label htmlFor="quote-machine">Machine (optional)</Label><select id="quote-machine" className="w-full rounded-md border p-2 bg-background text-sm" disabled={!form.customer_id} value={form.machine_id} onChange={e=>setForm(f=>({...f,machine_id:e.target.value}))}><option value="">General service / no machine</option>{machines.map(m=><option key={m.id} value={String(m.id)}>{m.machine_name}</option>)}</select>{machineError && <p className="text-xs text-destructive">Machine lookup unavailable.</p>}</div></>}
          <div className="space-y-1"><Label htmlFor="quote-title">Service title</Label><Input required maxLength={255} id="quote-title" value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} placeholder="Describe the service or estimate" /></div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">{fields.map(field=><div key={field.key} className="space-y-1"><Label htmlFor={field.key}>{field.label} (INR)</Label><Input id={field.key} type="number" min="0" max="99999999.99" step="0.01" required value={form[field.key]} onChange={e=>setForm(f=>({...f,[field.key]:e.target.value}))}/></div>)}</div>
          {editing && <div className="space-y-1"><Label htmlFor="quote-notes">Revision notes</Label><Input id="quote-notes" maxLength={500} value={form.revision_notes} onChange={e=>setForm(f=>({...f,revision_notes:e.target.value}))} placeholder="Reason for revised estimate (optional)" /></div>}
          <div className="rounded-lg border bg-muted/30 p-3 flex justify-between font-semibold"><span>Total estimate</span><span>{money(total)}</span></div>
          <DialogFooter><Button type="button" variant="outline" disabled={busy} onClick={()=>setMode(null)}>Cancel</Button><Button type="submit" disabled={busy || (!editing && (!form.customer_id || String(selectedCustomer?.id) !== form.customer_id))}>{busy ? "Saving..." : "Save draft"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <Dialog open={Boolean(action) && allowed && !isLoading && modalScope === scope} onOpenChange={open=>{if(!open&&!busy)setAction(null)}}>
      {action && <DialogContent><DialogHeader><DialogTitle>{action.kind === "approve" ? "Record customer approval?" : action.kind === "mark-sent" ? "Record quotation sharing?" : "Record customer rejection?"}</DialogTitle><DialogDescription>{action.kind === "approve" ? "Confirm the customer has accepted this exact version. SmartERP will create one linked service job and retain the quotation." : action.kind === "mark-sent" ? "Only confirm after you have shared this estimate with the customer. This action records sharing; it does not send an email or message." : "Record the rejection only if the customer declined this version."}</DialogDescription></DialogHeader><div className="border rounded-lg p-3 text-sm"><p className="font-semibold">{action.quote.quotation_number} · V{action.quote.version_number}</p><p>{action.quote.title} — {money(action.quote.total_amount)}</p></div><DialogFooter><Button variant="outline" disabled={busy} onClick={()=>setAction(null)}>Cancel</Button><Button disabled={busy} onClick={runAction}>{busy ? "Processing..." : action.kind === "approve" ? "Confirm & create job" : "Confirm status"}</Button></DialogFooter></DialogContent>}
    </Dialog>
    <Dialog open={Boolean(history) && allowed && !isLoading && modalScope === scope} onOpenChange={open=>{if(!open)setHistory(null)}}>
      {history && <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Quotation versions</DialogTitle><DialogDescription>Actual saved versions from the quotation revision history.</DialogDescription></DialogHeader>
      {history.error ? <p role="alert" className="text-sm text-destructive">Revision history could not be loaded.</p> : !history.versions ? <p role="status" className="text-sm">Loading saved versions...</p> : <div className="space-y-3"><div className="border rounded-lg p-3"><p className="text-sm font-semibold">V{history.quote.version_number} (Current) · {money(history.quote.total_amount)}</p><p className="text-xs text-muted-foreground">{history.quote.title} · {evidenceLabels[history.quote.status] || history.quote.status}</p><p className="text-xs text-muted-foreground mt-1">Labor {money(history.quote.labor_amount)} · Spares {money(history.quote.spares_amount)} · Travel {money(history.quote.travel_amount)}</p></div>{history.versions.length===0 ? <p className="text-sm text-muted-foreground">No previous revisions recorded.</p> : [...history.versions].reverse().map(version=><div key={version.version_number} className="border rounded-lg p-3 text-sm"><p className="font-semibold">V{version.version_number} · {money(version.total_amount)}</p><p>{version.title}</p><p className="text-xs font-medium mt-1">Change to current: {money(Number(history.quote.total_amount)-Number(version.total_amount))}</p><p className="text-xs text-muted-foreground">Labor {money(version.labor_amount)} · Spares {money(version.spares_amount)} · Travel {money(version.travel_amount)}</p>{version.revision_notes && <p className="text-xs mt-1">{version.revision_notes}</p>}</div>)}</div>}</DialogContent>}
    </Dialog>
  </div>
}
