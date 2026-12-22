"use client"

import { useState, useEffect, useCallback } from "react"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Command,
  Table2,
  ShieldCheck,
  Search,
  Briefcase,
  Users,
  IndianRupee,
  BarChart3,
  Download,
  Bot,
  X,
  SlidersHorizontal,
} from "lucide-react"
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/contexts/auth-context"
import { cn } from "@/lib/utils"

interface TourStep {
  id: string
  title: string
  subtitle: string
  description: string
  badge: string
  highlight: string
  shortcut?: string
  accent: {
    bar: string
    text: string
    pillBg: string
    stageBg: string
    btn: string
    glow: string
  }
}

const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "Welcome to SmartERP",
    subtitle: "Your Enterprise Operating System",
    description:
      "Jobs, employees, attendance, payroll, inventory, and finance—unified in one fast, real-time workspace built for your whole team.",
    badge: "01 / 04",
    highlight: "Unified Command Center",
    accent: {
      bar: "from-blue-600 via-indigo-500 to-cyan-500",
      text: "text-blue-600 dark:text-blue-400",
      pillBg: "bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/60",
      stageBg: "from-[#eef4ff] via-[#f5f8ff] to-[#e0ecff] dark:from-slate-900 dark:via-blue-950/40 dark:to-indigo-950/40",
      btn: "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-blue-600/25",
      glow: "bg-blue-500/20",
    },
  },
  {
    id: "command",
    title: "Global Command Palette",
    subtitle: "Jump Anywhere in Milliseconds",
    description:
      "Press ⌘K (or Ctrl+K) from any screen to search jobs, employees, invoices, or run quick actions without hunting through menus.",
    badge: "02 / 04",
    highlight: "Instant Global Search",
    shortcut: "⌘K",
    accent: {
      bar: "from-violet-600 via-indigo-500 to-blue-500",
      text: "text-violet-600 dark:text-violet-400",
      pillBg: "bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/60",
      stageBg: "from-[#f3efff] via-[#f8f5ff] to-[#e8e4ff] dark:from-slate-900 dark:via-violet-950/40 dark:to-indigo-950/40",
      btn: "bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 shadow-violet-600/25",
      glow: "bg-violet-500/20",
    },
  },
  {
    id: "tables",
    title: "Precision Data & Reports",
    subtitle: "Built for Fast Daily Operations",
    description:
      "Filter live records effortlessly, switch views, export clean GST invoices and reports, and keep every department aligned in real time.",
    badge: "03 / 04",
    highlight: "Live Analytics & Exports",
    accent: {
      bar: "from-emerald-500 via-teal-500 to-cyan-500",
      text: "text-emerald-600 dark:text-emerald-400",
      pillBg: "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60",
      stageBg: "from-[#ebfbf5] via-[#f3fcf9] to-[#dcf5ee] dark:from-slate-900 dark:via-emerald-950/40 dark:to-teal-950/40",
      btn: "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-600/25",
      glow: "bg-emerald-500/20",
    },
  },
  {
    id: "ai",
    title: "SmartERP AI Assistant",
    subtitle: "Real ERP Intelligence on Demand",
    description:
      "Ask about active jobs, attendance, payroll, low stock, or CNC machine alarms directly from your assistant—always scoped securely to your company.",
    badge: "04 / 04",
    highlight: "SmartERP AI Copilot",
    shortcut: "⌘I",
    accent: {
      bar: "from-indigo-600 via-purple-500 to-blue-500",
      text: "text-indigo-600 dark:text-indigo-400",
      pillBg: "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60",
      stageBg: "from-[#eef0ff] via-[#f5f3ff] to-[#e4e8ff] dark:from-slate-900 dark:via-indigo-950/40 dark:to-purple-950/40",
      btn: "bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 shadow-indigo-600/25",
      glow: "bg-indigo-500/25",
    },
  },
]

function Welcome3DStage({ reduce }: { reduce: boolean | null }) {
  const tiles = [
    { icon: Briefcase, label: "Jobs", color: "text-blue-600 bg-blue-50 border-blue-200/70", pos: "left-6 top-8 sm:left-10", delay: 0 },
    { icon: Users, label: "Team", color: "text-purple-600 bg-purple-50 border-purple-200/70", pos: "right-6 top-7 sm:right-10", delay: 0.4 },
    { icon: IndianRupee, label: "Payroll", color: "text-emerald-600 bg-emerald-50 border-emerald-200/70", pos: "left-8 bottom-7 sm:left-14", delay: 0.8 },
    { icon: BarChart3, label: "Reports", color: "text-amber-600 bg-amber-50 border-amber-200/70", pos: "right-8 bottom-7 sm:right-14", delay: 1.2 },
  ]

  return (
    <div className="relative flex h-full w-full items-center justify-center" style={{ perspective: 900 }}>
      {/* Soft concentric rings */}
      <div className="absolute h-40 w-40 rounded-full border border-blue-300/40 dark:border-blue-700/30" />
      <div className="absolute h-56 w-56 rounded-full border border-blue-200/30 dark:border-blue-800/20" />

      {/* Orbiting 3D module cards */}
      {tiles.map((tile) => {
        const Icon = tile.icon
        return (
          <motion.div
            key={tile.label}
            animate={reduce ? undefined : { y: [0, -6, 0], rotateZ: [-2, 2, -2] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: tile.delay }}
            className={cn(
              "absolute flex items-center gap-1.5 rounded-xl border bg-white/95 px-2.5 py-1.5 text-[11px] font-bold shadow-[0_10px_24px_rgba(15,23,42,0.10)] backdrop-blur-md dark:bg-slate-900/95",
              tile.color,
              tile.pos
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{tile.label}</span>
          </motion.div>
        )
      })}

      {/* Central 3D tilted glass cube emblem */}
      <motion.div
        animate={reduce ? undefined : { y: [0, -8, 0], rotateY: [-10, 10, -10], rotateX: [6, 12, 6] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformStyle: "preserve-3d" }}
        className="relative flex h-24 w-24 items-center justify-center rounded-[28px] border border-white/80 bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500 shadow-[0_24px_48px_rgba(37,99,235,0.35),inset_0_2px_4px_rgba(255,255,255,0.45)]"
      >
        <div className="absolute inset-1.5 rounded-[22px] border border-white/25 bg-white/10 backdrop-blur-xs" />
        <Sparkles className="relative h-10 w-10 text-white drop-shadow-[0_4px_12px_rgba(255,255,255,0.45)]" />
      </motion.div>
    </div>
  )
}

function Command3DStage({ reduce }: { reduce: boolean | null }) {
  return (
    <div className="relative flex h-full w-full items-center justify-center px-6" style={{ perspective: 900 }}>
      <motion.div
        animate={reduce ? undefined : { y: [0, -5, 0], rotateX: [8, 4, 8], rotateY: [-6, 6, -6] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformStyle: "preserve-3d" }}
        className="w-full max-w-[300px] rounded-2xl border border-white/90 bg-white/95 p-3 shadow-[0_24px_50px_rgba(99,102,241,0.20)] backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95"
      >
        {/* Search bar */}
        <div className="flex items-center gap-2 rounded-xl border border-violet-200/80 bg-violet-50/60 px-3 py-2 dark:border-violet-800/50 dark:bg-violet-950/30">
          <Search className="h-3.5 w-3.5 text-violet-600" />
          <span className="text-[11px] font-medium text-slate-500">Jump to jobs, payroll, invoices…</span>
        </div>

        {/* Simulated result rows */}
        <div className="mt-2.5 space-y-1.5">
          {[
            { icon: Briefcase, label: "Active Work Orders", tag: "Jobs" },
            { icon: Users, label: "Employee Directory", tag: "HR" },
            { icon: IndianRupee, label: "Generate GST Invoice", tag: "Finance" },
          ].map((row, idx) => {
            const Icon = row.icon
            return (
              <div
                key={row.label}
                className={cn(
                  "flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px]",
                  idx === 0
                    ? "bg-violet-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300"
                )}
              >
                <span className="flex items-center gap-2 font-semibold">
                  <Icon className="h-3 w-3" />
                  {row.label}
                </span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[9px] font-bold",
                    idx === 0 ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500 dark:bg-slate-800"
                  )}
                >
                  {row.tag}
                </span>
              </div>
            )
          })}
        </div>
      </motion.div>

      {/* Raised 3D Keycap floating badge */}
      <motion.div
        animate={reduce ? undefined : { y: [0, -7, 0] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
        className="absolute right-6 top-5 flex items-center gap-1.5 sm:right-10"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-200 bg-white text-sm font-black text-violet-700 shadow-[0_5px_0_#ddd6fe,0_12px_24px_rgba(99,102,241,0.22)]">
          ⌘
        </span>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-200 bg-white text-sm font-black text-violet-700 shadow-[0_5px_0_#ddd6fe,0_12px_24px_rgba(99,102,241,0.22)]">
          K
        </span>
      </motion.div>
    </div>
  )
}

function Tables3DStage({ reduce }: { reduce: boolean | null }) {
  return (
    <div className="relative flex h-full w-full items-center justify-center px-6" style={{ perspective: 900 }}>
      {/* Back stacked glass card */}
      <motion.div
        animate={reduce ? undefined : { y: [0, 4, 0], rotateZ: [-4, -3, -4] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="absolute h-32 w-[260px] rounded-2xl border border-emerald-200/70 bg-emerald-100/60 shadow-lg dark:bg-emerald-950/40"
      />

      {/* Front 3D tilted data table card */}
      <motion.div
        animate={reduce ? undefined : { y: [0, -6, 0], rotateX: [8, 4, 8], rotateY: [6, -4, 6] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="relative w-full max-w-[290px] rounded-2xl border border-white/90 bg-white/95 p-3 shadow-[0_24px_48px_rgba(16,185,129,0.22)] dark:border-slate-700 dark:bg-slate-900/95"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100">
            <Table2 className="h-3.5 w-3.5 text-emerald-600" />
            Live Operations Grid
          </span>
          <span className="flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
            <SlidersHorizontal className="h-2.5 w-2.5" /> Filtered
          </span>
        </div>

        <div className="mt-2.5 space-y-2">
          {[
            { name: "CNC Maintenance", pct: "w-4/5", status: "Active", cls: "bg-emerald-500" },
            { name: "Monthly Payroll", pct: "w-3/5", status: "Ready", cls: "bg-teal-500" },
            { name: "Vendor Dispatch", pct: "w-11/12", status: "Done", cls: "bg-cyan-500" },
          ].map((item) => (
            <div key={item.name} className="space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-semibold text-slate-700 dark:text-slate-200">{item.name}</span>
                <span className="font-bold text-emerald-600">{item.status}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className={cn("h-full rounded-full", item.pct, item.cls)} />
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Floating export pill */}
      <motion.div
        animate={reduce ? undefined : { y: [0, -7, 0] }}
        transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
        className="absolute bottom-5 right-6 flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-emerald-700 shadow-[0_10px_24px_rgba(16,185,129,0.2)] sm:right-12"
      >
        <Download className="h-3 w-3" />
        CSV · PDF
      </motion.div>
    </div>
  )
}

function Ai3DStage({ reduce }: { reduce: boolean | null }) {
  return (
    <div className="relative flex h-full w-full items-center justify-center" style={{ perspective: 900 }}>
      {/* Pulsing aura ring */}
      <motion.div
        animate={reduce ? undefined : { scale: [1, 1.12, 1], opacity: [0.45, 0.2, 0.45] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        className="absolute h-36 w-36 rounded-full bg-gradient-to-tr from-indigo-400/30 via-purple-400/25 to-blue-400/30 blur-md"
      />
      <div className="absolute h-32 w-32 rounded-full border border-indigo-200/70 bg-white/50 backdrop-blur-sm dark:border-indigo-700/40 dark:bg-slate-900/40" />

      {/* Existing 3D SmartERP AI mascot */}
      <motion.img
        src="/ai/smarterp-ai-robot.png"
        alt="SmartERP AI Assistant"
        animate={reduce ? undefined : { y: [0, -9, 0], rotateZ: [-2, 2, -2] }}
        transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
        className="relative h-32 w-32 object-contain drop-shadow-[0_20px_28px_rgba(79,70,229,0.35)] select-none sm:h-36 sm:w-36"
      />

      {/* Floating chat bubble */}
      <motion.div
        animate={reduce ? undefined : { y: [0, -5, 0] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
        className="absolute right-5 top-6 flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-indigo-100 bg-white px-3 py-1.5 text-[10px] font-bold text-slate-700 shadow-[0_10px_24px_rgba(79,70,229,0.18)] sm:right-10"
      >
        <Bot className="h-3.5 w-3.5 text-indigo-600" />
        “Show active jobs”
      </motion.div>

      <motion.div
        animate={reduce ? undefined : { y: [0, -4, 0] }}
        transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
        className="absolute bottom-6 left-5 flex items-center gap-1 rounded-xl border border-indigo-100 bg-white/95 px-2.5 py-1 text-[10px] font-bold text-indigo-700 shadow-md sm:left-10"
      >
        <Sparkles className="h-3 w-3 text-indigo-600" />
        Basic · Pro · Enterprise
      </motion.div>
    </div>
  )
}

export function OnboardingTourModal() {
  const { user } = useAuth()
  const reduceMotion = useReducedMotion()
  const [mounted, setMounted] = useState(false)
  const [open, setOpen] = useState(false)
  const [currentStep, setCurrentStep] = useState(0)
  const [direction, setDirection] = useState(1)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!user || !mounted) return
    if (user.role === "super_admin") return

    const storageKey = `smarterp_onboarding_completed_${user.id || user.company_id}`
    const isCompleted =
      localStorage.getItem(storageKey) === "true" ||
      localStorage.getItem("smarterp_onboarding_completed") === "true"

    if (!isCompleted) {
      const timer = setTimeout(() => setOpen(true), 1200)
      return () => clearTimeout(timer)
    }
  }, [user, mounted])

  const handleComplete = useCallback(() => {
    if (typeof window !== "undefined") {
      if (user) {
        const storageKey = `smarterp_onboarding_completed_${user.id || user.company_id}`
        localStorage.setItem(storageKey, "true")
      }
      localStorage.setItem("smarterp_onboarding_completed", "true")
    }
    setOpen(false)
  }, [user])

  const goToStep = (next: number) => {
    if (next === currentStep || next < 0 || next >= TOUR_STEPS.length) return
    setDirection(next > currentStep ? 1 : -1)
    setCurrentStep(next)
  }

  const handleNext = () => {
    if (currentStep < TOUR_STEPS.length - 1) {
      goToStep(currentStep + 1)
    } else {
      handleComplete()
    }
  }

  const handleBack = () => {
    if (currentStep > 0) {
      goToStep(currentStep - 1)
    }
  }

  if (!mounted || !open) return null

  const step = TOUR_STEPS[currentStep]
  const progressPct = ((currentStep + 1) / TOUR_STEPS.length) * 100
  const isLast = currentStep === TOUR_STEPS.length - 1

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) handleComplete() }}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[520px] p-0 gap-0 overflow-hidden rounded-3xl border border-white/80 bg-white shadow-[0_32px_90px_rgba(15,23,42,0.22)] dark:border-slate-800 dark:bg-slate-950 [&>button]:hidden">
        <div className="sr-only">
          <DialogTitle>SmartERP Onboarding Tour</DialogTitle>
          <DialogDescription>Step-by-step guide to get you started with SmartERP.</DialogDescription>
        </div>

        {/* Animated Progress Strip */}
        <div className="relative h-1.5 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <motion.div
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ type: "spring", stiffness: 220, damping: 28 }}
            className={cn("h-full bg-gradient-to-r", step.accent.bar)}
          />
        </div>

        {/* 3D Animated Showcase Stage */}
        <div className={cn("relative h-52 sm:h-60 w-full bg-gradient-to-br overflow-hidden transition-colors duration-500", step.accent.stageBg)}>
          {/* Ambient glow orb */}
          <div className={cn("pointer-events-none absolute -top-10 left-1/2 h-44 w-64 -translate-x-1/2 rounded-full blur-3xl", step.accent.glow)} />

          {/* Top Bar inside stage: Step badge + single clean Skip button */}
          <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 pt-3.5 sm:px-5">
            <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase backdrop-blur-sm", step.accent.pillBg)}>
              Step {step.badge}
            </span>
            <button
              type="button"
              onClick={handleComplete}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-slate-600 shadow-2xs backdrop-blur-sm transition hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300"
            >
              Skip Tour
              <X className="h-3 w-3" />
            </button>
          </div>

          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={step.id}
              custom={direction}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: direction * 36, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: direction * -36, scale: 0.94 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="h-full w-full"
            >
              {step.id === "welcome" && <Welcome3DStage reduce={reduceMotion} />}
              {step.id === "command" && <Command3DStage reduce={reduceMotion} />}
              {step.id === "tables" && <Tables3DStage reduce={reduceMotion} />}
              {step.id === "ai" && <Ai3DStage reduce={reduceMotion} />}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Content & Controls */}
        <div className="p-6 sm:p-7 space-y-5">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={step.id}
              custom={direction}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
              className="space-y-2.5 text-center sm:text-left"
            >
              <div>
                <h3 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                  {step.title}
                </h3>
                <p className={cn("mt-0.5 text-xs font-bold tracking-wide", step.accent.text)}>
                  {step.subtitle}
                </p>
              </div>

              <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                {step.description}
              </p>

              <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  {step.highlight}
                </span>
                {step.shortcut && (
                  <kbd className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px] font-bold text-slate-600 shadow-[0_2px_0_#e2e8f0] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                    <Command className="h-3 w-3" />
                    {step.shortcut.replace("⌘", "")}
                  </kbd>
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Clickable step dots */}
          <div className="flex items-center justify-center gap-2 pt-1">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goToStep(idx)}
                aria-label={`Go to step ${idx + 1}: ${s.title}`}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40",
                  idx === currentStep
                    ? cn("w-7 bg-gradient-to-r", step.accent.bar)
                    : "w-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700"
                )}
              />
            ))}
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              onClick={handleBack}
              disabled={currentStep === 0}
              className="h-10 rounded-xl border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Back
            </Button>

            <Button
              size="sm"
              onClick={handleNext}
              className={cn(
                "h-10 rounded-xl px-5 text-xs font-bold text-white shadow-lg transition-transform active:scale-[0.98]",
                step.accent.btn
              )}
            >
              {isLast ? (
                <>
                  Get Started
                  <CheckCircle2 className="ml-1.5 h-4 w-4" />
                </>
              ) : (
                <>
                  Next
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
