"use client"

import React, { useState } from "react"
import { useRouter } from "next/navigation"
import {
  Send,
  Briefcase,
  CalendarCheck,
  CreditCard,
  Package,
  BarChart3,
  Cpu,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowRight,
  Activity,
  Database,
  Server,
  Clock,
  Zap,
} from "lucide-react"
import { cn } from "@/lib/utils"

/** Clean inline SVG sparkline used inside Owner KPI cards. */
export function KpiSparkline({
  color = "#2563eb",
  points = [18, 24, 21, 32, 29, 41, 46],
}: {
  color?: string
  points?: number[]
}) {
  const max = Math.max(...points, 1)
  const min = Math.min(...points, 0)
  const range = Math.max(max - min, 1)
  const width = 96
  const height = 28
  const stepX = width / Math.max(points.length - 1, 1)

  const coords = points.map((val, idx) => {
    const x = idx * stepX
    const y = height - 4 - ((val - min) / range) * (height - 8)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  const polylinePoints = coords.join(" ")
  const areaPath = `M 0,${height} L ${coords.join(" L ")} L ${width},${height} Z`

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-7 w-24 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <path d={areaPath} fill={color} fillOpacity="0.12" />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polylinePoints}
      />
    </svg>
  )
}

/** Circular SVG progress ring for AI Credit Usage. */
export function CreditUsageRing({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0))
  const size = 96
  const stroke = 9
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (clamped / 100) * circumference

  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id="ownerCreditRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          className="text-slate-100 dark:text-slate-800"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#ownerCreditRingGrad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
          {Math.round(clamped)}%
        </span>
      </div>
    </div>
  )
}

const AI_QUICK_ACTIONS = [
  { label: "Job Details", icon: Briefcase, prompt: "Show my active jobs and recent status updates.", scope: "auto" },
  { label: "Attendance", icon: CalendarCheck, prompt: "Give me today's attendance summary.", scope: "attendance" },
  { label: "Payroll", icon: CreditCard, prompt: "Show our payroll overview and pending leaves.", scope: "payroll" },
  { label: "Inventory", icon: Package, prompt: "Check low stock inventory items.", scope: "inventory" },
  { label: "Financial Report", icon: BarChart3, prompt: "Summarize our revenue, collected payments, and pending invoices.", scope: "finance" },
  { label: "CNC Diagnosis", icon: Cpu, prompt: "Help me diagnose a CNC machine alarm.", scope: "cnc" },
]

/** Embedded SmartERP AI assistant card matching the premium reference layout. */
export function OwnerAiAssistantCard() {
  const [prompt, setPrompt] = useState("")

  const launchAi = (text: string, scope = "auto") => {
    window.dispatchEvent(
      new CustomEvent("smarterp:ai-prompt", {
        detail: { prompt: text.trim(), scope },
      })
    )
    setPrompt("")
  }

  return (
    <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-indigo-100/90 bg-gradient-to-br from-white via-indigo-50/40 to-blue-50/60 p-5 shadow-[0_6px_24px_rgba(37,99,235,0.06)] dark:border-indigo-900/40 dark:from-slate-900 dark:via-indigo-950/20 dark:to-slate-900">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <h3 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              SmartERP AI
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Online
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Your intelligent ERP assistant
          </p>
        </div>
        <img
          src="/ai/smarterp-ai-robot.png"
          alt="SmartERP AI Assistant"
          className="h-20 w-20 shrink-0 object-contain drop-shadow-md select-none sm:h-24 sm:w-24"
          loading="lazy"
        />
      </div>

      {/* Prompt Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          launchAi(prompt || "Give me a business overview for today.")
        }}
        className="mt-3 flex items-center gap-2 rounded-2xl border border-blue-200/80 bg-white p-1.5 pl-3.5 shadow-sm focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-950"
      >
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder='Ask "Show active jobs"...'
          aria-label="Ask SmartERP AI"
          className="min-w-0 flex-1 bg-transparent text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
        />
        <button
          type="submit"
          aria-label="Open SmartERP AI with prompt"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm transition hover:bg-blue-500 active:scale-95"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {/* Quick Action Pills */}
      <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {AI_QUICK_ACTIONS.map((action) => {
          const Icon = action.icon
          return (
            <button
              key={action.label}
              type="button"
              onClick={() => launchAi(action.prompt, action.scope)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/90 px-2.5 py-2 text-left text-[11px] font-semibold text-slate-700 shadow-2xs transition hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-700"
            >
              <Icon className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
              <span className="truncate">{action.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Bottom AI Credit Usage card backed by live GET /api/ai/credits. */
export function OwnerAiCreditCard({
  credits,
  loading,
}: {
  credits: { creditsRemaining: number; monthlyAllocation: number; planTier: string } | null
  loading: boolean
}) {
  const router = useRouter()
  const total = credits?.monthlyAllocation ?? 0
  const remaining = credits?.creditsRemaining ?? 0
  const used = total > 0 ? Math.max(0, total - remaining) : 0
  const pct = total > 0 ? Math.round((used / total) * 100) : 0

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400">
            <Zap className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">AI Credit Usage</h3>
        </div>
        <button
          type="button"
          onClick={() => router.push("/owner/billing")}
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
        >
          View Details <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {loading ? (
        <div className="mt-4 h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
      ) : !credits || total <= 0 ? (
        <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-5 text-center dark:border-slate-700 dark:bg-slate-950/40">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            AI credit usage is unavailable for your current plan.
          </p>
        </div>
      ) : (
        <div className="mt-4 flex items-center gap-5">
          <CreditUsageRing percent={pct} />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Used Credits</div>
            <div className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
              {used.toLocaleString("en-IN")}{" "}
              <span className="text-xs font-semibold text-slate-400">
                / {total.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-blue-600 transition-all duration-700"
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {remaining.toLocaleString("en-IN")} credits left ·{" "}
              <span className="capitalize">{credits.planTier}</span> plan
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

export function OwnerMessagesCard({
  messages,
}: {
  messages: { id: string | number; title: string; message: string; created_at: string }[]
}) {
  const router = useRouter()

  const formatTime = (dateStr: string) => {
    if (!dateStr) return ""
    const d = new Date(dateStr)
    if (Number.isNaN(d.getTime())) return ""
    const diffMin = Math.floor((Date.now() - d.getTime()) / 60_000)
    if (diffMin < 1) return "Just now"
    if (diffMin < 60) return `${diffMin}m ago`
    const diffHr = Math.floor(diffMin / 60)
    if (diffHr < 24) return `${diffHr}h ago`
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })
  }

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400">
            <Send className="h-3.5 w-3.5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Messages</h3>
        </div>
        <button
          type="button"
          onClick={() => router.push("/owner/messages")}
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
        >
          Open Messages <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-4 space-y-2.5 flex-1">
        {messages.length > 0 ? (
          messages.slice(0, 3).map((msg) => (
            <button
              key={msg.id}
              type="button"
              onClick={() => router.push("/owner/messages")}
              className="flex w-full items-center justify-between gap-3 rounded-xl bg-slate-50/70 px-3 py-2.5 text-left transition hover:bg-blue-50/70 dark:bg-slate-950/50 dark:hover:bg-slate-800/60"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                  {msg.title || "New message"}
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {msg.message}
                </p>
              </div>
              <span className="shrink-0 text-[10px] font-medium tabular-nums text-slate-400">
                {formatTime(msg.created_at)}
              </span>
            </button>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-5 text-center dark:border-slate-700 dark:bg-slate-950/40">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Team &amp; Customer Chat
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Message employees, HR, or customers directly.
            </p>
            <button
              type="button"
              onClick={() => router.push("/owner/messages")}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-blue-500"
            >
              <Send className="h-3 w-3" /> Open Inbox
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export type SystemHealthSnapshot = {
  status: string
  database?: string
  redis?: string
  ai?: string
  responseTimeMs: number | null
}

/** Bottom System Health card displaying honest live telemetry from /api/health. */
export function OwnerSystemHealthCard({
  health,
  loading,
}: {
  health: SystemHealthSnapshot | null
  loading: boolean
}) {
  const isHealthy = (val?: string) => {
    const s = String(val || "").toLowerCase()
    return s === "ok" || s === "healthy" || s === "connected" || s === "ready" || s === "up"
  }

  const allOk =
    health &&
    isHealthy(health.status) &&
    (!health.database || isHealthy(health.database)) &&
    (!health.redis || isHealthy(health.redis))

  const items = [
    {
      label: "Database",
      value: health?.database ? (isHealthy(health.database) ? "Healthy" : "Check") : health ? "Unknown" : "—",
      ok: Boolean(health?.database && isHealthy(health.database)),
      icon: Database,
    },
    {
      label: "Redis Cache",
      value: health?.redis ? (isHealthy(health.redis) ? "Healthy" : "Check") : health ? "Unknown" : "—",
      ok: Boolean(health?.redis && isHealthy(health.redis)),
      icon: Server,
    },
    {
      label: "API Service",
      value: health ? (isHealthy(health.status) ? "Healthy" : "Degraded") : "—",
      ok: Boolean(health && isHealthy(health.status)),
      icon: Activity,
    },
    {
      label: "Response Time",
      value: health?.responseTimeMs != null ? `${health.responseTimeMs}ms` : "—",
      ok: health?.responseTimeMs != null && health.responseTimeMs < 1500,
      icon: Clock,
    },
  ]

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            <Activity className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">System Health</h3>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold border",
            loading
              ? "border-slate-200 bg-slate-50 text-slate-500"
              : allOk
              ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-300"
          )}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", loading ? "bg-slate-400" : allOk ? "bg-emerald-500" : "bg-amber-500")} />
          {loading ? "Checking…" : allOk ? "All Systems Operational" : "Status Unverified"}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <div key={item.label} className="space-y-0.5 rounded-xl bg-slate-50/70 p-2.5 dark:bg-slate-950/50">
              <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                {item.ok ? (
                  <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" />
                ) : (
                  <AlertCircle className="h-3 w-3 text-slate-400 shrink-0" />
                )}
                <span className="truncate">{item.label}</span>
              </div>
              <p
                className={cn(
                  "text-xs font-bold tabular-nums",
                  item.ok ? "text-emerald-600 dark:text-emerald-400" : "text-slate-700 dark:text-slate-300"
                )}
              >
                {item.value}
              </p>
            </div>
          )
        })}
      </div>

      <div className="mt-3">
        <svg viewBox="0 0 320 28" className="h-7 w-full overflow-hidden" aria-hidden="true">
          <path
            d="M0,22 Q40,16 80,19 T160,12 T240,16 T320,9 L320,28 L0,28 Z"
            fill="#10b981"
            fillOpacity="0.10"
          />
          <path
            d="M0,22 Q40,16 80,19 T160,12 T240,16 T320,9"
            fill="none"
            stroke="#10b981"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  )
}
