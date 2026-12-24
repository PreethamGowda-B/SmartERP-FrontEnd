"use client"

import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Users, Search, RefreshCw, ChevronLeft, ChevronRight, Mail, Phone, AlertCircle } from "lucide-react"
import { OwnerLayout } from "@/components/owner-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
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

  return (
    <OwnerLayout>
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground"><Users className="h-4 w-4" /> Customer relationships</div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Customer directory</h1>
            <p className="text-sm text-muted-foreground">Find your company's customer records and contact details in one place.</p>
          </div>
          <Button variant="outline" onClick={() => setRefresh(n => n + 1)} disabled={loading || !allowed}><RefreshCw className="mr-2 h-4 w-4" /> Refresh</Button>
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
                    <thead className="border-b text-xs uppercase tracking-wide text-muted-foreground"><tr><th scope="col" className="px-3 py-3">Customer</th><th scope="col" className="px-3 py-3">Email</th><th scope="col" className="px-3 py-3">Phone</th><th scope="col" className="px-3 py-3">Added</th></tr></thead>
                    <tbody className="divide-y">{rows.map(customer => <tr key={customer.id} className="hover:bg-muted/30">
                      <td className="px-3 py-4 font-semibold">{customer.name || "Unnamed customer"}</td>
                      <td className="px-3 py-4">{customer.email && !customer.email.endsWith("@direct.local") ? <span className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-muted-foreground" />{customer.email}</span> : <span className="text-muted-foreground">Not on file</span>}</td>
                      <td className="whitespace-nowrap px-3 py-4">{customer.phone ? <span className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-muted-foreground" />{customer.phone}</span> : <span className="text-muted-foreground">Not on file</span>}</td>
                      <td className="whitespace-nowrap px-3 py-4 text-muted-foreground">{customer.created_at && !Number.isNaN(Date.parse(customer.created_at)) ? new Date(customer.created_at).toLocaleDateString("en-IN") : "—"}</td>
                    </tr>)}</tbody>
                  </table>
                </div>}
              {!selectedId && current?.data && <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-sm text-muted-foreground"><span>Page {page} · {rows.length} records</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(n => n - 1)}><ChevronLeft className="h-4 w-4" /> Previous</Button><Button variant="outline" size="sm" disabled={!current.data.hasMore} onClick={() => setPage(n => n + 1)}>Next <ChevronRight className="h-4 w-4" /></Button></div></div>}
            </CardContent>
          </Card>
        )}
      </div>
    </OwnerLayout>
  )
}

export default function CustomersPage() {
  return <Suspense fallback={<div role="status" className="p-6 text-sm text-muted-foreground">Loading customer directory...</div>}><CustomerDirectory /></Suspense>
}
