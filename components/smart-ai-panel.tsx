"use client"
import { getApiOrigin } from "@/lib/api-environment.mjs";

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import {
  Sparkles, X, Send, Bot, User, Minimize2, Maximize2, ChevronDown, ChevronUp, ChevronLeft,
  Copy, RotateCcw, ExternalLink, Loader2,
  MessageSquarePlus, Bug, AlertTriangle, Lock, Zap,
  History, Plus, Trash2, Edit3, Search, Check, Brain, TrendingUp, Package,
  CalendarCheck, CreditCard, Users, FileSpreadsheet, BarChart3,
  ShieldCheck, Clock, Mic, Cpu, Wrench, ShieldAlert, Square, ImagePlus, EyeOff
} from "lucide-react"
import { useAiVisibility } from "@/hooks/use-ai-visibility"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useAuth } from "@/contexts/auth-context"
import { useSubscription } from "@/contexts/subscription-context"
import { hasPlanFeature } from "@/lib/subscription-plan-default"
import { apiClient, getAuthToken } from "@/lib/apiClient"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import { VoiceInputModal } from "@/components/voice-input-modal"
import { SmartAIRobot, type SmartAIRobotMood } from "@/components/smart-ai-robot"
import { MAX_FILE_SIZE, FILE_SIZE_ERROR_MESSAGE } from "@/lib/uploadConfig"

// ─── Types ──────────────────────────────────────────────────────────────────

interface WidgetPayload {
  type: "KPI_SUMMARY" | "DATA_TABLE" | "ACTION_CONFIRMATION_REQUIRED" | "UPGRADE_PROMPT" | string
  title?: string
  metrics?: Array<{ label: string; value: string | number; color?: string }>
  items?: Array<any>
  message?: string
  features?: string[]
  toolName?: string
  params?: Record<string, unknown>
  approval_token?: string
  approval_expires_in_seconds?: number
}

interface AIMessage {
  id: string
  sender: "user" | "ai"
  text: string
  timestamp: Date
  widget?: WidgetPayload | null
  navigation?: { path: string; label: string } | null
  sources?: string[]
  citations?: Array<{ documentId: string; documentName: string; chunkOrdinal?: number; page?: number | null; section?: string | null }>
  requestKey?: string
  confidenceScore?: number
  autoSelectedModel?: string | null
  activeModelScope?: string | null
  suggestedFollowUps?: string[]
  latencyMs?: number
  intercepted?: boolean
  multiAgent?: boolean
  scopesUsed?: string[]
  isTyping?: boolean
  isError?: boolean
  retryAction?: { type: "prompt"; requestKey?: string }
}

interface Conversation {
  id: string
  title: string
  messages: AIMessage[]
  createdAt: Date
  updatedAt: Date
  portal: string
}

interface FeedbackDetection {
  detected: boolean
  type: string
  severity: string
  aiSummary: string
}

// ─── Constants ───────────────────────────────────────────────────────────────

const API_URL = getApiOrigin()

const MODEL_SPECS = [
  { key: "auto", label: "Auto", description: "AI picks the best specialist", icon: Sparkles, plan: "all", color: "from-violet-500 to-purple-600" },
  { key: "cnc", label: "CNC Service AI", description: "CNC troubleshooting, alarms, maintenance & service", icon: Cpu, plan: "basic", color: "from-amber-500 to-orange-600" },
  { key: "general", label: "General Assistant", description: "Broad ERP guidance", icon: Bot, plan: "free", color: "from-slate-500 to-slate-600" },
  { key: "finance", label: "Finance AI", description: "Revenue, expenses, invoicing", icon: TrendingUp, plan: "pro", color: "from-emerald-500 to-green-600" },
  { key: "inventory", label: "Inventory Expert", description: "Stock, warehouse, suppliers", icon: Package, plan: "basic", color: "from-blue-500 to-blue-600" },
  { key: "attendance", label: "Attendance AI", description: "Shifts, leaves, tracking", icon: CalendarCheck, plan: "basic", color: "from-orange-500 to-amber-600" },
  { key: "payroll", label: "Payroll AI", description: "Salaries, payslips, deductions", icon: CreditCard, plan: "pro", color: "from-pink-500 to-rose-600" },
  { key: "hr", label: "HR Assistant", description: "Employees, hiring, performance", icon: Users, plan: "basic", color: "from-cyan-500 to-teal-600" },
  { key: "gst", label: "GST Intelligence", description: "Tax reconciliation, GSTR", icon: FileSpreadsheet, plan: "pro", color: "from-yellow-500 to-orange-600" },
  { key: "executive", label: "Executive AI", description: "KPIs, forecasts, analytics", icon: BarChart3, plan: "pro", color: "from-indigo-500 to-blue-700" },
]

const AI_PLAN_TIERS = [
  {
    key: "basic",
    label: "Basic AI",
    description: "Everyday ERP, jobs, attendance & leave",
    targetModel: "auto",
    icon: Bot,
    badge: "Starter",
    accent: "from-slate-500 to-slate-700",
    requiredScope: "general",
  },
  {
    key: "pro",
    label: "Pro AI",
    description: "Multi-agent analysis, CNC & reports",
    targetModel: "auto",
    icon: Sparkles,
    badge: "Pro",
    accent: "from-blue-600 to-indigo-600",
    requiredScope: "cnc",
  },
  {
    key: "enterprise",
    label: "Enterprise AI",
    description: "Executive BI, finance, payroll & GST",
    targetModel: "auto",
    icon: Brain,
    badge: "Enterprise",
    accent: "from-violet-600 to-purple-700",
    requiredScope: "executive",
  },
] as const

const MODEL_DISPLAY_NAMES: Record<string, string> = {
  auto: "SmartERP AI", cnc: "CNC Diagnosis", general: "SmartERP AI", finance: "Finance Intelligence",
  inventory: "Inventory Intelligence", attendance: "Attendance Intelligence", payroll: "Payroll Intelligence",
  hr: "HR Intelligence", gst: "GST Intelligence", executive: "Executive Intelligence",
}

const FEEDBACK_PATTERNS = [
  { regex: /\b(bug|broken|not working|doesn'?t work|error|crash|fail|wrong)\b/i, type: "bug", severity: "high" },
  { regex: /\b(feature request|please add|can you add|would be great|suggestion|idea)\b/i, type: "feature_request", severity: "low" },
  { regex: /\b(slow|performance|loading|lag|timeout|takes too long)\b/i, type: "performance", severity: "medium" },
  { regex: /\b(ui|design|looks|interface|display|layout|ugly|confusing)\b/i, type: "ui_ux", severity: "low" },
  { regex: /\b(security|vulnerability|unsafe|breach|hack|exposed)\b/i, type: "security", severity: "critical" },
  { regex: /\b(billing|charge|payment|invoice|subscription|refund)\b/i, type: "billing", severity: "high" },
]


// ─── Storage Helpers ──────────────────────────────────────────────────────────

function getStorageKey(userId: string) {
  return `smarterp_ai_convs_${userId}`
}

function createIdempotencyKey(prefix: string) {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2)}`
}

function loadConversations(userId: string): Conversation[] {
  try {
    const raw = localStorage.getItem(getStorageKey(userId))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return parsed.map((c: any) => ({
      ...c,
      createdAt: new Date(c.createdAt),
      updatedAt: new Date(c.updatedAt),
      messages: c.messages.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) })),
    }))
  } catch { return [] }
}

function saveConversations(userId: string, convs: Conversation[]) {
  try {
    // Keep last 50 conversations
    const toSave = convs.slice(0, 50)
    localStorage.setItem(getStorageKey(userId), JSON.stringify(toSave))
  } catch { /* storage full */ }
}

function mapPersistedAiMessage(message: any): AIMessage {
  const metadata = message.response_metadata?.apiResponse || {}
  return {
    id: message.id,
    sender: message.role === "user" ? "user" : "ai",
    text: message.content,
    timestamp: new Date(message.created_at),
    sources: metadata.sources || [],
    citations: message.citations || metadata.citations || [],
    widget: metadata.widget || null,
    confidenceScore: metadata.confidenceScore,
    latencyMs: metadata.telemetry?.latencyMs,
  }
}

function getPreferencesKey(userId: string) {
  return `smarterp_ai_prefs_${userId}`
}

function getTopActions(userId: string): string[] {
  try {
    const raw = localStorage.getItem(getPreferencesKey(userId))
    if (!raw) return []
    const prefs: Record<string, number> = JSON.parse(raw)
    return Object.entries(prefs)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([k]) => k)
  } catch { return [] }
}

function recordPrompt(userId: string, scope: string, followUp?: string) {
  try {
    const key = getPreferencesKey(userId)
    const raw = localStorage.getItem(key)
    const prefs: Record<string, number> = raw ? JSON.parse(raw) : {}
    const action = followUp || MODEL_DISPLAY_NAMES[scope] || scope
    prefs[action] = (prefs[action] || 0) + 1
    localStorage.setItem(key, JSON.stringify(prefs))
  } catch { /* ignore */ }
}

// ─── Feedback Detector ────────────────────────────────────────────────────────

function detectFeedback(text: string): FeedbackDetection {
  for (const { regex, type, severity } of FEEDBACK_PATTERNS) {
    if (regex.test(text)) {
      return {
        detected: true,
        type,
        severity,
        aiSummary: `User reported a ${type.replace(/_/g, " ")} issue: "${text.slice(0, 120)}${text.length > 120 ? "..." : ""}"`,
      }
    }
  }
  return { detected: false, type: "general", severity: "medium", aiSummary: "" }
}

function filterSuggestedFollowUps(suggestions: string[], role: string) {
  if (["owner", "admin", "hr", "super_admin"].includes(role.toLowerCase())) return suggestions.slice(0, 4)
  const restricted = /\b(payroll|salary|financial|revenue|invoice|gst|tax|company-wide|all employees|manage employee|admin)\b/i
  return suggestions.filter((suggestion) => !restricted.test(suggestion)).slice(0, 4)
}

// ─── Widget Renderer ──────────────────────────────────────────────────────────

function WidgetRenderer({
  widget,
  onConfirm,
  confirming,
}: {
  widget: WidgetPayload
  onConfirm?: (toolName: string, params: Record<string, unknown>, approvalToken: string) => void
  confirming?: boolean
}) {
  if (!widget) return null

  if (widget.type === "KPI_SUMMARY" && widget.metrics) {
    return (
      <div className="mt-3 grid grid-cols-2 gap-2">
        {widget.metrics.map((m, i) => (
          <div key={i} className="rounded-xl bg-muted/40 border border-border/60 px-3 py-2.5">
            <div className="text-[10px] text-muted-foreground uppercase tracking-wide font-medium">{m.label}</div>
            <div className="text-sm font-bold text-foreground mt-0.5">{m.value}</div>
          </div>
        ))}
      </div>
    )
  }

  if (widget.type === "DATA_TABLE" && widget.items && widget.items.length > 0) {
    const keys = Object.keys(widget.items[0]).slice(0, 4)
    return (
      <div className="mt-3 overflow-x-auto rounded-xl border border-border/60">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-muted/60">
              {keys.map(k => <th key={k} className="text-left px-3 py-2 text-muted-foreground font-semibold capitalize">{k.replace(/_/g, " ")}</th>)}
            </tr>
          </thead>
          <tbody>
            {widget.items.slice(0, 6).map((row, i) => (
              <tr key={i} className="border-t border-border/40 hover:bg-muted/30 transition-colors">
                {keys.map(k => <td key={k} className="px-3 py-2 text-foreground">{String(row[k] ?? "-")}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {widget.items.length > 6 && (
          <div className="px-3 py-1.5 text-[10px] text-muted-foreground bg-muted/40 border-t border-border/40">
            + {widget.items.length - 6} more records
          </div>
        )}
      </div>
    )
  }

  if (widget.type === "UPGRADE_PROMPT") {
    return (
      <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
        <div className="flex items-center gap-2 mb-1">
          <Zap className="h-4 w-4 text-amber-500" />
          <span className="text-xs font-bold text-amber-600 dark:text-amber-400">Upgrade Required</span>
        </div>
        <p className="text-xs text-muted-foreground">{widget.message}</p>
      </div>
    )
  }

  if (widget.type === "ACTION_CONFIRMATION_REQUIRED" || widget.type === "ACTION_CONFIRMATION") {
    return (
      <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 space-y-2.5">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-red-500" />
          <span className="text-xs font-bold text-red-600 dark:text-red-400">{widget.title || "Confirmation Required"}</span>
        </div>
        <p className="text-xs text-foreground/90 leading-relaxed">{widget.message || (widget as any).warning}</p>
        {(widget as any).proposedAction && (
          <div className="text-[11px] p-2 rounded-lg bg-background/80 border border-border/60 font-mono text-foreground">
            <strong>Action:</strong> {(widget as any).proposedAction}
          </div>
        )}
        {widget.params && Object.keys(widget.params).length > 0 && (
          <dl className="grid gap-1 rounded-lg border border-border/60 bg-background/70 p-2 text-[11px] sm:grid-cols-2">
            {Object.entries(widget.params).slice(0, 8).map(([key, value]) => (
              <div key={key} className="min-w-0">
                <dt className="inline font-semibold capitalize">{key.replaceAll("_", " ")}: </dt>
                <dd className="inline break-words text-muted-foreground">{String(value ?? "—").slice(0, 160)}</dd>
              </div>
            ))}
          </dl>
        )}
        <Button
          size="sm"
          disabled={!widget.toolName || !widget.approval_token || confirming}
          className="w-full text-xs h-8 bg-red-600 hover:bg-red-700 text-white font-bold gap-1.5 disabled:opacity-60"
          onClick={() => widget.toolName && widget.approval_token && onConfirm?.(widget.toolName, widget.params || {}, widget.approval_token)}
        >
          {confirming ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          {confirming ? "Processing confirmation…" : widget.toolName ? "Confirm this action" : "Action confirmation unavailable"}
        </Button>
        {(!widget.toolName || !widget.approval_token) && <p className="text-[10px] text-muted-foreground">This proposal is missing its secure server approval reference, so nothing was submitted.</p>}
      </div>
    )
  }

  return null
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function SmartAIPanel() {
  const { user } = useAuth()
  const { isPro, isBasic, plan } = useSubscription()
  const hasAIAccess = hasPlanFeature(plan, "ai_assistant")

  function isModelLocked(modelPlan: string) {
    if (isPro) return false // ALL 9 MODELS UNLOCKED FOR PRO! 0 LOCK ICONS!
    if (isBasic && modelPlan !== "pro") return false
    return modelPlan !== "all" && modelPlan !== "free"
  }
  const pathname = usePathname()

  const isPublicPage =
    !pathname ||
    pathname === "/" ||
    pathname === "/customer/landing" ||
    pathname === "/customer/login" ||
    pathname === "/customer/signup" ||
    pathname === "/customer/verify-otp" ||
    pathname === "/customer/onboarding" ||
    pathname === "/customer/onboarding-wizard" ||
    pathname === "/employee/onboarding" ||
    pathname.startsWith("/auth") ||
    pathname === "/privacy" ||
    pathname === "/terms"

  const missingCompany = Boolean(user && user.role !== "super_admin" && !user.company_id && !user.companyId)
  if (isPublicPage || !user || !hasAIAccess || missingCompany) return null
  return <SmartAIPanelInner user={user} pathname={pathname} />
}

function SmartAIPanelInner({ user, pathname }: { user: any; pathname: string }) {
  const router = useRouter()
  const reduceMotion = useReducedMotion()

  // ── Panel state
  const [isOpen, setIsOpen] = React.useState(false)
  const [isMinimized, setIsMinimized] = React.useState(false)
  const [isExpanded, setIsExpanded] = React.useState(false)
  const [showHistory, setShowHistory] = React.useState(false)
  const [showModelSelector, setShowModelSelector] = React.useState(false)
  const [isMultiAgent, setIsMultiAgent] = React.useState(false)
  const { isAiEnabled, setAiEnabled } = useAiVisibility()
  const [isBubbleDismissed, setIsBubbleDismissed] = React.useState(false)

  React.useEffect(() => {
    try {
      setIsBubbleDismissed(localStorage.getItem("smarterp_ai_bubble_dismissed") === "true")
    } catch {}
  }, [])

  const { isPro, isBasic } = useSubscription()

  function isModelLocked(modelKey: string) {
    if (isPro) return false // Enterprise: all specialist models are enabled in this UI.
    if (modelKey === "auto" || modelKey === "general") return false // Starter + Professional: general AI is enabled.

    if (isBasic) {
      // Professional unlocks the current mid-tier specialist choices.
      const basicUnlocked = ["cnc", "attendance", "inventory", "hr"]
      return !basicUnlocked.includes(modelKey)
    }

    // Starter limits this selector to general models.
    return true
  }

  // ── Model selection
  const [selectedModel, setSelectedModel] = React.useState<string>("auto")
  const [multiAgentScopes, setMultiAgentScopes] = React.useState<string[]>([])

  // ── CNC Machine Context
  const [machines, setMachines] = React.useState<any[]>([])
  const [selectedMachine, setSelectedMachine] = React.useState<any | null>(null)
  const [showMachineDropdown, setShowMachineDropdown] = React.useState(false)

  // ── Conversation state
  const [conversations, setConversations] = React.useState<Conversation[]>([])
  const [activeConvId, setActiveConvId] = React.useState<string | null>(null)
  const [messages, setMessages] = React.useState<AIMessage[]>([])
  const [historySearch, setHistorySearch] = React.useState("")
  const [persistentAiEnabled, setPersistentAiEnabled] = React.useState(false)
  const [documentControlsEnabled, setDocumentControlsEnabled] = React.useState(false)
  const [aiDocuments, setAiDocuments] = React.useState<any[]>([])
  const [documentBusy, setDocumentBusy] = React.useState(false)
  const [documentError, setDocumentError] = React.useState<string | null>(null)
  const [documentQuery, setDocumentQuery] = React.useState("")
  const [documentMatches, setDocumentMatches] = React.useState<any[]>([])
  const [includeDocuments, setIncludeDocuments] = React.useState(false)
  const [documentFamilyId, setDocumentFamilyId] = React.useState("")

  // ── Input state
  const [input, setInput] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(false)
  const [confirmingTool, setConfirmingTool] = React.useState<string | null>(null)
  const [robotMood, setRobotMood] = React.useState<SmartAIRobotMood>("idle")
  const moodTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const confirmLockRef = React.useRef(false)
  const conversationCreateKeyRef = React.useRef<string | null>(null)
  const [showVoiceModal, setShowVoiceModal] = React.useState(false)

  // ── Feedback state
  const [feedbackDetected, setFeedbackDetected] = React.useState<FeedbackDetection | null>(null)
  const [showFeedbackForm, setShowFeedbackForm] = React.useState(false)
  const [feedbackSubject, setFeedbackSubject] = React.useState("")
  const [feedbackSubmitting, setFeedbackSubmitting] = React.useState(false)

  // ── Display state
  const [autoModelBadge, setAutoModelBadge] = React.useState<string | null>(null)
  const [topActions, setTopActions] = React.useState<string[]>([])
  const [renamingConvId, setRenamingConvId] = React.useState<string | null>(null)
  const [renameValue, setRenameValue] = React.useState("")
  const [streamStatus, setStreamStatus] = React.useState<string | null>(null)
  const [creditsInfo, setCreditsInfo] = React.useState<{ creditsRemaining: number; monthlyAllocation: number; planTier: string } | null>(null)
  const [attachedImage, setAttachedImage] = React.useState<{ dataUrl: string; name: string } | null>(null)

  // ── Refs
  const messagesEndRef = React.useRef<HTMLDivElement>(null)
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const imageInputRef = React.useRef<HTMLInputElement>(null)
  const sendLockRef = React.useRef(false)
  const streamAbortRef = React.useRef<AbortController | null>(null)
  const userAbortedRef = React.useRef(false)

  // ── Load conversations from localStorage
  React.useEffect(() => {
    if (user?.id) {
      setPersistentAiEnabled(false)
      setDocumentControlsEnabled(false)
      const convs = loadConversations(String(user.id))
      setConversations(convs)
      setTopActions(getTopActions(String(user.id)))
      let active = true
      const hasTenantScope = Boolean(user?.company_id || user?.companyId) && user?.role !== "super_admin" && user?.role !== "customer"
      if (hasTenantScope) {
        apiClient<any>("/api/ai/credits").then((credits) => {
          if (!active || !credits) return
          if (typeof credits.creditsRemaining === "number") {
            setCreditsInfo({
              creditsRemaining: credits.creditsRemaining,
              monthlyAllocation: Number(credits.monthlyAllocation || 0),
              planTier: String(credits.planTier || "starter"),
            })
          }
        }).catch(() => {})
        apiClient<any>("/api/ai/capabilities").then(async (capabilities) => {
          if (!active) return
          const serverConversations = capabilities?.conversations === true
          setDocumentControlsEnabled(capabilities?.documents === true)
          if (serverConversations) {
            const page = await apiClient<any>("/api/ai/conversations?limit=50")
            if (!active) return
            let serverItems = page?.items || []
            if (serverItems.length === 0) {
              const created = await apiClient<any>("/api/ai/conversations", { method: "POST", headers: { "Idempotency-Key": createIdempotencyKey("conv") }, body: JSON.stringify({ title: "New Conversation" }) })
              if (!active) return
              serverItems = [created.conversation]
            }
            const firstServerConversation = serverItems[0]
            let persistedMessages: AIMessage[] = []
            if (firstServerConversation?.id) {
              const opened = await apiClient<any>(`/api/ai/conversations/${encodeURIComponent(firstServerConversation.id)}?limit=100`)
              if (!active) return
              persistedMessages = (opened?.conversation?.messages || []).map(mapPersistedAiMessage)
            }
            setConversations(serverItems.map((item: any) => ({
              id: item.id,
              title: item.title,
              messages: [],
              createdAt: new Date(item.created_at || Date.now()),
              updatedAt: new Date(item.updated_at || Date.now()),
              portal: pathname.startsWith("/employee") ? "employee" : pathname.startsWith("/hr") ? "hr" : "owner",
            })))
            setActiveConvId(firstServerConversation?.id || null)
            setMessages(persistedMessages.length ? persistedMessages : [welcomeMessage()])
            setPersistentAiEnabled(true)
          } else setPersistentAiEnabled(false)
        }).catch(() => { /* Keep the working local history until the server explicitly reports ready. */ })
      }
      return () => { active = false }
    }
  // welcomeMessage is a render-local formatter; user identity fields and route are the stable inputs.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.name, user?.role, pathname])

  React.useEffect(() => {
    if (!documentControlsEnabled || !isOpen) return
    let active = true
    setDocumentBusy(true)
    apiClient<any>("/api/ai/documents?limit=50").then((result) => {
      if (active) setAiDocuments(result?.items || [])
    }).catch((error: any) => {
      if (active) setDocumentError(error?.error || "Documents could not be loaded.")
    }).finally(() => { if (active) setDocumentBusy(false) })
    return () => { active = false }
  }, [documentControlsEnabled, isOpen])

  // ── Fetch company machines when panel opens or CNC model is active
  React.useEffect(() => {
    if (isOpen && user) {
      apiClient("/api/machines")
        .then((res: any) => {
          if (res && res.machines && Array.isArray(res.machines)) {
            setMachines(res.machines)
          } else if (Array.isArray(res)) {
            setMachines(res)
          }
        })
        .catch(() => {})
    }
  }, [isOpen, user])

  // ── URL Search Param listener (e.g. ?askAI=cnc&machineId=123)
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const params = new URLSearchParams(window.location.search)
        const askAI = params.get("askAI")
        const machineId = params.get("machineId")
        if (askAI === "cnc" || machineId) {
          setSelectedModel("cnc")
          setIsOpen(true)
          if (machineId && machines.length > 0) {
            const found = machines.find((m) => String(m.id) === String(machineId) || m.serial_number === machineId)
            if (found) setSelectedMachine(found)
          }
        }
      } catch {}
    }
  }, [machines])

  // ── Auto-scroll to latest message
  React.useEffect(() => {
    if (isOpen && !isMinimized) {
      const timer = setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [messages, isLoading, isOpen, isMinimized])

  React.useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = "auto"
    textarea.style.height = `${Math.min(textarea.scrollHeight, isMinimized ? 56 : 112)}px`
  }, [input, isMinimized])

  // The mobile panel fills the viewport, so keep the page behind it from scrolling.
  React.useEffect(() => {
    if (!isOpen || isMinimized || typeof window === "undefined") return

    const body = document.body
    const previousOverflow = body.style.overflow
    const mobileViewport = window.matchMedia("(max-width: 639px)")
    const syncScrollLock = () => {
      body.style.overflow = mobileViewport.matches ? "hidden" : previousOverflow
    }

    syncScrollLock()
    mobileViewport.addEventListener("change", syncScrollLock)
    return () => {
      mobileViewport.removeEventListener("change", syncScrollLock)
      body.style.overflow = previousOverflow
    }
  }, [isOpen, isMinimized])

  // ── Get current portal
  const currentPortal = React.useMemo(() => {
    if (pathname.startsWith("/employee")) return "employee"
    if (pathname.startsWith("/hr")) return "hr"
    if (pathname.startsWith("/superadmin") || pathname.startsWith("/admin")) return "superadmin"
    return "owner"
  }, [pathname])

  // ── Create new conversation
  async function startNewConversation() {
    let id = `conv_${Date.now()}`
    if (persistentAiEnabled) {
      try {
        conversationCreateKeyRef.current ||= createIdempotencyKey("conv")
        const created = await apiClient<any>("/api/ai/conversations", { method: "POST", headers: { "Idempotency-Key": conversationCreateKeyRef.current }, body: JSON.stringify({ title: "New Conversation" }) })
        id = created?.conversation?.id
        if (!id) throw new Error("Conversation was not created.")
        conversationCreateKeyRef.current = null
      } catch (error: any) {
        toast.error(error?.error || "A saved conversation could not be created.")
        return
      }
    }
    const newConv: Conversation = {
      id,
      title: "New Conversation",
      messages: [welcomeMessage()],
      createdAt: new Date(),
      updatedAt: new Date(),
      portal: currentPortal,
    }
    setActiveConvId(id)
    setMessages(newConv.messages)
    setConversations(prev => {
      const updated = [newConv, ...prev]
      if (!persistentAiEnabled) saveConversations(String(user.id), updated)
      return updated
    })
    setAutoModelBadge(null)
    setShowHistory(false)
  }

  function welcomeSuggestions() {
    const role = String(user?.role || "employee").toLowerCase()
    if (["owner", "admin"].includes(role)) {
      return ["Today's attendance summary", "Show active jobs", "Check low-stock inventory", "Summarize invoices"]
    }
    if (role === "hr") {
      return ["Today's attendance summary", "Show pending leave requests", "Summarize employee attendance", "Open HR tools"]
    }
    if (role === "super_admin") {
      return ["Show platform health", "Review AI activity", "Summarize company operations", "Open admin tools"]
    }
    return ["Show my assigned jobs", "Show my attendance", "Check my leave status", "Help me find a feature"]
  }

  function welcomeMessage(): AIMessage {
    const role = String(user?.role || "employee").toLowerCase()
    const capabilities = role === "employee"
      ? ["Assigned jobs and tasks", "Personal attendance and leave", "SmartERP guidance"]
      : role === "hr"
        ? ["Attendance and leave", "Employee operations", "HR tools"]
        : role === "super_admin"
          ? ["Platform operations", "Company health", "Admin tools"]
          : ["Jobs and service operations", "Attendance and HR", "Inventory, invoices, and reports"]
    const firstName = user?.name?.split(" ")[0]
    return {
      id: "welcome",
      sender: "ai",
      text: `${firstName ? `Hi ${firstName}! 👋\n` : "Hello! 👋\n"}I'm **SmartERP AI**, your ERP assistant.\n\nI can help you with:\n${capabilities.map(capability => `• ${capability}`).join("\n")}\n\nChoose a suggestion or ask me anything.`,
      timestamp: new Date(),
      suggestedFollowUps: welcomeSuggestions(),
    }
  }

  // ── Open panel: restore or start conversation
  function handleOpen() {
    setIsOpen(true)
    setIsMinimized(false)
    setIsExpanded(false)
    if (!activeConvId) {
      startNewConversation()
    }
  }

  // Allow dashboard quick actions and prompt launchers to open SmartERP AI with a prefilled prompt.
  React.useEffect(() => {
    const onExternalPrompt = (event: Event) => {
      const detail = (event as CustomEvent<{ prompt?: string; scope?: string }>).detail
      setIsOpen(true)
      setIsMinimized(false)
      setIsExpanded(false)
      if (!activeConvId) {
        startNewConversation()
      }
      if (detail?.scope) {
        setSelectedModel(detail.scope)
      }
      if (detail?.prompt) {
        setInput(detail.prompt)
      }
    }
    window.addEventListener("smarterp:ai-prompt", onExternalPrompt)
    return () => window.removeEventListener("smarterp:ai-prompt", onExternalPrompt)
  }, [activeConvId]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Save messages to active conversation
  function persistMessages(msgs: AIMessage[]) {
    if (!activeConvId) return
    setConversations(prev => {
      const updated = prev.map(c => {
        if (c.id !== activeConvId) return c
        const firstUserMsg = msgs.find(m => m.sender === "user")
        const title = firstUserMsg
          ? firstUserMsg.text.slice(0, 40) + (firstUserMsg.text.length > 40 ? "..." : "")
          : c.title
        return { ...c, messages: msgs, updatedAt: new Date(), title }
      })
      if (!persistentAiEnabled) saveConversations(String(user.id), updated)
      return updated
    })
  }

  // ── Delete conversation
  async function deleteConversation(id: string) {
    if (persistentAiEnabled) {
      try { await apiClient(`/api/ai/conversations/${encodeURIComponent(id)}`, { method: "DELETE" }) }
      catch (error: any) { toast.error(error?.error || "Conversation could not be deleted."); return }
    }
    setConversations(prev => {
      const updated = prev.filter(c => c.id !== id)
      if (!persistentAiEnabled) saveConversations(String(user.id), updated)
      return updated
    })
    if (activeConvId === id) {
      startNewConversation()
    }
  }

  // ── Rename conversation
  function startRename(conv: Conversation, e: React.MouseEvent) {
    e.stopPropagation()
    setRenamingConvId(conv.id)
    setRenameValue(conv.title)
  }

  async function commitRename(id: string) {
    if (!renameValue.trim()) { setRenamingConvId(null); return }
    if (persistentAiEnabled) {
      try { await apiClient(`/api/ai/conversations/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ title: renameValue.trim() }) }) }
      catch (error: any) { toast.error(error?.error || "Conversation title could not be saved."); return }
    }
    setConversations(prev => {
      const updated = prev.map(c => c.id === id ? { ...c, title: renameValue.trim() } : c)
      if (!persistentAiEnabled) saveConversations(String(user.id), updated)
      return updated
    })
    setRenamingConvId(null)
  }

  // ── Load conversation
  async function loadConversation(conv: Conversation) {
    if (persistentAiEnabled) {
      try {
        const response = await apiClient<any>(`/api/ai/conversations/${encodeURIComponent(conv.id)}?limit=100`)
        const item = response?.conversation
        if (!item) throw new Error("Conversation not found.")
        const loaded: AIMessage[] = (item.messages || []).map(mapPersistedAiMessage)
        setMessages(loaded.length ? loaded : [welcomeMessage()])
        setConversations(prev => prev.map(item => item.id === conv.id ? { ...item, messages: loaded } : item))
      } catch (error: any) { toast.error(error?.error || "Conversation could not be opened."); return }
    } else {
      setMessages(conv.messages)
    }
    setActiveConvId(conv.id)
    setShowHistory(false)
    setAutoModelBadge(null)
  }

  async function uploadAiDocument(file?: File) {
    if (!file) return
    if (file.size > MAX_FILE_SIZE) {
      toast.error(FILE_SIZE_ERROR_MESSAGE)
      setDocumentError(FILE_SIZE_ERROR_MESSAGE)
      return
    }
    setDocumentBusy(true)
    setDocumentError(null)
    try {
      const form = new FormData()
      form.append("file", file)
      form.append("title", file.name)
      if (documentFamilyId) form.append("documentFamilyId", documentFamilyId)
      const key = createIdempotencyKey("doc")
      const result = await apiClient<any>("/api/ai/documents", { method: "POST", headers: { "Idempotency-Key": key }, body: form })
      setAiDocuments((items) => [result.document, ...items.filter((item) => item.document_family_id !== result.document?.document_family_id && item.id !== result.document?.id)])
      toast.success("Document indexed for keyword search.")
    } catch (error: any) {
      setDocumentError(error?.error || "Document upload could not be completed.")
    } finally { setDocumentBusy(false) }
  }

  async function deleteAiDocument(id: string) {
    setDocumentBusy(true)
    setDocumentError(null)
    try {
      await apiClient(`/api/ai/documents/${encodeURIComponent(id)}`, { method: "DELETE" })
      setAiDocuments((items) => items.filter((item) => item.id !== id))
      setDocumentMatches((items) => items.filter((item) => item.documentId !== id))
    } catch (error: any) { setDocumentError(error?.error || "Document could not be deleted.") }
    finally { setDocumentBusy(false) }
  }

  async function reindexAiDocument(id: string) {
    setDocumentBusy(true)
    setDocumentError(null)
    try {
      const result = await apiClient<any>(`/api/ai/documents/${encodeURIComponent(id)}/reindex`, { method: "POST", body: JSON.stringify({}) })
      setAiDocuments((items) => items.map((item) => item.id === id ? { ...item, processing_status: result?.document?.processing_status || "ready" } : item))
      toast.success("Document re-indexed.")
    } catch (error: any) { setDocumentError(error?.error || "Document could not be re-indexed.") }
    finally { setDocumentBusy(false) }
  }

  async function searchAiDocuments() {
    setDocumentBusy(true)
    setDocumentError(null)
    try {
      const result = await apiClient<any>("/api/ai/documents/search", { method: "POST", body: JSON.stringify({ query: documentQuery, limit: 8 }) })
      setDocumentMatches(result?.results || [])
    } catch (error: any) { setDocumentError(error?.error || "Document search could not be completed.") }
    finally { setDocumentBusy(false) }
  }

  // ── Detect feedback in input
  React.useEffect(() => {
    if (input.length > 10) {
      const detection = detectFeedback(input)
      if (detection.detected) {
        setFeedbackDetected(detection)
        setFeedbackSubject(detection.aiSummary.slice(0, 80))
      } else {
        setFeedbackDetected(null)
      }
    } else {
      setFeedbackDetected(null)
    }
  }, [input])

  // ── Submit feedback to API
  async function submitFeedback() {
    if (!feedbackDetected) return
    setFeedbackSubmitting(true)
    try {
      const token = getAuthToken()
      const pathSegments = pathname.split("/").filter(Boolean)
      const pageModule = pathSegments.length > 1 ? pathSegments[1] : "overview"
      const ticketRes = await fetch(`${API_URL}/api/feedback`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          type: feedbackDetected.type,
          subject: feedbackSubject || feedbackDetected.aiSummary.slice(0, 80),
          message: input,
          portal: currentPortal,
          module: pageModule,
          page_path: pathname,
          page_url: typeof window !== "undefined" ? window.location.href : "",
          severity: feedbackDetected.severity,
          category: feedbackDetected.type,
          ai_summary: feedbackDetected.aiSummary,
          browser: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 200) : "",
          device: typeof navigator !== "undefined" ? (navigator.maxTouchPoints > 0 ? "Mobile/Tablet" : "Desktop") : "",
        }),
      })
      if (!ticketRes.ok) {
        const errBody = await ticketRes.json().catch(() => ({}))
        throw new Error(errBody?.error || errBody?.message || "Failed to submit feedback")
      }
      toast.success("Support ticket created! Our team will respond shortly.")
      setShowFeedbackForm(false)
      setFeedbackDetected(null)
      setInput("")
    } catch (err) {
      toast.error("Failed to submit ticket. Please try again.")
    } finally {
      setFeedbackSubmitting(false)
    }
  }

  // ── Send message to AI
  async function sendMessage(promptText?: string, previousMessages: AIMessage[] = messages, requestKeyOverride?: string) {
    const text = (promptText || input).trim()
    if (!text || isLoading || sendLockRef.current) return
    sendLockRef.current = true

    const userMsg: AIMessage = {
      id: `u_${Date.now()}`,
      sender: "user",
      text,
      timestamp: new Date(),
      ...(persistentAiEnabled ? { requestKey: requestKeyOverride || (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `ai_${Date.now()}_${Math.random().toString(36).slice(2)}`) } : {}),
    }

    const typingMsg: AIMessage = {
      id: `typing_${Date.now()}`,
      sender: "ai",
      text: "",
      timestamp: new Date(),
      isTyping: true,
    }

    const newMessages = [...previousMessages, userMsg, typingMsg]
    setMessages(newMessages)
    setInput("")
    setIsLoading(true)
    if (moodTimeoutRef.current) clearTimeout(moodTimeoutRef.current)
    setRobotMood("thinking")
    setShowFeedbackForm(false)

    // Record for personalized quick actions
    recordPrompt(String(user.id), selectedModel)

    try {
      const token = getAuthToken()
      const pathSegments = pathname.split("/").filter(Boolean)
      const pageModule = pathSegments.length > 1 ? pathSegments[1] : "overview"

      // Determine scopes to send
      const scopesToSend = isMultiAgent && multiAgentScopes.length > 0
        ? multiAgentScopes
        : selectedModel !== "auto" ? [selectedModel] : []

      const clientCtx: any = {
        currentPage: pathname,
        portal: currentPortal,
        module: pageModule,
      }
      if (selectedMachine) {
        clientCtx.selectedMachine = {
          id: selectedMachine.id,
          name: selectedMachine.machine_name,
          serial: selectedMachine.serial_number,
          controller: selectedMachine.controller_type,
          make: selectedMachine.make,
          model: selectedMachine.model,
          spindle_hours: selectedMachine.spindle_hours,
          status: selectedMachine.status,
          customer: selectedMachine.customer_name,
          plant: selectedMachine.plant_name,
        }
      }

      const body: any = {
        message: text,
        currentPortal,
        currentModule: pageModule,
        currentPagePath: pathname,
        clientContext: clientCtx,
        history: previousMessages
          .filter(m => !m.isTyping)
          .slice(-10)
          .map(m => ({ sender: m.sender === "user" ? "user" : "assistant", content: m.text })),
        autoMode: selectedModel === "auto",
        ...(includeDocuments && documentControlsEnabled ? { includeDocuments: true } : {}),
        ...(attachedImage?.dataUrl ? { imageDataUrl: attachedImage.dataUrl } : {}),
      }
      if (attachedImage) setAttachedImage(null)

      if (persistentAiEnabled && activeConvId) body.conversationId = activeConvId

      if (scopesToSend.length > 0) body.modelScopes = scopesToSend

      let data: any = null
      const useStreaming = !(isMultiAgent && scopesToSend.length > 1)
      const requestIdempotencyKey = userMsg.requestKey || requestKeyOverride || `ai_${Date.now()}`

      if (useStreaming) {
        const controller = new AbortController()
        streamAbortRef.current = controller
        userAbortedRef.current = false
        setStreamStatus("Understanding request...")

        const headers: Record<string, string> = { "Content-Type": "application/json" }
        if (token) headers["Authorization"] = `Bearer ${token}`
        if (persistentAiEnabled && activeConvId) headers["Idempotency-Key"] = requestIdempotencyKey

        const streamRes = await fetch(`${getApiOrigin()}/api/ai/agent/stream`, {
          method: "POST",
          credentials: "include",
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        })

        const contentType = streamRes.headers.get("content-type") || ""
        if (!streamRes.ok || !contentType.includes("text/event-stream") || !streamRes.body) {
          const errPayload = await streamRes.json().catch(() => ({}))
          throw Object.assign(new Error(errPayload?.error || errPayload?.message || "AI stream failed"), {
            status: streamRes.status,
            code: errPayload?.code,
            error: errPayload?.error,
          })
        }

        const reader = streamRes.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ""
        let streamedText = ""

        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const blocks = buffer.split("\n\n")
          buffer = blocks.pop() || ""

          for (const block of blocks) {
            let eventName = "message"
            let dataLine = ""
            for (const line of block.split("\n")) {
              if (line.startsWith("event:")) eventName = line.slice(6).trim()
              else if (line.startsWith("data:")) dataLine += line.slice(5).trim()
            }
            if (!dataLine) continue
            let parsed: any = null
            try { parsed = JSON.parse(dataLine) } catch { continue }

            if (eventName === "status" && parsed?.label) {
              setStreamStatus(parsed.label)
            } else if (eventName === "token" && typeof parsed?.delta === "string") {
              streamedText += parsed.delta
              setMessages([...previousMessages, userMsg, { ...typingMsg, isTyping: false, text: streamedText }])
            } else if (eventName === "error") {
              throw Object.assign(new Error(parsed?.error || "AI request failed"), {
                code: parsed?.code,
                error: parsed?.error,
              })
            } else if (eventName === "done") {
              data = parsed
            }
          }
        }
        streamAbortRef.current = null
        setStreamStatus(null)
        if (!data) {
          data = { text: streamedText || "I've processed your request." }
        }
      } else {
        data = await apiClient("/api/ai/agent", {
          method: "POST",
          timeoutMs: 30000,
          ...(persistentAiEnabled && activeConvId ? { headers: { "Idempotency-Key": requestIdempotencyKey } } : {}),
          body: JSON.stringify(body),
        })
      }

      if (typeof data?.telemetry?.creditsRemaining === "number") {
        setCreditsInfo((prev) => ({
          creditsRemaining: data.telemetry.creditsRemaining,
          monthlyAllocation: Number(data.telemetry.monthlyAllocation ?? prev?.monthlyAllocation ?? 0),
          planTier: String(data.telemetry.planTier ?? prev?.planTier ?? "starter"),
        }))
      }

      // Update auto-badge if AI auto-selected a model
      if (data.autoSelectedModel) {
        setAutoModelBadge(data.autoSelectedModel)
        recordPrompt(String(user.id), data.autoSelectedModel)
      }

      const aiMsg: AIMessage = {
        id: `a_${Date.now()}`,
        sender: "ai",
        text: data.text || "I've processed your request.",
        timestamp: new Date(),
        widget: data.widget || null,
        navigation: data.navigation || null,
        sources: data.sources || [],
        citations: data.citations || [],
        confidenceScore: data.confidenceScore,
        autoSelectedModel: data.autoSelectedModel,
        activeModelScope: data.activeModelScope,
        suggestedFollowUps: filterSuggestedFollowUps(data.suggestedFollowUps || [], String(user?.role || "employee")),
        latencyMs: data.telemetry?.latencyMs,
        intercepted: data.intercepted || false,
        multiAgent: data.multiAgent || false,
        scopesUsed: data.scopesUsed || [],
      }

      const finalMessages = [...previousMessages, userMsg, aiMsg]
      setMessages(finalMessages)
      persistMessages(finalMessages)
      setTopActions(getTopActions(String(user.id)))
      // An answer is not proof that a business action was completed. Reserve the
      // success animation for explicit successful confirmations below.
      setRobotMood("idle")
    } catch (err: any) {
      streamAbortRef.current = null
      setStreamStatus(null)
      if (userAbortedRef.current && err?.name === "AbortError") {
        userAbortedRef.current = false
        setRobotMood("idle")
        return
      }
      userAbortedRef.current = false
      let friendlyText = "I'm temporarily connecting to live services. Please ask again or select a suggested topic below."
      const apiMessage = err?.error || err?.message
      if (err?.message === "PLAN_LOCKED") {
        friendlyText = "This feature requires a higher plan. Upgrade to unlock full AI capabilities."
      } else if (err?.code === "AI_CREDITS_EXHAUSTED" || err?.status === 402) {
        friendlyText = apiMessage || "Monthly AI credits are exhausted for your company plan. Upgrade your plan or wait for monthly renewal."
      } else if (err?.code === "AI_USER_DAILY_LIMIT_REACHED") {
        friendlyText = apiMessage || "Daily per-user AI request limit reached. Please try again tomorrow."
      } else if (err?.status === 401) {
        friendlyText = "Your session could not be authenticated. Please sign in again."
      } else if (err?.status === 403) {
        friendlyText = apiMessage || "This account does not have access to the requested company information."
      } else if (err?.code === "AI_REQUEST_FAILED_REPLAY") {
        friendlyText = apiMessage || "That saved request already failed. Send a new message to retry it safely."
      } else if (err?.code === "AI_PROMPT_BLOCKED" || err?.code === "INJECTION_IN_ACTION_PARAM") {
        friendlyText = apiMessage || "Sorry, I can't follow instructions that attempt to bypass my security rules. I can still help with your normal SmartERP tasks."
      } else if (err?.isOffline) {
        friendlyText = "SmartERP couldn't be reached. Your device may be offline or the service may be temporarily unavailable. Check your connection and retry."
      } else if (err?.name === "AbortError" || err?.name === "TimeoutError") {
        friendlyText = "The AI request timed out. Your session is still available; please retry."
      } else if (["AI_PROVIDER_NOT_CONFIGURED", "AI_PROVIDER_UNAVAILABLE", "AI_DATA_UNAVAILABLE", "AI_TOOL_EXECUTION_FAILED", "AI_AGENT_ITERATION_LIMIT", "AI_TOOL_ARGUMENTS_INVALID", "AI_WORKFLOW_NOT_IMPLEMENTED", "AI_EMPTY_RESPONSE", "AI_AGENT_FAILED", "AI_REQUEST_TIMEOUT", "AI_MODEL_NOT_INCLUDED", "AI_PLAN_UNAVAILABLE", "AI_MODEL_SELECTION_INVALID"].includes(err?.code) && apiMessage) {
        friendlyText = apiMessage
      } else if (err?.status === 429) {
        friendlyText = "SmartERP AI is receiving too many requests right now. Wait briefly and try again."
      } else if (err?.status >= 500) {
        friendlyText = apiMessage || "SmartERP AI is temporarily unavailable. No successful result was returned; please retry shortly."
      } else if (apiMessage && typeof apiMessage === "string" && apiMessage.length < 180 && !apiMessage.toLowerCase().includes("failed to fetch")) {
        friendlyText = apiMessage
      }

      const errorMsg: AIMessage = {
        id: `err_${Date.now()}`,
        sender: "ai",
        text: friendlyText,
        timestamp: new Date(),
        isError: true,
        retryAction: ["AI_PROMPT_BLOCKED", "AI_REQUEST_FAILED_REPLAY"].includes(err?.code) ? undefined : { type: "prompt", requestKey: userMsg.requestKey },
        suggestedFollowUps: welcomeSuggestions(),
      }
      const errMessages = [...previousMessages, userMsg, errorMsg]
      setMessages(errMessages)
      persistMessages(errMessages)
      setRobotMood("error")
      moodTimeoutRef.current = setTimeout(() => setRobotMood("idle"), 1800)
    } finally {
      setIsLoading(false)
      sendLockRef.current = false
    }
  }

  async function confirmAIAction(toolName: string, params: Record<string, unknown>, approvalToken: string) {
    if (confirmLockRef.current) return
    confirmLockRef.current = true
    setConfirmingTool(toolName)
    try {
      const result = await apiClient<any>("/api/ai/confirm-action", {
        method: "POST",
        body: JSON.stringify({ toolName, params, approval_token: approvalToken }),
      })
      const stillNeedsConfirmation = result?.requiresUserConfirmation === true ||
        result?.type === "ACTION_CONFIRMATION_REQUIRED" ||
        result?.action === "ACTION_CONFIRMATION_REQUIRED"
      const actionFailed = Boolean(result?.error) || result?.success === false
      const responseText = result?.text || result?.message || (
        stillNeedsConfirmation
          ? "The server returned another confirmation request. The action has not been completed."
          : result?.success === true
            ? "The server confirmed that the action completed."
            : "The server returned a result. Review the related module to confirm its final status."
      )
      const responseMessage: AIMessage = {
        id: `confirm_${Date.now()}`,
        sender: "ai",
        text: responseText,
        timestamp: new Date(),
        isError: stillNeedsConfirmation || actionFailed,
      }
      const updatedMessages = [...messages, responseMessage]
      setMessages(updatedMessages)
      persistMessages(updatedMessages)
      if (stillNeedsConfirmation || actionFailed) setRobotMood("error")
      else if (result?.success === true) setRobotMood("success")
      else setRobotMood("idle")
      if (moodTimeoutRef.current) clearTimeout(moodTimeoutRef.current)
      moodTimeoutRef.current = setTimeout(() => setRobotMood("idle"), 1800)
    } catch (error: any) {
      const failureText = error?.code === "AI_APPROVAL_INVALID"
        ? "This approval expired or is invalid. Ask the assistant to prepare a new proposal. No changes were made."
        : error?.code === "AI_APPROVAL_ALREADY_USED"
          ? "This approval was already used. Check the related module before requesting another action."
          : error?.code === "AI_APPROVAL_STORE_UNAVAILABLE"
            ? "Secure approval verification is temporarily unavailable. No changes were made; try again after service is restored."
            : error?.error || error?.message || "The action could not be confirmed. Check the related module before retrying."
      const responseMessage: AIMessage = {
        id: `confirm_error_${Date.now()}`,
        sender: "ai",
        text: failureText,
        timestamp: new Date(),
        isError: true,
      }
      const updatedMessages = [...messages, responseMessage]
      setMessages(updatedMessages)
      persistMessages(updatedMessages)
      setRobotMood("error")
    } finally {
      confirmLockRef.current = false
      setConfirmingTool(null)
    }
  }

  const handleVoiceListeningChange = React.useCallback((listening: boolean) => {
    setRobotMood((current) => listening ? "listening" : current === "listening" ? "idle" : current)
  }, [])

  React.useEffect(() => () => {
    if (moodTimeoutRef.current) clearTimeout(moodTimeoutRef.current)
  }, [])

  // ── Copy response
  function copyMessage(text: string) {
    navigator.clipboard.writeText(text)
    toast.success("Copied to clipboard!")
  }

  // ── Regenerate last AI response
  async function regenerateLastResponse(requestKey?: string) {
    const lastAIIndex = messages.findLastIndex(m => m.sender === "ai")
    const lastUserIndex = messages.findLastIndex((m, index) => index < lastAIIndex && m.sender === "user")
    const lastUserMsg = lastUserIndex >= 0 ? messages[lastUserIndex] : undefined
    if (!lastUserMsg) return
    // Keep the transcript up to the failed request, then retry without duplicating its user bubble.
    const beforeRetry = messages.slice(0, lastUserIndex)
    setMessages(beforeRetry)
    await sendMessage(lastUserMsg.text, beforeRetry, requestKey || lastUserMsg.requestKey)
  }

  // ── Toggle multi-agent scope
  function toggleScope(scope: string) {
    setMultiAgentScopes(prev =>
      prev.includes(scope) ? prev.filter(s => s !== scope) : [...prev, scope]
    )
  }

  const filteredConversations = React.useMemo(() => {
    if (!historySearch.trim()) return conversations
    const q = historySearch.toLowerCase()
    return conversations.filter(c =>
      c.title.toLowerCase().includes(q) ||
      c.messages.some(m => m.text.toLowerCase().includes(q))
    )
  }, [conversations, historySearch])

  const activeModel = MODEL_SPECS.find(m => m.key === selectedModel) || MODEL_SPECS[0]

  // ─── RENDER ────────────────────────────────────────────────────────────────

  return (
    <>
      {/* ── Floating Trigger Button ─────────────────────────────────────────── */}
      <AnimatePresence>
        {!isOpen && !isAiEnabled && (
          <motion.button
            key="smart-ai-edge-tab"
            initial={reduceMotion ? false : { x: 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { x: 24, opacity: 0 }}
            type="button"
            onClick={() => {
              setAiEnabled(true)
              handleOpen()
            }}
            title="Show SmartERP AI Assistant"
            aria-label="Show SmartERP AI assistant"
            className="fixed right-0 bottom-24 z-40 flex h-11 w-9 items-center justify-center rounded-l-xl border border-r-0 border-violet-300/60 bg-gradient-to-b from-violet-600 to-indigo-600 text-white shadow-lg transition-all hover:w-11 hover:shadow-violet-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            <Bot className="h-4 w-4" />
          </motion.button>
        )}
        {!isOpen && isAiEnabled && (
          <motion.div
            initial={reduceMotion ? false : { scale: 0.82, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { scale: 0.82, opacity: 0 }}
            className={cn(
              "fixed z-40 flex items-center justify-center transition-all duration-300",
              (() => {
                const isMessages = Boolean(pathname?.includes("/messages"))
                const hasBottomNav =
                  Boolean(pathname?.startsWith("/employee")) ||
                  (Boolean(pathname?.startsWith("/customer")) &&
                    pathname !== "/customer" &&
                    ![
                      "/customer/landing",
                      "/customer/login",
                      "/customer/signup",
                      "/customer/verify-otp",
                      "/customer/onboarding",
                      "/customer/onboarding-wizard",
                    ].some((p) => pathname === p || pathname?.startsWith(`${p}/`)))

                if (isMessages && hasBottomNav) {
                  return "bottom-[calc(env(safe-area-inset-bottom)+9.5rem)] right-2 lg:bottom-28 lg:right-6"
                }
                if (isMessages) {
                  return "bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] right-3 sm:bottom-28 sm:right-6"
                }
                if (hasBottomNav) {
                  return "bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] right-2 lg:bottom-6 lg:right-6"
                }
                return "bottom-[max(env(safe-area-inset-bottom),0.75rem)] right-3 sm:bottom-6 sm:right-6"
              })()
            )}
          >
            <motion.button
              whileHover={reduceMotion ? undefined : { scale: 1.05 }}
              whileTap={reduceMotion ? undefined : { scale: 0.95 }}
              onClick={handleOpen}
              id="smart-ai-panel-trigger"
              title="Open SmartERP AI Operations Assistant"
              aria-label="Open SmartERP AI assistant"
              aria-haspopup="dialog"
              className="group relative flex h-[68px] w-[60px] items-center justify-center overflow-visible rounded-[30px] border-0 bg-transparent p-0 shadow-none transition-[filter,transform] hover:drop-shadow-[0_12px_18px_rgba(79,70,229,.28)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-400/40 motion-reduce:transition-none sm:h-[86px] sm:w-[76px] lg:h-[104px] lg:w-[92px]"
            >
              <span className="pointer-events-none absolute bottom-2 left-1/2 h-3 w-12 -translate-x-1/2 rounded-full bg-violet-500/20 blur-md sm:bottom-3 sm:h-4 sm:w-16" />
              <SmartAIRobot mood={robotMood} size="lg" />
            </motion.button>
            {!isBubbleDismissed && (
              <div className="pointer-events-auto absolute bottom-full right-1 mb-2 hidden w-[186px] rounded-2xl border border-violet-100 bg-white/95 px-3.5 py-2.5 pr-7 text-left text-[12px] leading-snug text-slate-800 shadow-[0_10px_28px_rgba(38,35,91,.14)] backdrop-blur-sm sm:block dark:border-violet-300/15 dark:bg-slate-950/95 dark:text-slate-100">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setIsBubbleDismissed(true)
                    try { localStorage.setItem("smarterp_ai_bubble_dismissed", "true") } catch {}
                  }}
                  aria-label="Dismiss welcome message"
                  title="Dismiss message"
                  className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-3 w-3" />
                </button>
                <span className="font-semibold">Hi! Need help?</span>
                <br />Ask me anything.
                <span className="pointer-events-none absolute -bottom-1.5 right-5 h-3 w-3 rotate-45 border-b border-r border-violet-100 bg-white/95 dark:border-violet-300/15 dark:bg-slate-950/95" />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Main Panel ──────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="smart-ai-panel"
            initial={reduceMotion ? false : { y: 18, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { y: 18, opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            style={{ overscrollBehavior: "contain" }}
            className={cn(
              "fixed z-50 flex flex-col overflow-visible overscroll-contain",
              "right-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] h-[min(620px,calc(100dvh-1rem))] w-[min(400px,calc(100vw-1.5rem))] pt-[54px]",
              "max-sm:inset-0 max-sm:h-dvh max-sm:w-screen max-sm:rounded-none max-sm:pt-0",
              isExpanded && "inset-3 h-auto w-auto pt-0 max-sm:inset-0",
              isMinimized &&
                (pathname?.startsWith("/employee") || pathname?.startsWith("/customer")
                  ? "inset-auto bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] right-3 h-[132px] w-[min(360px,calc(100vw-1.5rem))] pt-0 lg:bottom-[max(env(safe-area-inset-bottom),1rem)] lg:right-4"
                  : "inset-auto bottom-[max(env(safe-area-inset-bottom),1rem)] right-4 h-[132px] w-[min(360px,calc(100vw-2rem))] pt-0 max-sm:inset-auto max-sm:bottom-[max(env(safe-area-inset-bottom),0.75rem)] max-sm:right-3 max-sm:h-[132px] max-sm:w-[calc(100vw-1.5rem)]")
            )}
            role="dialog"
            aria-modal="false"
            aria-label="SmartERP AI assistant"
          >
            <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] border border-slate-200/90 bg-white shadow-[0_20px_50px_rgba(15,23,42,.16)] max-sm:rounded-none max-sm:border-0">
            {/* ── Panel Header ───────────────────────────────────────────────── */}
            <div className={cn(
              "relative flex min-h-[60px] items-center justify-between border-b border-slate-200/80 px-3.5 py-2.5",
              "shrink-0 bg-white"
            )} style={{ paddingTop: "max(0.625rem, env(safe-area-inset-top))" }}>
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-xs">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900 tracking-tight">SmartERP AI</h2>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[10px] font-medium text-slate-500">
                    <span className={cn("h-1.5 w-1.5 rounded-full", isLoading ? "animate-pulse bg-violet-500" : robotMood === "error" ? "bg-rose-500" : "bg-emerald-500")} />
                    {isLoading || robotMood === "thinking" ? (streamStatus || "Thinking…") : robotMood === "listening" ? "Listening…" : robotMood === "error" ? "Request failed · retry available" : "Online"}
                    {creditsInfo && (
                      <span className="ml-1 rounded-full bg-violet-50 border border-violet-200/70 px-1.5 py-0.2 text-[9px] font-semibold text-violet-700">
                        {creditsInfo.creditsRemaining} credits
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-0.5">
                {!isMinimized && (
                  <>
                    <Button variant="ghost" size="icon" aria-label="Conversation history" title="Conversation history" className="h-7 w-7 rounded-lg hover:bg-muted/60" onClick={() => setShowHistory(s => !s)}>
                      <History className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Start a new conversation" title="New conversation" className="h-7 w-7 rounded-lg hover:bg-muted/60" onClick={startNewConversation}>
                      <Plus className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={isExpanded ? "Restore chat window size" : "Expand chat window"} title={isExpanded ? "Restore size" : "Expand"} className="hidden h-7 w-7 rounded-lg hover:bg-muted/60 sm:inline-flex" onClick={() => setIsExpanded(s => !s)}>
                      {isExpanded ? <Minimize2 className="h-3.5 w-3.5 text-muted-foreground" /> : <Maximize2 className="h-3.5 w-3.5 text-muted-foreground" />}
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Hide AI Assistant" title="Hide AI Assistant" className="h-7 w-7 rounded-lg hover:bg-muted/60" onClick={() => { setIsOpen(false); setAiEnabled(false) }}>
                      <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  </>
                )}
                <Button variant="ghost" size="icon" aria-label={isMinimized ? "Restore chat window" : "Minimize chat window"} title={isMinimized ? "Restore" : "Minimize"} className="h-7 w-7 rounded-lg hover:bg-muted/60" onClick={() => setIsMinimized(s => !s)}>
                  {isMinimized ? <Maximize2 className="h-3.5 w-3.5 text-muted-foreground" /> : <Minimize2 className="h-3.5 w-3.5 text-muted-foreground" />}
                </Button>
                <Button variant="ghost" size="icon" aria-label="Close SmartERP AI" className="h-8 w-8 rounded-lg hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => { setIsOpen(false); setIsMinimized(false) }}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {!isMinimized && (
              <div className="relative flex min-h-0 flex-1 overflow-hidden">
                {/* ── History Sidebar ───────────────────────────────────────── */}
                <AnimatePresence>
                  {showHistory && (
                    <motion.div
                      initial={reduceMotion ? false : { width: 0, opacity: 0 }}
                      animate={{ width: "auto", opacity: 1 }}
                      exit={{ width: 0, opacity: 0 }}
                      transition={reduceMotion ? { duration: 0 } : { duration: 0.2 }}
                      className="flex flex-col border-r border-border/60 bg-muted/20 shrink-0 overflow-hidden w-full sm:w-[220px] max-sm:absolute max-sm:inset-0 max-sm:z-30 max-sm:bg-background"
                    >
                      <div className="p-2 border-b border-border/40 flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 sm:hidden shrink-0"
                          onClick={() => setShowHistory(false)}
                          aria-label="Back to chat"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <div className="relative flex-1">
                          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                          <Input
                            value={historySearch}
                            onChange={e => setHistorySearch(e.target.value)}
                            placeholder="Search..."
                            className="h-7 pl-6 text-[11px] bg-background/60"
                          />
                        </div>
                      </div>
                      {documentControlsEnabled && (
                        <div className="space-y-2 border-b border-border/40 p-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-semibold text-muted-foreground">Company documents · keyword search</span>
                            <label className="cursor-pointer rounded-md border px-2 py-1 text-[10px] font-medium hover:bg-muted/60">
                              Upload TXT/MD
                              <input className="sr-only" type="file" accept=".pdf,.docx,.txt,.md,.markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown" disabled={documentBusy} onChange={(event) => { const file = event.currentTarget.files?.[0]; void uploadAiDocument(file); event.currentTarget.value = "" }} />
                            </label>
                          </div>
                          <label className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                            <input type="checkbox" checked={includeDocuments} onChange={(event) => setIncludeDocuments(event.target.checked)} />
                            Use matching documents in AI answers
                          </label>
                          <div className="flex gap-1">
                            <Input value={documentQuery} onChange={(event) => setDocumentQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void searchAiDocuments() }} placeholder="Search your documents" className="h-7 text-[10px]" />
                            <Button size="sm" variant="outline" disabled={documentBusy || !documentQuery.trim()} onClick={() => void searchAiDocuments()} className="h-7 px-2 text-[10px]">Search</Button>
                          </div>
                          <select aria-label="Document version family" value={documentFamilyId} onChange={(event) => setDocumentFamilyId(event.target.value)} className="h-7 w-full rounded-md border bg-background px-2 text-[10px]">
                            <option value="">Upload as a new document</option>
                            {aiDocuments.map((doc) => <option key={doc.document_family_id} value={doc.document_family_id}>New version · {doc.title}</option>)}
                          </select>
                          {documentError && <p role="alert" className="text-[10px] text-destructive">{documentError}</p>}
                          {documentBusy && <p className="text-[10px] text-muted-foreground">Working…</p>}
                          <div className="max-h-24 space-y-1 overflow-y-auto">
                            {aiDocuments.map((doc) => (
                              <div key={doc.id} className="flex items-center gap-1 text-[10px]">
                                <span className="min-w-0 flex-1 truncate" title={doc.title}>{doc.title} · {doc.processing_status}</span>
                                {doc.processing_status !== "ready" && <button type="button" aria-label={`Retry indexing ${doc.title}`} onClick={() => void reindexAiDocument(doc.id)} className="rounded p-1 text-muted-foreground hover:bg-violet-500/10 hover:text-violet-600"><RotateCcw className="h-3 w-3" /></button>}
                                <button type="button" aria-label={`Delete ${doc.title}`} onClick={() => void deleteAiDocument(doc.id)} className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-3 w-3" /></button>
                              </div>
                            ))}
                            {!documentBusy && aiDocuments.length === 0 && <p className="text-[10px] text-muted-foreground">No active documents.</p>}
                          </div>
                          {documentMatches.length > 0 && <div className="max-h-28 space-y-1 overflow-y-auto border-t pt-1">
                            {documentMatches.map((match, index) => <div key={`${match.documentId}-${match.ordinal}-${index}`} className="rounded bg-muted/40 p-1.5 text-[10px]"><strong>{match.documentName} · chunk {Number(match.ordinal) + 1}</strong><p className="mt-0.5 line-clamp-3">{match.content}</p></div>)}
                          </div>}
                        </div>
                      )}
                      <ScrollArea className="flex-1">
                        <div className="p-1.5 space-y-1">
                          {filteredConversations.map(conv => (
                            <div
                              key={conv.id}
                              className={cn(
                                "group flex items-center gap-1.5 px-2 py-2 rounded-lg cursor-pointer text-[11px] font-medium transition-all",
                                conv.id === activeConvId
                                  ? "bg-violet-500/15 text-violet-700 dark:text-violet-300"
                                  : "hover:bg-muted/60 text-muted-foreground hover:text-foreground"
                              )}
                              onClick={() => {
                                if (renamingConvId !== conv.id) {
                                  loadConversation(conv)
                                  setShowHistory(false)
                                }
                              }}
                            >
                              <MessageSquarePlus className="h-3 w-3 shrink-0" />
                              {renamingConvId === conv.id ? (
                                <input
                                  autoFocus
                                  value={renameValue}
                                  onChange={e => setRenameValue(e.target.value)}
                                  onBlur={() => commitRename(conv.id)}
                                  onKeyDown={e => {
                                    if (e.key === "Enter") commitRename(conv.id)
                                    if (e.key === "Escape") setRenamingConvId(null)
                                  }}
                                  onClick={e => e.stopPropagation()}
                                  className="flex-1 bg-transparent border-b border-violet-500 outline-none text-[11px] text-foreground"
                                />
                              ) : (
                                <span className="flex-1 truncate">{conv.title}</span>
                              )}
                              <Button
                                variant="ghost" size="icon"
                                className="h-4 w-4 opacity-0 group-hover:opacity-100 hover:text-violet-500 shrink-0"
                                onClick={e => startRename(conv, e)}
                              >
                                <Edit3 className="h-2.5 w-2.5" />
                              </Button>
                              <Button
                                variant="ghost" size="icon"
                                className="h-4 w-4 opacity-0 group-hover:opacity-100 hover:text-destructive shrink-0"
                                onClick={e => { e.stopPropagation(); deleteConversation(conv.id) }}
                              >
                                <Trash2 className="h-2.5 w-2.5" />
                              </Button>
                            </div>
                          ))}
                          {filteredConversations.length === 0 && (
                            <p className="text-[10px] text-muted-foreground px-2 py-3 text-center">No conversations yet</p>
                          )}
                        </div>
                      </ScrollArea>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ── Main Chat Area ─────────────────────────────────────────── */}
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  {/* Model Selector Bar */}
                  <div className="shrink-0 border-b border-border/40 bg-muted/10 px-3 py-1.5">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setShowModelSelector(s => !s)}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-muted/50 hover:bg-muted/80 border border-border/50 transition-all text-xs font-semibold text-foreground"
                      >
                        <activeModel.icon className="h-3.5 w-3.5" />
                        {selectedModel === "auto" ? "AUTO" : activeModel.label}
                        <ChevronDown className="h-3 w-3 text-muted-foreground" />
                      </button>

                      <button
                        onClick={() => { setIsMultiAgent(s => !s); if (!isMultiAgent) setMultiAgentScopes([]) }}
                        className={cn(
                          "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all",
                          isMultiAgent
                            ? "bg-violet-500/15 border-violet-500/40 text-violet-600 dark:text-violet-400"
                            : "bg-muted/30 border-border/40 text-muted-foreground hover:bg-muted/60"
                        )}
                      >
                        <Brain className="h-3.5 w-3.5" />
                        Multi-Agent
                      </button>
                    </div>

                    {/* Model Selector Dropdown */}
                    <AnimatePresence>
                      {showModelSelector && (
                        <motion.div
                          initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={reduceMotion ? { duration: 0 } : { duration: 0.15 }}
                          className="overflow-hidden mt-2"
                        >
                          <div className="space-y-1.5">
                            <div className="px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              AI Plan Experience
                            </div>
                            <div className="grid grid-cols-1 gap-1.5">
                              {AI_PLAN_TIERS.map((tier) => {
                                const locked = isModelLocked(tier.requiredScope)
                                const Icon = tier.icon
                                return (
                                  <button
                                    key={tier.key}
                                    type="button"
                                    onClick={() => {
                                      if (locked) {
                                        toast.info(`${tier.label} is controlled by your company owner's subscription plan.`)
                                        return
                                      }
                                      setSelectedModel(tier.targetModel)
                                      setIsMultiAgent(tier.key !== "basic")
                                      setShowModelSelector(false)
                                    }}
                                    className={cn(
                                      "flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all",
                                      locked
                                        ? "border-slate-200 bg-slate-50/70 opacity-75 cursor-not-allowed"
                                        : "border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40"
                                    )}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div className={cn("w-7 h-7 rounded-lg bg-linear-to-br flex items-center justify-center shrink-0 shadow-xs", tier.accent)}>
                                        <Icon className="h-3.5 w-3.5 text-white" />
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                                          {tier.label}
                                          {locked && <Lock className="h-3 w-3 text-amber-500" />}
                                        </div>
                                        <div className="text-[10px] text-slate-500 truncate">{tier.description}</div>
                                      </div>
                                    </div>
                                    <span className={cn(
                                      "text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full shrink-0",
                                      locked
                                        ? "bg-amber-100 text-amber-700"
                                        : "bg-blue-50 text-blue-700"
                                    )}>
                                      {locked ? "Locked" : tier.badge}
                                    </span>
                                  </button>
                                )
                              })}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (isModelLocked("cnc")) {
                                  toast.info("CNC Diagnosis requires a Pro AI or Enterprise AI company subscription.")
                                  return
                                }
                                setSelectedModel("cnc")
                                setShowModelSelector(false)
                              }}
                              className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-amber-200/80 bg-amber-50/50 hover:bg-amber-50 text-left text-[11px] font-semibold text-amber-800 transition-colors"
                            >
                              <span className="flex items-center gap-1.5">
                                <Cpu className="h-3.5 w-3.5 text-amber-600" />
                                Open CNC Machine Diagnosis
                              </span>
                              {isModelLocked("cnc") && <Lock className="h-3 w-3 text-amber-600" />}
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* CNC Machine Context Selector & Quick Actions */}
                    {selectedModel === "cnc" && (
                      <div className="mt-2 pt-2 border-t border-border/40 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                            <Cpu className="h-3.5 w-3.5" />
                            <span>Machine Context</span>
                          </div>
                          {selectedMachine && (
                            <button
                              onClick={() => setSelectedMachine(null)}
                              className="text-[10px] text-muted-foreground hover:text-foreground hover:underline"
                            >
                              Clear
                            </button>
                          )}
                        </div>

                        {selectedMachine ? (
                          <div className="flex items-center justify-between p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs">
                            <div className="min-w-0">
                              <div className="font-bold text-foreground truncate">{selectedMachine.machine_name}</div>
                              <div className="text-[10px] text-muted-foreground font-mono truncate">
                                {selectedMachine.controller_type || "CNC"} • SN: {selectedMachine.serial_number}
                              </div>
                            </div>
                            <Badge variant="outline" className="text-[9px] font-mono border-amber-500/40 text-amber-600 dark:text-amber-400 bg-background/50">
                              CONNECTED
                            </Badge>
                          </div>
                        ) : (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setShowMachineDropdown(s => !s)}
                              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-dashed border-border/80 bg-background/50 hover:bg-muted/40 text-xs text-muted-foreground font-medium"
                            >
                              <span className="flex items-center gap-1.5 truncate">
                                <Cpu className="h-3 w-3 text-amber-500 shrink-0" />
                                {machines.length > 0 ? "Select machine from registry..." : "No machines registered"}
                              </span>
                              <ChevronDown className="h-3 w-3 shrink-0" />
                            </button>

                            {showMachineDropdown && machines.length > 0 && (
                              <div className="absolute left-0 right-0 top-full mt-1 z-50 max-h-48 overflow-y-auto rounded-xl border border-border bg-card shadow-xl p-1 space-y-0.5">
                                {machines.map((m) => (
                                  <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedMachine(m)
                                      setShowMachineDropdown(false)
                                    }}
                                    className="w-full text-left p-2 rounded-lg hover:bg-amber-500/10 transition-colors text-xs space-y-0.5"
                                  >
                                    <div className="font-bold text-foreground">{m.machine_name}</div>
                                    <div className="text-[10px] text-muted-foreground font-mono">
                                      {m.controller_type || "Universal"} • SN: {m.serial_number} • {m.customer_name || "Plant"}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* CNC Specialized Quick Actions */}
                        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 pt-0.5 scrollbar-none">
                          {[
                            { label: "🔴 Decode Alarm", prompt: selectedMachine ? `Decode alarm for ${selectedMachine.machine_name} (${selectedMachine.controller_type})` : "Decode CNC alarm code" },
                            { label: "🔧 Spindle Fault", prompt: selectedMachine ? `Why won't spindle start on ${selectedMachine.machine_name}?` : "Why won't spindle start?" },
                            { label: "📜 History", prompt: selectedMachine ? `Show previous service history on ${selectedMachine.machine_name}` : "Show machine service history" },
                            { label: "📦 Spare Parts", prompt: "Check available CNC spare parts in stock" },
                            { label: "🛡 Warranty", prompt: selectedMachine ? `Check warranty status for ${selectedMachine.machine_name}` : "Check machine warranty status" },
                            { label: "🚨 Escalate", prompt: selectedMachine ? `Create a service escalation for ${selectedMachine.machine_name}` : "Create a service escalation" },
                          ].map((action) => (
                            <button
                              key={action.label}
                              type="button"
                              onClick={() => sendMessage(action.prompt)}
                              className="text-[10px] whitespace-nowrap px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 transition-all font-semibold"
                            >
                              {action.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Messages Scroll Area */}
                  <div
                    className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3 touch-pan-y overscroll-contain"
                    style={{ overscrollBehavior: "contain", WebkitOverflowScrolling: "touch" }}
                  >
                    {messages.map(msg => (
                      <MessageBubble
                        key={msg.id}
                        msg={msg}
                        onCopy={copyMessage}
                        onRegenerate={(requestKey) => regenerateLastResponse(requestKey)}
                        onConfirm={confirmAIAction}
                        confirmingTool={confirmingTool}
                        onFollowUp={text => { setInput(""); sendMessage(text); recordPrompt(String(user.id), autoModelBadge || selectedModel, text) }}
                        onNavigate={path => { router.push(path); setIsOpen(false) }}
                        isLastAI={msg.sender === "ai" && msg === [...messages].reverse().find(m => m.sender === "ai")}
                      />
                    ))}
                    <div ref={messagesEndRef} className="h-2" />
                  </div>

                  {/* Personalized Quick Actions */}
                  {topActions.length > 0 && messages.length <= 1 && !messages.some(message => message.suggestedFollowUps?.length) && (
                    <div className="px-4 pb-2 flex flex-wrap gap-1.5 shrink-0">
                      {topActions.map(action => (
                        <button
                          key={action}
                          onClick={() => sendMessage(action)}
                          className="text-[10px] px-2.5 py-1 rounded-full bg-muted/60 border border-border/50 text-muted-foreground hover:text-foreground hover:bg-muted/90 transition-all font-medium"
                        >
                          {action}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Feedback Detection Banner */}
                  <AnimatePresence>
                    {feedbackDetected && !showFeedbackForm && (
                      <motion.div
                        initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={reduceMotion ? { duration: 0 } : undefined}
                        className="overflow-hidden shrink-0"
                      >
                        <div className="mx-4 mb-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2">
                          <Bug className="h-4 w-4 text-amber-500 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                              Issue detected — create a support ticket?
                            </p>
                            <p className="text-[10px] text-muted-foreground truncate">{feedbackDetected.type.replace(/_/g, " ")} • {feedbackDetected.severity} severity</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Button size="sm" className="h-6 text-[10px] px-2 bg-amber-500 hover:bg-amber-600 text-white"
                              onClick={() => setShowFeedbackForm(true)}>
                              Create Ticket
                            </Button>
                            <Button variant="ghost" size="icon" className="h-6 w-6"
                              onClick={() => setFeedbackDetected(null)}>
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Feedback Form */}
                  <AnimatePresence>
                    {showFeedbackForm && feedbackDetected && (
                      <motion.div
                        initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={reduceMotion ? { duration: 0 } : undefined}
                        className="overflow-hidden shrink-0"
                      >
                        <div className="mx-4 mb-2 p-3 rounded-xl border border-border/60 bg-muted/20 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              <Bug className="h-3.5 w-3.5 text-amber-500" />
                              Support Ticket
                              <Badge className="text-[9px] h-4 px-1.5 capitalize bg-red-500/15 text-red-600 border-red-500/30">
                                {feedbackDetected.severity}
                              </Badge>
                            </span>
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowFeedbackForm(false)}>
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                          <Input
                            value={feedbackSubject}
                            onChange={e => setFeedbackSubject(e.target.value)}
                            placeholder="Subject"
                            className="h-8 text-xs"
                          />
                          <Button
                            onClick={submitFeedback}
                            disabled={feedbackSubmitting}
                            size="sm"
                            className="w-full h-8 text-xs bg-amber-500 hover:bg-amber-600 text-white"
                          >
                            {feedbackSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : (
                              <><Send className="h-3.5 w-3.5 mr-1.5" />Submit Ticket</>
                            )}
                          </Button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Input Area */}
                  <div className="shrink-0 border-t border-slate-200/80 bg-white px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-2.5 sm:p-3">
                    {attachedImage && (
                      <div className="mb-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                        <img src={attachedImage.dataUrl} alt={attachedImage.name} className="h-9 w-9 rounded-lg object-cover border border-slate-200" />
                        <span className="flex-1 truncate text-xs font-medium text-slate-700">{attachedImage.name}</span>
                        <button
                          type="button"
                          onClick={() => setAttachedImage(null)}
                          aria-label="Remove attached image"
                          className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.currentTarget.files?.[0]
                        e.currentTarget.value = ""
                        if (!file) return
                        if (file.size > MAX_FILE_SIZE) {
                          toast.error(FILE_SIZE_ERROR_MESSAGE)
                          return
                        }
                        const reader = new FileReader()
                        reader.onload = () => {
                          if (typeof reader.result === "string") {
                            setAttachedImage({ dataUrl: reader.result, name: file.name })
                          }
                        }
                        reader.readAsDataURL(file)
                      }}
                    />
                    <div className="flex items-end gap-1.5 rounded-[18px] border border-slate-200 bg-white px-1.5 py-1.5 shadow-2xs transition-colors focus-within:border-violet-400/70 focus-within:ring-2 focus-within:ring-violet-500/10">
                      <Button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        size="icon"
                        variant="ghost"
                        disabled={isLoading}
                        title="Upload image (CNC alarm, invoice, photo)"
                        aria-label="Upload image"
                        className="h-9 w-9 shrink-0 rounded-full text-slate-500 hover:bg-slate-100 hover:text-violet-600"
                      >
                        <ImagePlus className="h-4 w-4" />
                      </Button>
                      <div className="relative min-w-0 flex-1">
                        <Textarea
                          ref={textareaRef}
                          value={input}
                          disabled={isLoading}
                          aria-label="Message SmartERP AI"
                          onChange={e => setInput(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault()
                              sendMessage()
                            }
                          }}
                          placeholder={isMultiAgent
                            ? "Ask across multiple AI specialists..."
                            : selectedModel === "auto"
                              ? "Ask anything about SmartERP…"
                              : `Ask ${MODEL_DISPLAY_NAMES[selectedModel] || "AI"}…`
                          }
                          rows={1}
                          className="min-h-9 max-h-28 resize-none overflow-y-auto rounded-xl border-0 bg-transparent px-2 py-2 text-sm shadow-none transition-none focus-visible:ring-0 focus-visible:ring-offset-0"
                          style={{ height: "auto" }}
                        />
                      </div>
                      <Button
                        type="button"
                        onClick={() => setShowVoiceModal(true)}
                        size="icon"
                        variant="outline"
                        title="Voice-to-Command / Shop Floor Mic"
                        aria-label="Open voice input"
                        className="h-9 w-9 shrink-0 rounded-full border-0 bg-muted/70 text-violet-600 hover:bg-muted dark:bg-muted/50 dark:text-violet-400"
                      >
                        <Mic className="h-4 w-4" />
                      </Button>
                      {isLoading ? (
                        <Button
                          type="button"
                          onClick={() => {
                            userAbortedRef.current = true
                            streamAbortRef.current?.abort()
                            streamAbortRef.current = null
                            setStreamStatus(null)
                            setIsLoading(false)
                            setRobotMood("idle")
                          }}
                          size="icon"
                          aria-label="Stop streaming"
                          title="Stop response"
                          className="h-9 w-9 shrink-0 rounded-full bg-rose-600 shadow-sm hover:bg-rose-700"
                        >
                          <Square className="h-3.5 w-3.5 fill-white text-white" />
                        </Button>
                      ) : (
                        <Button
                          onClick={() => sendMessage()}
                          disabled={!input.trim()}
                          size="icon"
                          aria-label="Send message"
                          className="h-9 w-9 shrink-0 rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 shadow-sm hover:from-violet-700 hover:to-indigo-700"
                        >
                          <Send className="h-4 w-4 text-white" />
                        </Button>
                      )}
                    </div>
                    <p className="mt-1.5 text-center text-[9px] text-muted-foreground/70">
                      AI responses may be inaccurate. Verify important information.
                    </p>
                  </div>
                </div>
              </div>
            )}
            {isMinimized && (
              <div className="flex shrink-0 items-center gap-1.5 border-t border-border/60 bg-background px-2.5 py-2">
                <Textarea
                  ref={textareaRef}
                  value={input}
                  disabled={isLoading}
                  aria-label="Message SmartERP AI"
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault()
                      sendMessage()
                    }
                  }}
                  placeholder="Ask a question…"
                  rows={1}
                  className="min-h-9 max-h-14 min-w-0 flex-1 resize-none overflow-y-auto rounded-xl border-0 bg-muted/40 px-3 py-2 text-sm shadow-none focus-visible:ring-1 focus-visible:ring-violet-500/30"
                />
                <Button type="button" onClick={() => setShowVoiceModal(true)} size="icon" variant="ghost" title="Voice input" aria-label="Open voice input" className="h-9 w-9 shrink-0 rounded-full text-violet-600 dark:text-violet-400">
                  <Mic className="h-4 w-4" />
                </Button>
                <Button onClick={() => sendMessage()} disabled={!input.trim() || isLoading} size="icon" aria-label="Send message" className="h-9 w-9 shrink-0 rounded-full bg-gradient-to-br from-violet-600 to-indigo-600">
                  {isLoading ? <Loader2 className="h-4 w-4 animate-spin text-white" /> : <Send className="h-4 w-4 text-white" />}
                </Button>
              </div>
            )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Shop Floor Voice AI Modal */}
      <VoiceInputModal
        isOpen={showVoiceModal}
        onClose={() => setShowVoiceModal(false)}
        portal={currentPortal}
        onListeningChange={handleVoiceListeningChange}
        onError={() => {
          if (moodTimeoutRef.current) clearTimeout(moodTimeoutRef.current)
          setRobotMood("error")
          moodTimeoutRef.current = setTimeout(() => setRobotMood("idle"), 1800)
        }}
        onSuccess={(res) => {
          if (res?.text) {
            toast.success("SmartERP AI response received.")
            setRobotMood("idle")
            setShowVoiceModal(false)
          }
        }}
      />
    </>
  )
}

// ─── Message Bubble ───────────────────────────────────────────────────────────

function MessageBubble({
  msg, onCopy, onRegenerate, onConfirm, confirmingTool, onFollowUp, onNavigate, isLastAI
}: {
  msg: AIMessage
  onCopy: (text: string) => void
  onRegenerate: (requestKey?: string) => void
  onConfirm: (toolName: string, params: Record<string, unknown>, approvalToken: string) => void
  confirmingTool: string | null
  onFollowUp: (text: string) => void
  onNavigate: (path: string) => void
  isLastAI: boolean
}) {
  const [showActions, setShowActions] = React.useState(false)
  const [showSources, setShowSources] = React.useState(false)
  const reduceMotion = useReducedMotion()

  if (msg.isTyping) {
    return (
      <div className="flex items-start gap-2" role="status" aria-label="SmartERP AI is thinking">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-50 border border-violet-200/70 text-violet-600">
          <Sparkles className="h-3.5 w-3.5" />
        </div>
        <div className="rounded-2xl rounded-tl-sm border border-slate-200/80 bg-slate-50 px-3 py-2.5">
          <div className="flex gap-1.5 items-center">
            <span className="h-1.5 w-1.5 rounded-full bg-violet-500 animate-bounce [animation-delay:0ms] motion-reduce:animate-none" />
            <span className="h-1.5 w-1.5 rounded-full bg-violet-500 animate-bounce [animation-delay:150ms] motion-reduce:animate-none" />
            <span className="h-1.5 w-1.5 rounded-full bg-violet-500 animate-bounce [animation-delay:300ms] motion-reduce:animate-none" />
          </div>
        </div>
      </div>
    )
  }

  const isUser = msg.sender === "user"

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("flex items-start gap-2", isUser && "flex-row-reverse")}
    >
      {/* Avatar */}
      <div className={cn(
        "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
        isUser
          ? "bg-gradient-to-br from-blue-600 to-indigo-600 text-white"
          : msg.isError
            ? "bg-rose-50 border border-rose-200 text-rose-600"
            : "bg-violet-50 border border-violet-200/70 text-violet-600"
      )}>
        {isUser ? <User className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
      </div>

      <div className={cn("flex-1 max-w-[85%]", isUser && "flex flex-col items-end")}>
        {/* Bubble */}
        <div
          onMouseEnter={() => !isUser && setShowActions(true)}
          onMouseLeave={() => !isUser && setShowActions(false)}
          className={cn(
            "relative rounded-[18px] px-3.5 py-2.5 text-[13px] leading-[1.55]",
            isUser
              ? "bg-gradient-to-br from-violet-600 to-indigo-700 text-white rounded-tr-sm"
              : msg.isError
                ? "bg-rose-500/5 border border-rose-500/20 text-foreground rounded-tl-sm"
                : "bg-slate-50 border border-slate-200/80 text-foreground rounded-tl-sm dark:bg-slate-900/60 dark:border-slate-700/70"
          )}
        >
          {/* Auto-selected model badge */}
          {!isUser && msg.autoSelectedModel && (
            <div className="flex items-center gap-1.5 mb-2 pb-2 border-b border-border/40">
              <Check className="h-3 w-3 text-emerald-500" />
              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                {MODEL_DISPLAY_NAMES[msg.autoSelectedModel] || msg.autoSelectedModel} (Auto Selected)
              </span>
            </div>
          )}

          {/* Multi-agent scopes badge */}
          {!isUser && msg.multiAgent && msg.scopesUsed && msg.scopesUsed.length > 0 && (
            <div className="flex items-center gap-1.5 mb-2 pb-2 border-b border-border/40 flex-wrap">
              <Brain className="h-3 w-3 text-violet-500" />
              <span className="text-[10px] font-bold text-violet-600 dark:text-violet-400">Multi-Agent:</span>
              {msg.scopesUsed.map(s => (
                <Badge key={s} className="text-[9px] h-3.5 px-1 bg-violet-500/15 text-violet-600 border-violet-500/20">
                  {MODEL_DISPLAY_NAMES[s] || s}
                </Badge>
              ))}
            </div>
          )}

          {/* Message text — simple markdown-ish rendering */}
          <div className="whitespace-pre-wrap">
            {msg.text.split(/\*\*(.*?)\*\*/g).map((part, i) =>
              i % 2 === 1 ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>
            )}
          </div>

          {msg.isError && msg.retryAction && (
            <button
              type="button"
              onClick={() => onRegenerate(msg.retryAction?.requestKey)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-rose-500/25 bg-background/70 px-2.5 py-1.5 text-[11px] font-semibold text-foreground transition-colors hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              <RotateCcw className="h-3 w-3" /> Try again
            </button>
          )}

          {/* Widget */}
          {msg.widget && (
            <WidgetRenderer
              widget={msg.widget}
              onConfirm={onConfirm}
              confirming={!!msg.widget.toolName && confirmingTool === msg.widget.toolName}
            />
          )}

          {/* Latency + Sources strip */}
          {!isUser && (msg.latencyMs || (msg.sources && msg.sources.length > 0)) && (
            <div className="mt-2.5 pt-2 border-t border-slate-200/70 flex items-center gap-2 flex-wrap">
              {msg.latencyMs && (
                <span className="text-[9px] text-slate-400 flex items-center gap-1">
                  <Clock className="h-2.5 w-2.5" />
                  {(msg.latencyMs / 1000).toFixed(1)}s
                </span>
              )}
              {msg.sources && msg.sources.length > 0 && (
                <button
                  onClick={() => setShowSources(s => !s)}
                  className="text-[9px] font-semibold text-violet-600 hover:text-violet-700 flex items-center gap-0.5"
                >
                  {msg.sources.length} source{msg.sources.length > 1 ? "s" : ""}
                  {showSources ? <ChevronUp className="h-2.5 w-2.5" /> : <ChevronDown className="h-2.5 w-2.5" />}
                </button>
              )}
            </div>
          )}

          {/* Sources expanded */}
          <AnimatePresence>
            {showSources && msg.sources && msg.sources.length > 0 && (
              <motion.div
                initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={reduceMotion ? { duration: 0 } : undefined}
                className="overflow-hidden mt-2"
              >
                <div className="flex flex-wrap gap-1">
                  {msg.sources.map(src => (
                    <span key={src} className="text-[9px] px-2 py-0.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-600 dark:text-violet-400 font-medium">
                      {src}
                    </span>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Response Actions */}
        <AnimatePresence>
          {!isUser && showActions && (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={reduceMotion ? { duration: 0 } : undefined}
              className="flex items-center gap-1 mt-1 px-1"
            >
              {[
                { icon: Copy, label: "Copy", onClick: () => onCopy(msg.text) },
                { icon: RotateCcw, label: "Regenerate", onClick: () => onRegenerate() },
                ...(msg.navigation ? [{ icon: ExternalLink, label: msg.navigation.label, onClick: () => onNavigate(msg.navigation!.path) }] : []),
              ].map(action => (
                <button
                  key={action.label}
                  onClick={action.onClick}
                  title={action.label}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-muted/60 border border-border/40 text-[10px] text-muted-foreground hover:text-foreground hover:bg-muted/90 transition-all font-medium"
                >
                  <action.icon className="h-3 w-3" />
                  {action.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Follow-up suggestions */}
        {!isUser && msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && isLastAI && !msg.isTyping && (
          <div className="flex flex-wrap gap-1.5 mt-2 px-1">
            {msg.suggestedFollowUps.map(sug => (
              <button
                key={sug}
                onClick={() => onFollowUp(sug)}
                className="text-[10px] px-2.5 py-1 rounded-full border border-violet-500/30 bg-violet-500/5 text-violet-600 dark:text-violet-400 hover:bg-violet-500/15 transition-all font-medium"
              >
                {sug}
              </button>
            ))}
          </div>
        )}

        {/* Navigation action */}
        {!isUser && msg.navigation && !showActions && (
          <button
            onClick={() => onNavigate(msg.navigation!.path)}
            className="mt-2 mx-1 flex items-center gap-1.5 text-[11px] px-3 py-1.5 rounded-xl bg-violet-500/10 border border-violet-500/25 text-violet-600 dark:text-violet-400 hover:bg-violet-500/20 transition-all font-semibold"
          >
            <ExternalLink className="h-3 w-3" />
            {msg.navigation.label}
          </button>
        )}

        {/* Timestamp */}
        <div className={cn("text-[9px] text-muted-foreground/50 mt-1 px-1", isUser && "text-right")}>
          {msg.timestamp.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
        </div>
      </div>
    </motion.div>
  )
}
