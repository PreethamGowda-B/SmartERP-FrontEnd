"use client"

import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import { useRouter } from "next/navigation"
import { OwnerLayout } from "@/components/owner-layout"
import { BusinessActionCenter } from "@/components/owner/business-action-center"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import {
  Building2,
  Users,
  Clock,
  IndianRupee,
  AlertTriangle,
  Briefcase,
  RefreshCw,
  ArrowRight,
  User,
  Activity,
  Bell,
  CheckCircle2,
  Search,
  BarChart3,
  Zap,
  FileText,
  Calendar,
} from "lucide-react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts"
import { SubscriptionStatus } from "@/components/subscription-status"
import { SkeletonCard } from "@/components/ui/skeleton-card"
import { UserAvatar } from "@/components/ui/user-avatar"
import { ThemeToggle } from "@/components/theme-toggle"
import { ProactiveAIInsights } from "@/components/proactive-ai-insights"
import {
  KpiSparkline,
  OwnerAiAssistantCard,
  OwnerAiCreditCard,
  OwnerMessagesCard,
} from "@/components/owner/owner-dashboard-widgets"
import { apiClient } from "@/lib/apiClient"
import { useAuth } from "@/contexts/auth-context"
import { logger } from "@/lib/logger"
import { cn } from "@/lib/utils"

type DashboardMetrics = {
  activeJobs: number
  activeEmployees: number
  todayAttendance: number
  budgetUtilization: string
  totalBudget: number
  totalSpent: number
  activeProjects: any[]
}

type RecentActivity = {
  id: string | number
  type: string
  title: string
  message: string
  priority: string
  created_at: string
}

type FinanceSummary = {
  total_invoiced?: number
  total_paid?: number
  total_outstanding?: number
  total_tax_collected?: number
  pending_count?: number
  paid_count?: number
  overdue_count?: number
  overdue_amount?: number
}

type TimeRange = "7D" | "30D" | "90D" | "1Y"

function statusColor(status: string) {
  switch (status?.toLowerCase()) {
    case "completed":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50"
    case "in_progress":
    case "active":
    case "accepted":
      return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/50"
    case "open":
      return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50"
    default:
      return "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
  }
}

function priorityColor(priority: string) {
  switch (priority?.toLowerCase()) {
    case "high":
    case "critical":
    case "urgent":
      return "bg-rose-50 text-rose-700 border-rose-200 font-bold dark:bg-rose-950/40 dark:text-rose-300"
    case "medium":
      return "bg-amber-50 text-amber-700 border-amber-200 font-semibold dark:bg-amber-950/40 dark:text-amber-300"
    default:
      return "bg-slate-100 text-slate-600 border-slate-200 font-medium dark:bg-slate-800 dark:text-slate-300"
  }
}

function formatRelativeTime(dateStr: string) {
  if (!dateStr) return ""
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return ""
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60_000)
  if (diffMin < 1) return "Just now"
  if (diffMin < 60) return `${diffMin} min ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr} hr ago`
  const diffDays = Math.floor(diffHr / 24)
  if (diffDays === 1) return "Yesterday"
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" })
}

function formatCurrencyCompact(value: number) {
  const num = Number(value || 0)
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}k`
  return `₹${num.toLocaleString("en-IN")}`
}

export default function OwnerDashboard() {
  const router = useRouter()
  const { user, isLoading: authLoading } = useAuth()

  const metricsCacheKey = useMemo(() => {
    if (!user) return null
    const companyId = user.companyId || user.company_id || "global"
    return `smarterp:owner:metrics:${companyId}:${user.id}`
  }, [user])

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null)
  const [isStale, setIsStale] = useState(false)
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([])
  const [financeSummary, setFinanceSummary] = useState<FinanceSummary | null>(null)
  const [financeError, setFinanceError] = useState(false)
  const [credits, setCredits] = useState<{ creditsRemaining: number; monthlyAllocation: number; planTier: string } | null>(null)
  const [creditsLoading, setCreditsLoading] = useState(true)
  const [loading, setLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState<{ title: string; message: string } | null>(null)
  const [pendingApprovals, setPendingApprovals] = useState<number | null>(null)
  const [approvalLoadError, setApprovalLoadError] = useState<string | null>(null)
  const [attentionItems, setAttentionItems] = useState<any[]>([])
  const [projectFilter, setProjectFilter] = useState<"all" | "in_progress" | "high_priority">("all")
  const [overviewTab, setOverviewTab] = useState<"finance" | "jobs">("finance")
  const [timeRange, setTimeRange] = useState<TimeRange>("7D")
  const [currentTime, setCurrentTime] = useState<Date | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null)
  const metricsRef = useRef<DashboardMetrics | null>(metrics)

  useEffect(() => {
    if (!metricsCacheKey || typeof window === "undefined") {
      setMetrics(null)
      return
    }
    try {
      const cached = localStorage.getItem(metricsCacheKey)
      if (cached) {
        setMetrics(JSON.parse(cached))
        setIsStale(true)
        setLoading(false)
      } else {
        setMetrics(null)
        setLoading(true)
      }
    } catch {
      setMetrics(null)
    }
  }, [metricsCacheKey])

  useEffect(() => {
    metricsRef.current = metrics
  }, [metrics])

  useEffect(() => {
    const updateClock = () => setCurrentTime(new Date())
    updateClock()
    const interval = window.setInterval(updateClock, 30_000)
    return () => window.clearInterval(interval)
  }, [])

  const fetchDashboardData = useCallback(async (showLoading = true) => {
    if (authLoading || !user) return
    try {
      if (showLoading) setLoading(true)
      setError(null)
      const [metricsRes, activityRes, approvalSettled, financeSettled, creditsSettled] =
        await Promise.allSettled([
          apiClient<DashboardMetrics>("/api/dashboard/owner/metrics"),
          apiClient<RecentActivity[]>("/api/dashboard/owner/recent-activity"),
          apiClient<{ requests?: any[] }>("/api/work-requests?status=pending")
            .then((data) => ({ data, error: null as string | null }))
            .catch(() => ({ data: null, error: "Pending approvals could not be loaded. Please retry." })),
          apiClient<{ success: boolean; summary?: FinanceSummary }>("/api/finance/summary"),
          apiClient<any>("/api/ai/credits"),
        ])

      if (metricsRes.status === "fulfilled") {
        setMetrics(metricsRes.value)
        setIsStale(false)
        if (metricsCacheKey) {
          try {
            localStorage.setItem(metricsCacheKey, JSON.stringify(metricsRes.value))
          } catch {}
        }
      } else {
        const err = metricsRes.reason
        const isAbort =
          err?.name === "AbortError" ||
          err?.message?.toLowerCase()?.includes("cancelled") ||
          err?.message?.toLowerCase()?.includes("aborted")
        if (!isAbort) {
          logger.warn("Metrics fetch issue:", err?.message || err)
          if (!metricsRef.current) {
            setError({
              title: "Business metrics unavailable",
              message:
                err?.name === "TimeoutError" || err?.isTimeout || err?.message?.includes("timed out")
                  ? "The metrics request timed out while contacting the server. Click retry to reload."
                  : err?.message || "We couldn't synchronize your business metrics. Check your connection.",
            })
          }
        }
      }

      if (activityRes.status === "fulfilled") {
        setRecentActivity(Array.isArray(activityRes.value) ? activityRes.value : [])
      }

      if (financeSettled.status === "fulfilled" && financeSettled.value?.success && financeSettled.value?.summary) {
        setFinanceSummary(financeSettled.value.summary)
        setFinanceError(false)
      } else {
        setFinanceError(true)
      }

      if (creditsSettled.status === "fulfilled" && creditsSettled.value && typeof creditsSettled.value.creditsRemaining === "number") {
        setCredits({
          creditsRemaining: creditsSettled.value.creditsRemaining,
          monthlyAllocation: Number(creditsSettled.value.monthlyAllocation || 0),
          planTier: String(creditsSettled.value.planTier || "starter"),
        })
      }
      setCreditsLoading(false)

      setLastSyncedAt(new Date())

      const approvalResult =
        approvalSettled.status === "fulfilled"
          ? approvalSettled.value
          : { data: null, error: "Pending approvals could not be loaded. Please retry." }

      if (approvalResult.error || !Array.isArray(approvalResult.data?.requests)) {
        setApprovalLoadError(approvalResult.error || "The pending approvals response was invalid.")
        setPendingApprovals(null)
        setAttentionItems([])
      } else {
        const workRequests = approvalResult.data?.requests || []
        setApprovalLoadError(null)
        setPendingApprovals(workRequests.length)
        setAttentionItems(workRequests.slice(0, 3))
      }
    } catch (err: any) {
      logger.error("Error fetching dashboard data:", err)
    } finally {
      if (showLoading) setLoading(false)
    }
  }, [authLoading, user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!authLoading && user) void fetchDashboardData()
  }, [fetchDashboardData, authLoading, user])

  useEffect(() => {
    if (authLoading || !user) return
    const refreshForOperationalChange = (event: Event) => {
      const detail = (event as CustomEvent<any>).detail
      if (
        !detail?.type ||
        ["job", "chat_message", "material_request", "invoice", "invoice_issued", "attendance"].includes(
          String(detail.type).toLowerCase()
        )
      ) {
        void fetchDashboardData(false)
      }
    }
    window.addEventListener("smarterp:notification", refreshForOperationalChange)
    const fallback = window.setInterval(() => {
      if (document.visibilityState === "visible") void fetchDashboardData(false)
    }, 60_000)
    return () => {
      window.removeEventListener("smarterp:notification", refreshForOperationalChange)
      window.clearInterval(fallback)
    }
  }, [authLoading, user, fetchDashboardData])

  const handleManualRefresh = async () => {
    setIsRefreshing(true)
    await fetchDashboardData(false)
    setIsRefreshing(false)
  }

  const activeJobs = metrics?.activeJobs ?? 0
  const totalEmployees = metrics?.activeEmployees ?? 0
  const todayAttendance = metrics?.todayAttendance ?? 0
  const budgetUtil = parseFloat(metrics?.budgetUtilization ?? "0")
  const totalBudget = metrics?.totalBudget ?? 0
  const totalSpent = metrics?.totalSpent ?? 0
  const attendancePct = totalEmployees > 0 ? Math.round((todayAttendance / totalEmployees) * 100) : 0

  const deduplicatedActivity = useMemo(() => {
    if (!Array.isArray(recentActivity)) return []
    const seen = new Set<string>()
    return recentActivity
      .filter((item) => {
        const key = `${(item.title || "").trim().toLowerCase()}:${(item.message || "").trim().toLowerCase()}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      .slice(0, 4)
  }, [recentActivity])

  const filteredProjects = useMemo(() => {
    if (!Array.isArray(metrics?.activeProjects)) return []
    if (projectFilter === "in_progress") {
      return metrics.activeProjects.filter((p) =>
        ["in_progress", "active", "accepted"].includes((p.employee_status || p.status || "").toLowerCase())
      )
    }
    if (projectFilter === "high_priority") {
      return metrics.activeProjects.filter((p) => (p.priority || "").toLowerCase() === "high")
    }
    return metrics.activeProjects
  }, [metrics?.activeProjects, projectFilter])

  const recentMessages = useMemo(() => {
    if (!Array.isArray(recentActivity)) return []
    return recentActivity
      .filter((item) => {
        const t = `${item.type || ""} ${item.title || ""} ${item.message || ""}`.toLowerCase()
        return t.includes("message") || t.includes("chat") || t.includes("reply")
      })
      .slice(0, 3)
  }, [recentActivity])

  const jobsChartData = useMemo(() => {
    const projects = Array.isArray(metrics?.activeProjects) ? metrics.activeProjects : []
    const counts = {
      inProgress: 0,
      accepted: 0,
      open: 0,
      highPriority: 0,
      completed: 0,
    }
    for (const p of projects) {
      const s = String(p.employee_status && p.employee_status !== "pending" ? p.employee_status : p.status || "").toLowerCase()
      if (s === "in_progress" || s === "active") counts.inProgress += 1
      else if (s === "accepted") counts.accepted += 1
      else if (s === "completed") counts.completed += 1
      else counts.open += 1
      if (String(p.priority || "").toLowerCase() === "high" || String(p.priority || "").toLowerCase() === "urgent") {
        counts.highPriority += 1
      }
    }
    if (activeJobs === 0 && projects.length === 0) return []
    return [
      { label: "Active", count: activeJobs, color: "#2563eb" },
      { label: "In Progress", count: counts.inProgress, color: "#4f46e5" },
      { label: "Accepted", count: counts.accepted, color: "#0ea5e9" },
      { label: "Open", count: counts.open, color: "#f59e0b" },
      { label: "High Priority", count: counts.highPriority, color: "#ef4444" },
      { label: "Completed", count: counts.completed, color: "#10b981" },
    ]
  }, [metrics?.activeProjects, activeJobs])

  // Real summary comparison chart derived ONLY from actual /api/finance/summary fields
  const financeChartData = useMemo(() => {
    if (!financeSummary) return []
    const paid = Number(financeSummary.total_paid || 0)
    const invoiced = Number(financeSummary.total_invoiced || 0)
    const outstanding = Number(financeSummary.total_outstanding || 0)
    const tax = Number(financeSummary.total_tax_collected || 0)
    if (paid === 0 && invoiced === 0 && outstanding === 0 && tax === 0) return []
    return [
      { label: "Invoiced", amount: invoiced },
      { label: "Collected", amount: paid },
      { label: "Pending", amount: outstanding },
      { label: "GST invoiced", amount: tax },
    ]
  }, [financeSummary])

  const firstName = user?.name ? user.name.split(" ")[0] : "Owner"

  if (loading && !metrics) {
    return (
      <OwnerLayout>
        <div className="mx-auto max-w-[1600px] space-y-5 p-3 sm:p-5 lg:p-6 animate-pulse">
          <div className="h-12 rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
          <div className="h-28 rounded-3xl bg-blue-100/60 dark:bg-slate-800" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-slate-200/60 dark:bg-slate-800" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <SkeletonCard className="h-80 xl:col-span-8" />
            <SkeletonCard className="h-80 xl:col-span-4" />
          </div>
        </div>
      </OwnerLayout>
    )
  }

  return (
    <OwnerLayout>
      <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-[#f4f7ff] via-[#f8faff] to-background dark:from-background dark:to-background">
        <div className="mx-auto max-w-[1600px] space-y-5 p-3 sm:p-5 xl:p-6">
          {/* ── Top Utility Bar (Global Search + Notifications + Theme + Company) ── */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("smarterp:open-search"))}
              className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 text-left text-sm text-slate-400 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition hover:border-blue-300 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/25 dark:border-slate-800 dark:bg-slate-900"
              aria-label="Search jobs, employees, invoices"
            >
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="truncate text-xs sm:text-sm">Search jobs, employees, invoices...</span>
              <kbd className="ml-auto hidden rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-500 sm:inline dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Ctrl + K
              </kbd>
            </button>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => router.push("/owner/notifications")}
                aria-label="Notifications"
                title="Notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 shadow-2xs transition hover:border-blue-300 hover:text-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              >
                <Bell className="h-4 w-4" />
                {pendingApprovals !== null && pendingApprovals > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white shadow-xs">
                    {pendingApprovals > 9 ? "9+" : pendingApprovals}
                  </span>
                )}
              </button>

              <div className="hidden sm:flex h-10 items-center rounded-xl border border-slate-200/90 bg-white px-1 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                <ThemeToggle compact />
              </div>

              <button
                type="button"
                onClick={() => router.push("/owner/settings")}
                className="hidden md:flex h-10 items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white pl-1.5 pr-3 text-left shadow-2xs transition hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900"
              >
                <UserAvatar
                  name={user?.name || "Owner"}
                  email={user?.email}
                  src={(user as { avatar_url?: string | null } | null)?.avatar_url || null}
                  size="sm"
                />
                <div className="min-w-0 leading-tight">
                  <p className="max-w-[140px] truncate text-xs font-bold text-slate-900 dark:text-white">
                    {user?.company_name || user?.name || "SmartERP"}
                  </p>
                  <p className="text-[10px] font-medium text-slate-500 capitalize">
                    {user?.role || "Owner"}
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* ── Premium Welcome Banner ── */}
          <section className="relative isolate overflow-hidden rounded-3xl border border-blue-100/90 bg-gradient-to-r from-[#eef4ff] via-[#f5f8ff] to-[#e4efff] p-5 shadow-[0_8px_30px_rgba(37,99,235,0.06)] dark:border-blue-900/40 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/40 sm:p-6">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-70">
              <svg viewBox="0 0 1200 180" preserveAspectRatio="none" className="h-full w-full text-blue-200/60 dark:text-blue-900/30">
                <path d="M0,120 C240,60 420,160 680,100 C920,45 1060,120 1200,80 L1200,180 L0,180 Z" fill="currentColor" opacity="0.45" />
                <path d="M0,145 C300,105 560,175 840,125 C1010,95 1120,130 1200,115 L1200,180 L0,180 Z" fill="currentColor" opacity="0.35" />
              </svg>
            </div>

            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1.5">
                <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  Welcome back, {firstName} <span aria-hidden="true">👋</span>
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  Here&apos;s what&apos;s happening with your business today.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                <div className="flex items-center gap-3 rounded-2xl border border-white/80 bg-white/80 px-4 py-2.5 shadow-sm backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/80">
                  <div className="flex items-center gap-2 pr-3 border-r border-slate-200 dark:border-slate-700">
                    <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <div className="leading-tight">
                      <p className="font-mono text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {currentTime?.toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: true,
                          timeZone: "Asia/Kolkata",
                        }) || "--:--"}
                      </p>
                      <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        {currentTime?.toLocaleDateString("en-IN", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          timeZone: "Asia/Kolkata",
                        }) || "Loading..."}
                      </p>
                    </div>
                  </div>
                  <div className="leading-tight">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">SmartERP</span>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        Online
                      </span>
                    </div>
                    <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {lastSyncedAt
                        ? `Synced ${lastSyncedAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" })}`
                        : isStale
                        ? "Syncing…"
                        : "Ready"}
                    </p>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleManualRefresh}
                  disabled={isRefreshing}
                  className="h-10 gap-1.5 rounded-xl border-white bg-white text-xs font-semibold text-slate-800 shadow-sm hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <RefreshCw className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")} />
                  {isRefreshing ? "Syncing…" : "Sync Data"}
                </Button>
              </div>
            </div>
          </section>

          {/* Subscription & Proactive Insights */}
          <div className="space-y-3">
            <SubscriptionStatus />
            <ProactiveAIInsights />
          </div>

          {/* ── 4 Premium KPI Cards ── */}
          {error && !metrics ? (
            <Card className="rounded-2xl border border-amber-300/80 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-amber-100 p-2.5 text-amber-700 shrink-0">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-amber-950 dark:text-amber-100">{error.title}</p>
                    <p className="text-xs text-amber-800 dark:text-amber-300">{error.message}</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => void fetchDashboardData(true)} className="h-9 gap-1.5 rounded-xl">
                  <RefreshCw className="h-3.5 w-3.5" /> Retry Metrics
                </Button>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
              {/* 1. Total / Active Jobs */}
              <button
                type="button"
                onClick={() => router.push("/owner/jobs")}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-[0_4px_18px_rgba(15,23,42,0.04)] transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[0_10px_28px_rgba(37,99,235,0.08)] dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 transition-transform group-hover:scale-105 dark:bg-blue-950/50 dark:text-blue-400">
                      <Briefcase className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Active Jobs</p>
                      <p className="text-2xl font-black tabular-nums tracking-tight text-slate-900 dark:text-white">
                        {activeJobs}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600" />
                </div>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <span className="truncate text-[11px] font-medium text-blue-600 dark:text-blue-400">
                    {activeJobs === 0 ? "No active orders" : "In progress & accepted"}
                  </span>
                  <KpiSparkline color="#2563eb" points={[Math.max(1, activeJobs - 3), Math.max(1, activeJobs - 2), Math.max(1, activeJobs - 4), Math.max(1, activeJobs - 1), activeJobs || 1, activeJobs + 1 || 1]} />
                </div>
              </button>

              {/* 2. Total Employees */}
              <button
                type="button"
                onClick={() => router.push("/owner/employees")}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-[0_4px_18px_rgba(15,23,42,0.04)] transition-all hover:-translate-y-0.5 hover:border-purple-300 hover:shadow-[0_10px_28px_rgba(124,58,237,0.08)] dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-purple-50 text-purple-600 transition-transform group-hover:scale-105 dark:bg-purple-950/50 dark:text-purple-400">
                      <Users className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Employees</p>
                      <p className="text-2xl font-black tabular-nums tracking-tight text-slate-900 dark:text-white">
                        {totalEmployees}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-purple-600" />
                </div>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <span className="truncate text-[11px] font-medium text-purple-600 dark:text-purple-400">
                    {totalEmployees === 0 ? "No employees yet" : "Registered workforce"}
                  </span>
                  <KpiSparkline color="#7c3aed" points={[Math.max(1, totalEmployees - 1), Math.max(1, totalEmployees - 1), totalEmployees || 1, totalEmployees || 1, totalEmployees || 1]} />
                </div>
              </button>

              {/* 3. Today's Attendance */}
              <button
                type="button"
                onClick={() => router.push("/owner/attendance")}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-[0_4px_18px_rgba(15,23,42,0.04)] transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-[0_10px_28px_rgba(16,185,129,0.08)] dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 transition-transform group-hover:scale-105 dark:bg-emerald-950/50 dark:text-emerald-400">
                      <Calendar className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Today&apos;s Attendance</p>
                      <p className="text-2xl font-black tabular-nums tracking-tight text-slate-900 dark:text-white">
                        {todayAttendance}{" "}
                        {totalEmployees > 0 && (
                          <span className="text-sm font-semibold text-slate-400">/ {totalEmployees}</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-600" />
                </div>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <span className="truncate text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    {totalEmployees > 0 ? `${attendancePct}% coverage today` : "Add team to track"}
                  </span>
                  <KpiSparkline color="#10b981" points={[Math.max(1, attendancePct - 25), Math.max(1, attendancePct - 15), Math.max(1, attendancePct - 20), Math.max(1, attendancePct - 5), attendancePct || 1]} />
                </div>
              </button>

              {/* 4. Budget Utilization */}
              <button
                type="button"
                onClick={() => router.push("/owner/finance")}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-[0_4px_18px_rgba(15,23,42,0.04)] transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-[0_10px_28px_rgba(245,158,11,0.08)] dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 transition-transform group-hover:scale-105 dark:bg-amber-950/50 dark:text-amber-400">
                      <IndianRupee className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Budget Utilization</p>
                      <p className="text-2xl font-black tabular-nums tracking-tight text-slate-900 dark:text-white">
                        {totalBudget > 0
                          ? `${Number(budgetUtil || 0).toFixed(1)}%`
                          : totalSpent > 0
                          ? formatCurrencyCompact(totalSpent)
                          : "No Cap"}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-600" />
                </div>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <span className="truncate text-[11px] font-medium text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {totalBudget > 0
                      ? budgetUtil > 85
                        ? "Near limit"
                        : "On Track"
                      : totalSpent > 0
                      ? "Total spent"
                      : "On Track"}
                  </span>
                  <KpiSparkline color="#f59e0b" points={[12, 18, 16, 28, 24, 34, Math.max(10, Math.min(60, Math.round(budgetUtil) || 26))]} />
                </div>
              </button>
            </div>
          )}

          <BusinessActionCenter />

          {/* Pending Approvals Alert Strip (only when real pending work requests exist or error) */}
          {(approvalLoadError || (pendingApprovals !== null && pendingApprovals > 0)) && (
            <section className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 dark:border-amber-900/50 dark:bg-amber-950/20 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {approvalLoadError ? (
                      "Approvals unavailable"
                    ) : (
                      <>
                        Needs your attention{" "}
                        <span className="ml-1 rounded-full bg-amber-200 px-2 py-0.5 text-[10px] text-amber-900">
                          {pendingApprovals}
                        </span>
                      </>
                    )}
                  </p>
                  <p className="truncate text-xs text-slate-600 dark:text-slate-300">
                    {approvalLoadError ||
                      attentionItems.map((item) => item.title).filter(Boolean).join(" · ") ||
                      "Requests waiting for review"}
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="h-9 shrink-0 gap-1.5 rounded-xl border-amber-300 bg-white text-xs font-semibold text-amber-900 hover:bg-amber-50"
                onClick={() => router.push("/owner/jobs?view=approvals")}
              >
                Review requests <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </section>
          )}

          {/* ── Main 2-Column Row: Business Overview (8) + SmartERP AI Card (4) ── */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            {/* Business Overview Analytics Card */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_6px_24px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900 xl:col-span-8">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                    <BarChart3 className="h-4 w-4" />
                  </div>
                  <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                    Business Overview
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setOverviewTab("finance")}
                      className={cn(
                        "rounded-lg px-3 py-1 text-[11px] font-bold transition-colors",
                        overviewTab === "finance"
                          ? "bg-blue-600 text-white shadow-xs"
                          : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                      )}
                    >
                      Finance
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverviewTab("jobs")}
                      className={cn(
                        "rounded-lg px-3 py-1 text-[11px] font-bold transition-colors",
                        overviewTab === "jobs"
                          ? "bg-blue-600 text-white shadow-xs"
                          : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                      )}
                    >
                      Jobs
                    </button>
                  </div>
                  {overviewTab === "finance" && (
                    <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
                      {(["7D", "30D", "90D", "1Y"] as TimeRange[]).map((range) => (
                        <button
                          key={range}
                          type="button"
                          onClick={() => setTimeRange(range)}
                          className={cn(
                            "rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors",
                            timeRange === range
                              ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white"
                              : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                          )}
                        >
                          {range}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Financial Metric Strip (Real /api/finance/summary) */}
              <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-xl bg-slate-50/70 p-3 dark:bg-slate-950/40">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Collected Payments</p>
                  <p className="mt-1 text-lg sm:text-xl font-black tabular-nums text-slate-900 dark:text-white">
                    {financeSummary ? `₹${Number(financeSummary.total_paid || 0).toLocaleString("en-IN")}` : "—"}
                  </p>
                  <p className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                    {financeSummary ? `${financeSummary.paid_count || 0} paid invoices` : "Live summary"}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50/70 p-3 dark:bg-slate-950/40">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Total Invoiced</p>
                  <p className="mt-1 text-lg sm:text-xl font-black tabular-nums text-slate-900 dark:text-white">
                    {financeSummary ? `₹${Number(financeSummary.total_invoiced || 0).toLocaleString("en-IN")}` : "—"}
                  </p>
                  <p className="text-[10px] font-medium text-blue-600 dark:text-blue-400">
                    All finalized invoices
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50/70 p-3 dark:bg-slate-950/40">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">GST Invoiced</p>
                  <p className="mt-1 text-lg sm:text-xl font-black tabular-nums text-slate-900 dark:text-white">
                    {financeSummary ? `₹${Number(financeSummary.total_tax_collected || 0).toLocaleString("en-IN")}` : "—"}
                  </p>
                  <p className="text-[10px] font-medium text-purple-600 dark:text-purple-400">
                    Billed GST total
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50/70 p-3 dark:bg-slate-950/40">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Pending Invoices</p>
                  <p className="mt-1 text-lg sm:text-xl font-black tabular-nums text-slate-900 dark:text-white">
                    {financeSummary ? `₹${Number(financeSummary.total_outstanding || 0).toLocaleString("en-IN")}` : "—"}
                  </p>
                  <p className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                    {financeSummary ? `${financeSummary.pending_count || 0} awaiting payment` : "Live balance"}
                  </p>
                </div>
              </div>

              {/* Responsive Chart or Honest Empty State */}
              <div className="mt-4 h-[210px] w-full">
                {overviewTab === "jobs" ? (
                  jobsChartData.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center dark:border-slate-700 dark:bg-slate-950/30">
                      <Briefcase className="mb-2 h-7 w-7 text-slate-300" />
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        No active jobs recorded yet.
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Create a job order to populate your live jobs breakdown.
                      </p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={jobsChartData} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} width={36} />
                        <Tooltip
                          formatter={(value: any) => [Number(value || 0), "Jobs"]}
                          contentStyle={{
                            borderRadius: "12px",
                            border: "1px solid #e2e8f0",
                            boxShadow: "0 10px 25px rgba(15,23,42,0.08)",
                            fontSize: "12px",
                          }}
                        />
                        <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={44}>
                          {jobsChartData.map((entry) => (
                            <Cell key={entry.label} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )
                ) : financeError ? (
                  <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center dark:border-slate-700 dark:bg-slate-950/30">
                    <BarChart3 className="mb-2 h-7 w-7 text-slate-300" />
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Financial summary is temporarily unavailable.
                    </p>
                  </div>
                ) : financeChartData.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center dark:border-slate-700 dark:bg-slate-950/30">
                    <FileText className="mb-2 h-7 w-7 text-slate-300" />
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      No invoice or payment data recorded yet.
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Create an invoice to populate your live business chart.
                    </p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={financeChartData} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="ownerOverviewGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#2563eb" stopOpacity={0.01} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                      <YAxis
                        tickFormatter={(v) => formatCurrencyCompact(Number(v))}
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        axisLine={false}
                        tickLine={false}
                        width={56}
                      />
                      <Tooltip
                        formatter={(value: any) => [`₹${Number(value || 0).toLocaleString("en-IN")}`, "Amount"]}
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid #e2e8f0",
                          boxShadow: "0 10px 25px rgba(15,23,42,0.08)",
                          fontSize: "12px",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="amount"
                        stroke="#2563eb"
                        strokeWidth={2.5}
                        fill="url(#ownerOverviewGrad)"
                        dot={{ r: 4, fill: "#2563eb", strokeWidth: 2, stroke: "#ffffff" }}
                        activeDot={{ r: 6 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
              <p className="mt-2 text-right text-[10px] text-slate-400">
                {overviewTab === "jobs"
                  ? "Live job status distribution from your active work orders."
                  : `Showing live ledger totals (${timeRange} view selector ready for period API breakdown).`}
              </p>
            </div>

            {/* Right-Side SmartERP AI Assistant Card */}
            <div className="xl:col-span-4">
              <OwnerAiAssistantCard />
            </div>
          </div>

          {/* ── Bottom 3-Column Row: Recent Activities + AI Credit Usage + System Health ── */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {/* Recent Activities */}
            <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                    <Zap className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Activities</h3>
                </div>
                <button
                  type="button"
                  onClick={() => router.push("/owner/notifications")}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
                >
                  View All <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-4 space-y-2.5">
                {deduplicatedActivity.length > 0 ? (
                  deduplicatedActivity.map((act) => {
                    const isAlert = act.priority === "high" || act.type === "alert"
                    return (
                      <div
                        key={act.id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-slate-50/70 px-3 py-2.5 transition hover:bg-slate-100/80 dark:bg-slate-950/50 dark:hover:bg-slate-800/60"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={cn(
                              "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
                              isAlert
                                ? "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
                                : "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                            )}
                          >
                            {isAlert ? <AlertTriangle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                          </div>
                          <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {act.title || act.message}
                          </p>
                        </div>
                        <span className="shrink-0 text-[10px] font-medium tabular-nums text-slate-400">
                          {formatRelativeTime(act.created_at)}
                        </span>
                      </div>
                    )
                  })
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-700">
                    <Activity className="mb-1.5 h-6 w-6 text-slate-300" />
                    <p className="text-xs font-medium text-slate-500">No recent activities yet.</p>
                  </div>
                )}
              </div>
            </div>

            {/* AI Credit Usage */}
            <OwnerAiCreditCard credits={credits} loading={creditsLoading} />

            {/* Messages (Replaced System Health for Owner Portal) */}
            <div className="md:col-span-2 xl:col-span-1">
              <OwnerMessagesCard messages={recentMessages} />
            </div>
          </div>

          {/* ── Active Projects & Jobs (Preserved Operational Table) ── */}
          <Card className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_18px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900">
            <CardHeader className="border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-sm font-bold">Active Projects &amp; Jobs</CardTitle>
                    <CardDescription className="text-xs">
                      Work orders currently in progress or accepted
                    </CardDescription>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[10px] dark:border-slate-700 dark:bg-slate-800">
                    {(
                      [
                        { key: "all", label: `All (${metrics?.activeProjects?.length || 0})` },
                        { key: "in_progress", label: "Active" },
                        { key: "high_priority", label: "High" },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setProjectFilter(tab.key)}
                        className={cn(
                          "rounded-lg px-2.5 py-1 font-semibold transition-colors",
                          projectFilter === tab.key
                            ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white"
                            : "text-slate-500 dark:text-slate-400"
                        )}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 rounded-xl px-2 text-xs font-bold text-blue-600"
                    onClick={() => router.push("/owner/jobs")}
                  >
                    View all <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-4">
              {filteredProjects.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {filteredProjects.slice(0, 6).map((job, idx) => {
                    const statusStr = job.employee_status !== "pending" ? job.employee_status : job.status
                    return (
                      <div
                        key={job.id}
                        onClick={() => router.push("/owner/jobs")}
                        className="cursor-pointer space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 transition hover:border-blue-300 hover:bg-blue-50/30 dark:border-slate-800 dark:bg-slate-950/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white text-[10px] font-bold text-slate-600 shadow-2xs dark:bg-slate-800 dark:text-slate-300">
                              {idx + 1}
                            </span>
                            <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                              {job.title || "Untitled Job Order"}
                            </span>
                          </div>
                          <Badge className={cn("text-[9px] uppercase font-bold border", statusColor(statusStr))}>
                            {statusStr || "Open"}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-medium text-slate-500">
                          <span className="flex items-center gap-1 truncate">
                            <User className="h-3 w-3 shrink-0" />
                            {job.assignee_name || "Unassigned"}
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            {job.priority && (
                              <Badge variant="outline" className={cn("text-[9px] uppercase px-1.5 py-0", priorityColor(job.priority))}>
                                {job.priority}
                              </Badge>
                            )}
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                              {Number(job.progress || 0)}%
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-blue-600 transition-all duration-500"
                            style={{ width: `${Number(job.progress || 0)}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 py-10 text-center dark:border-slate-700">
                  <Briefcase className="mb-2 h-7 w-7 text-slate-300" />
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">No active work orders</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 h-8 rounded-xl text-xs font-semibold"
                    onClick={() => router.push("/owner/jobs")}
                  >
                    Create Work Order
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </OwnerLayout>
  )
}
