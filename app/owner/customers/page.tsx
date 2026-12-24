"use client"

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Users, Search, RefreshCw, ChevronLeft, ChevronRight, Mail, Phone, AlertCircle, Plus } from "lucide-react"
import { OwnerLayout } from "@/components/owner-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { apiClient } from "@/lib/apiClient"
import { useAuth } from "@/contexts/auth-context"

type Customer = { id: string; name: string; email: string | null; phone: string | null; created_at: string | null }
type DirectoryResponse = { success: boolean; customers: Customer[]; page: number; hasMore: boolean }

function CustomerDirectory() {
  const router = useRouter()
  const params = useSearchParams()
  const selectedId = params.get("id")
  const { user, isLoading } = useAuth()
  const allowed = ["owner", "admin"].includes(user?.role || "")
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)
  const [refresh, setRefresh] = useState(0)
  const identity = JSON.stringify([user?.id, user?.companyId || user?.company_id, user?.role])
  const requestKey = JSON.stringify([identity, selectedId, query, page, refresh])
  const [result, setResult] = useState<{ key: string; data?: DirectoryResponse; error?: string } | null>(null)

  useEffect(() => {
    if (isLoading || !allowed) return
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const filter = new URLSearchParams({ page: String(selectedId ? 1 : page), q: query.trim() })
        if (selectedId) filter.set("id", selectedId)
        const data = await apiClient<DirectoryResponse>("/api/customers/directory?" + filter.toString(), { signal: controller.signal, timeoutMs: 10000 }, 0)
        if (!controller.signal.aborted) setResult({ key: requestKey, data })
      } catch {
        if (!controller.signal.aborted) setResult({ key: requestKey, error: "The customer directory could not be loaded. Please try again." })
      }
    }, 250)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [allowed, isLoading, selectedId, query, page, refresh, requestKey])

  const current = !isLoading && allowed && result?.key === requestKey ? result : null
  const loading = !current
  const rows = current?.data?.customers ?? []
  const [createOpen, setCreateOpen] = useState(false)
  const [createScope, setCreateScope] = useState("")
  const [saving, setSaving] = useState(false)
  const submitLock = useRef(false)
  const [form, setForm] = useState({ name: "", email: "", phone: "" })
  const [createError, setCreateError] = useState<string | null>(null)

  useEffect(() => { setCreateOpen(false); setForm({ name: "", email: "", phone: "" }); setCreateError(null) }, [identity])

  async function createCustomer(e: FormEvent) {
    e.preventDefault()
    if (!allowed || submitLock.current) return
    submitLock.current = true
    setSaving(true); setCreateError(null)
    try {
      const response = await apiClient<{ customer: Customer }>("/api/customers", { method: "POST", body: JSON.stringify(form) }, 0)
      if (!response?.customer?.id) throw new Error("Customer could not be confirmed. Check the directory before retrying.")
      setCreateOpen(false); setForm({ name: "", email: "", phone: "" }); setRefresh(n => n + 1)
      router.push("/owner/customers?id=" + encodeURIComponent(response.customer.id))
    } catch (err: any) {
      setCreateError(err?.message || "Unable to confirm the new customer. Check the directory before retrying.")
    } finally { submitLock.current = false; setSaving(false) }
  }

  return (
    <OwnerLayout>
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground"><Users className="h-4 w-4" /> Customer relationships</div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Customer directory</h1>
            <p className="text-sm text-muted-foreground">Find your company's customer records and contact details in one place.</p>
          </div>
          <div className="flex gap-2"><Button variant="outline" onClick={() => setRefresh(n => n + 1)} disabled={loading || !allowed}><RefreshCw className="mr-2 h-4 w-4" /> Refresh</Button><Button disabled={!allowed || isLoading} onClick={()=>{setForm({name:"",email:"",phone:""});setCreateError(null);setCreateScope(identity);setCreateOpen(true)}}><Plus className="mr-2 h-4 w-4"/>Add customer</Button></div>
        </header>
        {!allowed ? <Card><CardContent className="p-6 text-sm">Company owner or administrator access is required.</CardContent></Card> : (
          <Card>
            <CardHeader className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">{selectedId ? "Selected customer" : "Customers"}</CardTitle>
                {selectedId && <Button variant="ghost" onClick={() => { setPage(1); setQuery(""); router.replace("/owner/customers") }}>View all customers</Button>}
              </div>
              {!selectedId && <div className="relative max-w-md"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search customers" placeholder="Search by name, email or phone" value={query} maxLength={100} onChange={e => { setQuery(e.target.value); setPage(1) }} className="pl-9" /></div>}
            </CardHeader>
            <CardContent>
              {loading ? <div role="status" className="py-12 text-center text-sm text-muted-foreground">Loading customer records...</div> :
                current?.error ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 text-sm"><span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 text-destructive" />{current.error}</span><Button variant="outline" size="sm" onClick={() => setRefresh(n => n + 1)}>Retry</Button></div> :
                rows.length === 0 ? <div className="py-12 text-center text-sm text-muted-foreground">{selectedId ? "Customer not found or no longer available." : query.trim() ? "No customers match this search." : "No customer records yet."}</div> :
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase tracking-wide text-muted-foreground"><tr><th scope="col" className="px-3 py-3">Customer</th><th scope="col" className="px-3 py-3">Email</th><th scope="col" className="px-3 py-3">Phone</th><th scope="col" className="px-3 py-3">Added</th><th scope="col" className="px-3 py-3">Actions</th></tr></thead>
                    <tbody className="divide-y">{rows.map(customer => <tr key={customer.id} className="hover:bg-muted/30">
                      <td className="px-3 py-4 font-semibold">{customer.name || "Unnamed customer"}</td>
                      <td className="px-3 py-4">{customer.email && !customer.email.endsWith("@direct.local") ? <span className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-muted-foreground" />{customer.email}</span> : <span className="text-muted-foreground">Not on file</span>}</td>
                      <td className="whitespace-nowrap px-3 py-4">{customer.phone ? <span className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-muted-foreground" />{customer.phone}</span> : <span className="text-muted-foreground">Not on file</span>}</td>
                      <td className="whitespace-nowrap px-3 py-4 text-muted-foreground">{customer.created_at && !Number.isNaN(Date.parse(customer.created_at)) ? new Date(customer.created_at).toLocaleDateString("en-IN") : "—"}</td>
                    <td className="px-3 py-4"><Button size="sm" variant="outline" asChild><Link href={"/owner/quotations?customer="+encodeURIComponent(customer.id)}>Quotations</Link></Button></td></tr>)}</tbody>
                  </table>
                </div>}
              {!selectedId && current?.data && <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-sm text-muted-foreground"><span>Page {page} · {rows.length} records</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(n => n - 1)}><ChevronLeft className="h-4 w-4" /> Previous</Button><Button variant="outline" size="sm" disabled={!current.data.hasMore} onClick={() => setPage(n => n + 1)}>Next <ChevronRight className="h-4 w-4" /></Button></div></div>}
            </CardContent>
          </Card>
        )}
        <Dialog open={createOpen && allowed && !isLoading && createScope === identity} onOpenChange={open => { if (!saving) setCreateOpen(open) }}>
          <DialogContent>
            <DialogHeader><DialogTitle>Add customer</DialogTitle><DialogDescription>Create a customer record for this company. No invitation or notification is sent.</DialogDescription></DialogHeader>
            <form onSubmit={createCustomer} className="space-y-3">
              <div className="space-y-1"><Label htmlFor="customer-name">Name or business name</Label><Input id="customer-name" required maxLength={255} value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} /></div>
              <div className="space-y-1"><Label htmlFor="customer-email">Email (optional)</Label><Input id="customer-email" type="email" maxLength={255} value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} /></div>
              <div className="space-y-1"><Label htmlFor="customer-phone">Phone (optional)</Label><Input id="customer-phone" type="tel" maxLength={35} value={form.phone} onChange={e=>setForm(f=>({...f,phone:e.target.value}))} /></div>
              {createError && <p role="alert" className="text-sm text-destructive">{createError}</p>}
              <DialogFooter><Button variant="outline" type="button" disabled={saving} onClick={()=>setCreateOpen(false)}>Cancel</Button><Button type="submit" disabled={saving || !form.name.trim()}>{saving ? "Saving..." : "Add customer"}</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </OwnerLayout>
  )
}

export default function CustomersPage() {
  return <Suspense fallback={<div role="status" className="p-6 text-sm text-muted-foreground">Loading customer directory...</div>}><CustomerDirectory /></Suspense>
}
