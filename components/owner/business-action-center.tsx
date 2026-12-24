"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { AlertTriangle, ArrowRight, Boxes, ClipboardList, FileText, Flag, RefreshCw } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { apiClient } from "@/lib/apiClient"
import { useAuth } from "@/contexts/auth-context"

type Group = { count: number | null; records: { id: string; title: string }[] }
const groups = [
  { key: "unassignedJobs", title: "Unassigned jobs", icon: ClipboardList, href: "/owner/jobs", detail: (id: string) => "/owner/jobs/" + encodeURIComponent(id) },
  { key: "priorityJobs", title: "High-priority jobs", icon: Flag, href: "/owner/jobs", detail: (id: string) => "/owner/jobs/" + encodeURIComponent(id) },
  { key: "lowStock", title: "Low-stock items", icon: Boxes, href: "/owner/inventory", detail: () => "/owner/inventory" },
  { key: "overdueInvoices", title: "Overdue invoices", icon: FileText, href: "/owner/finance/accounts-receivable", detail: (id: string) => "/owner/finance/invoices?tab=invoices&invoice=" + encodeURIComponent(id) },
] as const

export function BusinessActionCenter() {
  const { user, isLoading } = useAuth()
  const allowed = ["owner", "admin"].includes(user?.role || "")
  const scope = JSON.stringify([user?.id, user?.companyId || user?.company_id, user?.role])
  const [refresh, setRefresh] = useState(0)
  const requestKey = JSON.stringify([scope, refresh])
  const [state, setState] = useState<{ key: string; groups: Record<string, Group>; checkedAt?: string; error?: boolean } | null>(null)
  const current = !isLoading && allowed && state?.key === requestKey ? state : null

  useEffect(() => {
    if (!allowed || isLoading) return
    const controller = new AbortController()
    async function load() {
      try {
        const data = await apiClient<{ groups: Record<string, Group>; checkedAt: string }>("/api/dashboard/owner/action-center", { signal: controller.signal, timeoutMs: 10000 }, 0)
        if (!controller.signal.aborted) setState({ key: requestKey, groups: data.groups, checkedAt: data.checkedAt })
      } catch {
        if (!controller.signal.aborted) setState({ key: requestKey, groups: {}, error: true })
      }
    }
    void load()
    return () => controller.abort()
  }, [allowed, isLoading, requestKey])

  if (!allowed) return null
  return <Card className="border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <CardHeader className="flex flex-row items-center justify-between gap-3">
      <div><CardTitle className="text-base">Business action center</CardTitle><p className="mt-1 text-xs text-muted-foreground">Work that needs your attention, from live ERP records.</p>{current?.checkedAt && <p className="mt-1 text-[11px] text-muted-foreground">Checked {new Date(current.checkedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</p>}</div>
      <Button size="sm" variant="outline" onClick={() => setRefresh(n => n + 1)} disabled={!current} aria-label="Refresh business action center"><RefreshCw className="h-4 w-4" /> Refresh</Button>
    </CardHeader>
    <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {groups.map(group => {
        const entry = current?.groups?.[group.key]
        const unavailable = current && (current.error || !entry || entry.count === null)
        const Icon = group.icon
        return <section key={group.key} className="rounded-xl border border-border p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><Icon className="h-4 w-4" />{group.title}</div>
          <p className="my-2 text-2xl font-bold tabular-nums" aria-live="polite">{!current ? "…" : unavailable ? "—" : entry?.count}</p>
          {unavailable ? <p className="flex gap-1 text-xs text-muted-foreground"><AlertTriangle className="h-3.5 w-3.5" /> Data unavailable</p> : entry?.count === 0 ? <p className="text-xs text-muted-foreground">Nothing pending</p> : <ul className="space-y-1">{entry?.records.map(record => <li key={record.id}><Link href={group.detail(record.id)} className="block truncate text-xs font-medium hover:underline">{record.title}</Link></li>)}</ul>}
          <Link href={group.href} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">Review <ArrowRight className="h-3 w-3" /></Link>
        </section>
      })}
    </CardContent>
  </Card>
}
