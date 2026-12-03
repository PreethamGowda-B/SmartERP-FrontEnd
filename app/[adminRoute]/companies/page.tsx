"use client"

import React, { useEffect, useState, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { 
  Building2, 
  Search, 
  Filter, 
  ExternalLink, 
  CheckCircle2, 
  AlertCircle, 
  Mail,
  User,
  Calendar,
  CreditCard,
  ChevronDown,
  RefreshCw,
  MoreVertical,
  Trash2,
  Lock,
  Unlock,
  ShieldCheck,
  Eye,
  Activity
} from "lucide-react"
import { apiClient } from "@/lib/apiClient"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { logger } from "@/lib/logger"
import { AdminLayout } from "@/components/admin-layout"
import { CompanyDetailDrawer } from "@/components/admin/CompanyDetailDrawer"
import { formatDistanceToNow } from "date-fns"

interface CompanyMember {
  id: string | number
  name: string
  email: string
  phone?: string | null
  role?: string
  position?: string | null
  department?: string | null
  is_active?: boolean
  is_verified?: boolean
  created_at?: string
}

interface Company {
  id: number
  company_id: string
  company_name: string
  owner_id: number
  owner_name: string
  owner_email: string
  plan_id: number
  plan_name: string
  status: string // 'active', 'suspended'
  created_at: string
  hr_accounts?: CompanyMember[]
  employees?: CompanyMember[]
  customers?: CompanyMember[]
  counts?: { hr: number; employees: number; customers: number }
}

const PLAN_LABELS: Record<number, string> = {
  1: "Starter",
  2: "Professional",
  3: "Enterprise",
}

function getPlanLabel(company: Company): string {
  return PLAN_LABELS[company.plan_id] || company.plan_name || `Unmapped plan (${company.plan_id})`
}

function safeDistance(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return "Recently"
    return formatDistanceToNow(d, { addSuffix: true })
  } catch {
    return "Recently"
  }
}

export default function AdminCompanies() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [filterPlan, setFilterPlan] = useState("all")
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | null>(null)
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set())
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Company | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const toggleExpanded = (id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const fetchCompanies = useCallback(async (showRefreshing = false) => {
    if (showRefreshing) setIsRefreshing(true)
    try {
      const data = await apiClient<Company[]>("/api/admin/companies")
      const list = data || []
      setCompanies(list)
      if (list.length > 0 && list.length <= 5) {
        setExpandedIds(new Set(list.map((c) => c.id)))
      }
    } catch (err: any) {
      logger.error("Failed to fetch companies:", err)
      toast.error("Failed to load platform organizations")
    } finally {
      setLoading(false)
      setIsRefreshing(false)
    }
  }, [])

  useEffect(() => {
    fetchCompanies()
  }, [fetchCompanies])

  const toggleStatus = async (id: number, currentStatus: string, companyName: string) => {
    const newStatus = currentStatus === 'active' ? 'suspended' : 'active'
    setActionLoadingId(id)
    try {
      if (newStatus === 'active') {
        await apiClient(`/api/admin/companies/${id}/restore`, { method: 'POST' })
      } else {
        await apiClient(`/api/admin/companies/${id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: newStatus })
        })
      }
      setCompanies(prev => prev.map(c => c.id === id ? { ...c, status: newStatus } : c))
      toast.success(`${companyName} marked as ${newStatus === 'active' ? 'ACTIVE' : 'SUSPENDED'}`)
    } catch (err: any) {
      toast.error(err?.message || "Failed to update company status")
    } finally {
      setActionLoadingId(null)
    }
  }

  const handleDeleteCompany = async () => {
    if (!deleteTarget) return
    setDeletingId(deleteTarget.id)
    try {
      const res = await apiClient<{ success?: boolean; message?: string }>(`/api/admin/companies/${deleteTarget.id}`, {
        method: "DELETE",
      })
      setCompanies(prev => prev.filter(c => c.id !== deleteTarget.id))
      if (selectedCompanyId === deleteTarget.id) setSelectedCompanyId(null)
      toast.success(res?.message || `${deleteTarget.company_name} has been deleted`)
      setDeleteTarget(null)
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete company")
    } finally {
      setDeletingId(null)
    }
  }

  const filteredCompanies = (Array.isArray(companies) ? companies : []).filter(c => {
    const matchesSearch = 
      (c.company_name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
       c.company_id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
       c.owner_email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
       c.owner_name?.toLowerCase().includes(searchQuery.toLowerCase()))
    const matchesStatus = filterStatus === "all" || (c.status || 'active') === filterStatus
    const matchesPlan = filterPlan === "all" || String(c.plan_id) === filterPlan
    return matchesSearch && matchesStatus && matchesPlan
  })

  const activeCount = companies.filter(c => (c.status || 'active') === 'active').length
  const suspendedCount = companies.filter(c => c.status === 'suspended').length

  return (
    <AdminLayout>
      <div className="space-y-6 font-sans pb-12">
        {/* ── Header ──────────────────────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Company Registry
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
              Multi-tenant organization directory, resource quotas, and access control. Suspend, restore, or delete company accounts.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700">
              <span>Total: <strong className="text-slate-900">{companies.length}</strong></span>
              <span className="text-slate-300">•</span>
              <span className="text-emerald-700">{activeCount} Active</span>
              {suspendedCount > 0 && (
                <>
                  <span className="text-slate-300">•</span>
                  <span className="text-rose-700">{suspendedCount} Suspended</span>
                </>
              )}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchCompanies(true)}
              disabled={isRefreshing}
              className="h-9 px-3 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-xs gap-1.5 shadow-2xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-slate-500 ${isRefreshing ? "animate-spin text-indigo-600" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>
        </div>

        {/* ── Filter Toolbar ─────────────────────────────────────────────────── */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              type="text"
              placeholder="Search by company name, organization ID code, or owner email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-10 rounded-xl bg-slate-50/50 border-slate-200 text-xs font-medium focus:bg-white transition-colors"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              aria-label="Filter by Status"
              className="h-10 px-3 rounded-xl bg-slate-50/50 border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:bg-white cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="suspended">Suspended Only</option>
            </select>

            <select
              value={filterPlan}
              onChange={(e) => setFilterPlan(e.target.value)}
              aria-label="Filter by Plan"
              className="h-10 px-3 rounded-xl bg-slate-50/50 border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:bg-white cursor-pointer"
            >
              <option value="all">All Plans</option>
              <option value="1">Starter</option>
              <option value="2">Professional</option>
              <option value="3">Enterprise</option>
            </select>
          </div>
        </div>

        {/* ── Companies Data Table ───────────────────────────────────────────── */}
        <div className="rounded-2xl bg-white border border-slate-200/90 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/60 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-3.5 pl-6">Company & ID</th>
                  <th className="py-3.5">Owner & Accounts</th>
                  <th className="py-3.5">Plan Tier</th>
                  <th className="py-3.5">Status</th>
                  <th className="py-3.5">Created</th>
                  <th className="py-3.5 text-right pr-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="py-4 pl-6"><div className="h-4 w-40 bg-slate-100 rounded" /></td>
                      <td className="py-4"><div className="h-4 w-32 bg-slate-100 rounded" /></td>
                      <td className="py-4"><div className="h-4 w-16 bg-slate-100 rounded" /></td>
                      <td className="py-4"><div className="h-4 w-20 bg-slate-100 rounded" /></td>
                      <td className="py-4"><div className="h-4 w-24 bg-slate-100 rounded" /></td>
                      <td className="py-4 pr-6 text-right"><div className="h-4 w-16 bg-slate-100 rounded ml-auto" /></td>
                    </tr>
                  ))
                ) : filteredCompanies.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      <Building2 className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      No organizations matching your filters.
                    </td>
                  </tr>
                ) : (
                  filteredCompanies.map((c) => {
                    const isSuspended = c.status === 'suspended'
                    const isLoadingThis = actionLoadingId === c.id
                    const isExpanded = expandedIds.has(c.id)
                    const hrList = c.hr_accounts || []
                    const empList = c.employees || []
                    const custList = c.customers || []

                    return (
                      <React.Fragment key={c.id}>
                      <tr 
                        className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                        onClick={() => toggleExpanded(c.id)}
                      >
                        {/* Company Name & Code */}
                        <td className="py-3.5 pl-6">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); toggleExpanded(c.id) }}
                              className="p-1 rounded-md hover:bg-slate-200/70 text-slate-500 shrink-0"
                              aria-label={isExpanded ? `Collapse ${c.company_name} accounts` : `Expand ${c.company_name} accounts`}
                            >
                              <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? "rotate-0" : "-rotate-90"}`} />
                            </button>
                            <div className="w-8 h-8 rounded-xl bg-slate-100 group-hover:bg-indigo-50 text-slate-700 group-hover:text-indigo-600 flex items-center justify-center font-bold shrink-0 transition-colors">
                              <Building2 className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <span className="font-bold text-slate-900 truncate block group-hover:text-indigo-600 transition-colors">
                                {c.company_name}
                              </span>
                              <span className="text-[11px] font-mono text-slate-400">
                                {c.company_id || `#${c.id}`}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Owner + Counts */}
                        <td className="py-3.5">
                          <div className="min-w-0 space-y-1">
                            <span className="font-semibold text-slate-800 block truncate">
                              {c.owner_name || "N/A"}
                            </span>
                            <span className="text-[11px] text-slate-400 truncate block">
                              {c.owner_email || "No email"}
                            </span>
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              <span className="px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200 text-[10px] font-semibold">
                                HR: {hrList.length}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-semibold">
                                Emp: {empList.length}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                                Cust: {custList.length}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Plan */}
                        <td className="py-3.5">
                          <Badge className="bg-slate-100 text-slate-700 border-slate-200 text-[10px] font-bold">
                            {getPlanLabel(c)}
                          </Badge>
                        </td>

                        {/* Status */}
                        <td className="py-3.5">
                          <Badge className={
                            isSuspended
                              ? "bg-rose-50 text-rose-700 border-rose-200 text-[10px] font-bold"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-bold"
                          }>
                            {isSuspended ? "Suspended" : "Active"}
                          </Badge>
                        </td>

                        {/* Created Date */}
                        <td className="py-3.5 text-slate-400 font-mono text-[11px]">
                          {safeDistance(c.created_at)}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 pr-6 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedCompanyId(c.id)}
                              className="h-8 px-2 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg text-xs font-semibold"
                            >
                              <Eye className="h-3.5 w-3.5 mr-1" />
                              View
                            </Button>

                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={isLoadingThis}
                              onClick={() => toggleStatus(c.id, c.status || 'active', c.company_name)}
                              className={`h-8 px-2 rounded-lg text-xs font-semibold ${
                                isSuspended
                                  ? "text-emerald-700 hover:bg-emerald-50"
                                  : "text-amber-700 hover:bg-amber-50"
                              }`}
                            >
                              {isSuspended ? <Unlock className="h-3.5 w-3.5 mr-1" /> : <Lock className="h-3.5 w-3.5 mr-1" />}
                              {isSuspended ? "Reactivate" : "Suspend"}
                            </Button>

                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={isLoadingThis || deletingId === c.id}
                              onClick={() => setDeleteTarget(c)}
                              className="h-8 w-8 text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                              title={`Delete ${c.company_name}`}
                              aria-label={`Delete ${c.company_name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={6} className="px-6 py-4 border-t border-slate-100">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              {/* HR Accounts */}
                              <div className="rounded-xl bg-white border border-slate-200/80 p-3 space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
                                    HR Accounts ({hrList.length})
                                  </span>
                                </div>
                                {hrList.length === 0 ? (
                                  <p className="text-[11px] text-slate-400">No HR accounts</p>
                                ) : (
                                  <div className="space-y-1.5">
                                    {hrList.map((m) => (
                                      <div key={m.id} className="text-[11px] flex items-center justify-between gap-2 border-b border-slate-100 last:border-0 pb-1 last:pb-0">
                                        <div className="min-w-0">
                                          <p className="font-semibold text-slate-800 truncate">{m.name}</p>
                                          <p className="text-slate-400 truncate">{m.email}</p>
                                        </div>
                                        <Badge className="text-[9px] bg-violet-50 text-violet-700 border-violet-200 shrink-0">HR</Badge>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Employees */}
                              <div className="rounded-xl bg-white border border-slate-200/80 p-3 space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                                    Employees ({empList.length})
                                  </span>
                                </div>
                                {empList.length === 0 ? (
                                  <p className="text-[11px] text-slate-400">No employee accounts</p>
                                ) : (
                                  <div className="space-y-1.5">
                                    {empList.map((m) => (
                                      <div key={m.id} className="text-[11px] flex items-center justify-between gap-2 border-b border-slate-100 last:border-0 pb-1 last:pb-0">
                                        <div className="min-w-0">
                                          <p className="font-semibold text-slate-800 truncate">{m.name}</p>
                                          <p className="text-slate-400 truncate">{m.email}{m.position ? ` · ${m.position}` : ""}</p>
                                        </div>
                                        <Badge className="text-[9px] bg-blue-50 text-blue-700 border-blue-200 shrink-0">{m.role || "employee"}</Badge>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Customers */}
                              <div className="rounded-xl bg-white border border-slate-200/80 p-3 space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                                    Customers ({custList.length})
                                  </span>
                                </div>
                                {custList.length === 0 ? (
                                  <p className="text-[11px] text-slate-400">No customer accounts</p>
                                ) : (
                                  <div className="space-y-1.5">
                                    {custList.map((m) => (
                                      <div key={m.id} className="text-[11px] flex items-center justify-between gap-2 border-b border-slate-100 last:border-0 pb-1 last:pb-0">
                                        <div className="min-w-0">
                                          <p className="font-semibold text-slate-800 truncate">{m.name}</p>
                                          <p className="text-slate-400 truncate">{m.email}{m.phone ? ` · ${m.phone}` : ""}</p>
                                        </div>
                                        <Badge className="text-[9px] bg-emerald-50 text-emerald-700 border-emerald-200 shrink-0">Customer</Badge>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                      </React.Fragment>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Slide-Over Company Deep-Dive Drawer ─────────────────────────────── */}
        <CompanyDetailDrawer
          companyId={selectedCompanyId}
          isOpen={Boolean(selectedCompanyId)}
          onClose={() => setSelectedCompanyId(null)}
        />

        {/* ── Delete Company Confirmation Modal ──────────────────────────────── */}
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4" onClick={() => deletingId === null && setDeleteTarget(null)}>
            <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Delete Company Account</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Are you sure you want to delete <strong className="text-slate-900">{deleteTarget.company_name}</strong> ({deleteTarget.company_id})?
                  </p>
                </div>
              </div>
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3 leading-relaxed">
                This will deactivate the company, revoke all active sessions, and anonymize all associated user accounts ({deleteTarget.owner_email || "owner"}). Statutory audit/invoice records remain preserved.
              </p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={deletingId === deleteTarget.id}
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-xl text-xs"
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={deletingId === deleteTarget.id}
                  onClick={handleDeleteCompany}
                  className="rounded-xl text-xs gap-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deletingId === deleteTarget.id ? "Deleting..." : "Delete Company"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
