"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useEffect, useRef } from "react"
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
  AnimatePresence,
} from "framer-motion"
import { Button } from "@/components/ui/button"
import { PricingSection } from "@/components/pricing-section"
import {
  Building2,
  Users,
  Clock,
  DollarSign,
  MessageSquare,
  MapPin,
  ShieldCheck,
  Zap,
  ArrowRight,
  CheckCircle2,
  Play,
  Pause,
  Volume2,
  VolumeX,
  UserCheck,
  Sparkles,
  ExternalLink,
  Smartphone,
  ChevronRight,
  Mail,
  Phone,
  Menu,
  X,
  RefreshCw,
  Cpu,
  Activity,
  FileText,
  Radio,
  Layers,
  Check,
  TrendingUp,
  Lock,
} from "lucide-react"

const EASE_OUT = [0.22, 1, 0.36, 1] as const

const CAPABILITY_RIBBON = [
  "CNC Alarm Decoding",
  "Live GPS Dispatch",
  "Geofenced Attendance",
  "Automated Payroll",
  "GST Tax Invoicing",
  "Multi-Agent AI Copilot",
  "Client Live Tracking",
  "Mobile Field PWA",
  "Multi-Tenant RBAC",
  "Audit-Ready Logs",
]

const DEMO_CHAPTERS = [
  { id: "dispatch", label: "Smart Dispatch", icon: Radio, detail: "Assign engineers in seconds with live skill & location visibility." },
  { id: "ai", label: "CNC AI Copilot", icon: Cpu, detail: "Decode alarms, inspect machine history, and diagnose faults faster." },
  { id: "payroll", label: "Auto Payroll", icon: DollarSign, detail: "Turn verified field hours into accurate, audit-ready payouts." },
  { id: "portal", label: "Client Portal", icon: UserCheck, detail: "Give customers a branded live view of every active service request." },
]

function AnimatedCounter({ target, suffix = "+" }: { target: number; suffix?: string }) {
  const [value, setValue] = useState(0)
  const ref = useRef<HTMLSpanElement | null>(null)
  const startedRef = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === "undefined") {
      setValue(target)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !startedRef.current) {
          startedRef.current = true
          const duration = 1200
          const start = performance.now()
          const tick = (now: number) => {
            const progress = Math.min((now - start) / duration, 1)
            const eased = 1 - Math.pow(1 - progress, 3)
            setValue(Math.round(target * eased))
            if (progress < 1) requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
          observer.disconnect()
        }
      },
      { threshold: 0.25 }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [target])

  return (
    <span ref={ref} suppressHydrationWarning>
      {value.toLocaleString()}
      {suffix}
    </span>
  )
}

function BentoCard({
  children,
  className = "",
  delay = 0,
}: {
  children: React.ReactNode
  className?: string
  delay?: number
}) {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const [spot, setSpot] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, delay, ease: EASE_OUT }}
      onMouseMove={(e) => {
        const rect = cardRef.current?.getBoundingClientRect()
        if (!rect) return
        setSpot({ x: e.clientX - rect.left, y: e.clientY - rect.top, active: true })
      }}
      onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
      className={`group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white/85 p-6 backdrop-blur-xl shadow-[0_8px_30px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-1 hover:border-blue-300/80 hover:shadow-[0_20px_50px_-18px_rgba(37,99,235,0.18)] ${className}`}
    >
      {/* Subtle light-mode cursor spotlight */}
      <div
        className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-300"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(360px circle at ${spot.x}px ${spot.y}px, rgba(59,130,246,0.09), transparent 65%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  )
}

export function LandingPage() {
  const router = useRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [activeChapter, setActiveChapter] = useState("dispatch")

  // Scroll progress bar
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  })

  // Hero 3D stage parallax tilt on scroll
  const heroStageRef = useRef<HTMLDivElement | null>(null)
  const { scrollYProgress: stageProgress } = useScroll({
    target: heroStageRef,
    offset: ["start end", "end start"],
  })
  const stageRotateX = useTransform(stageProgress, [0, 0.45, 1], [10, 0, -3])
  const stageScale = useTransform(stageProgress, [0, 0.45, 1], [0.96, 1, 0.99])

  // Demo Video Controls
  const demoVideoRef = useRef<HTMLVideoElement | null>(null)
  const [isDemoPlaying, setIsDemoPlaying] = useState(false)
  const [isDemoMuted, setIsDemoMuted] = useState(true)
  const [demoVideoError, setDemoVideoError] = useState(false)

  // Hero Video Controls
  const heroVideoRef = useRef<HTMLVideoElement | null>(null)
  const [isHeroMuted, setIsHeroMuted] = useState(true)
  const [heroVideoError, setHeroVideoError] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [isHeroPlaying, setIsHeroPlaying] = useState(false)

  useEffect(() => {
    if (typeof window === "undefined") return
    setIsMobile(window.innerWidth < 768)
    const onScroll = () => setScrolled(window.scrollY > 18)
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  // Pre-warm router cache for instant navigation
  useEffect(() => {
    try {
      router.prefetch("/auth/login?mode=signup")
      router.prefetch("/auth/login?mode=login")
      router.prefetch("/customer/landing")
    } catch (_) {}
  }, [router])

  // Lazy load product demo video only when scrolled near viewport
  useEffect(() => {
    const videoEl = demoVideoRef.current
    if (!videoEl || typeof IntersectionObserver === "undefined") return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (!videoEl.src || videoEl.src === window.location.href) {
              videoEl.src = "/videos/product-demo.mp4"
              videoEl.load()
            }
            videoEl.play().then(() => setIsDemoPlaying(true)).catch(() => {})
          } else if (videoEl.src) {
            videoEl.pause()
            setIsDemoPlaying(false)
          }
        })
      },
      { rootMargin: "300px" }
    )

    observer.observe(videoEl)
    return () => observer.disconnect()
  }, [])

  const toggleDemoPlay = () => {
    if (!demoVideoRef.current) return
    if (isDemoPlaying) {
      demoVideoRef.current.pause()
      setIsDemoPlaying(false)
    } else {
      demoVideoRef.current.play().then(() => setIsDemoPlaying(true)).catch(() => {})
    }
  }

  const toggleDemoMute = () => {
    if (!demoVideoRef.current) return
    demoVideoRef.current.muted = !isDemoMuted
    setIsDemoMuted(!isDemoMuted)
  }

  const toggleHeroMute = () => {
    if (!heroVideoRef.current) return
    heroVideoRef.current.muted = !isHeroMuted
    setIsHeroMuted(!isHeroMuted)
  }

  const benefits = [
    "Reduce operational downtime & manual overhead by up to 40%",
    "Live GPS location and job status sync across field engineers",
    "Dedicated Customer Portal for real-time service tracking",
    "Automated payroll processing with full audit compliance",
    "Mobile-optimized Field PWA for on-site CNC technicians",
    "Enterprise multi-tenant security with role-based access control",
  ]

  const trackingSteps = [
    { label: "Request Created", time: "09:15 AM", done: true },
    { label: "Engineer Dispatched", time: "09:28 AM", done: true },
    { label: "On-Site Diagnosis", time: "In Progress", active: true },
    { label: "Approved & Invoiced", time: "Upcoming", done: false },
  ]

  return (
    <div className="relative min-h-screen w-full max-w-full overflow-x-clip bg-white text-slate-900 selection:bg-blue-100 selection:text-blue-900">
      {/* Inline keyframes for silky GPU-composited marquee & shimmer */}
      <style jsx global>{`
        @keyframes smarterp-marquee {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
        @keyframes smarterp-aurora-drift {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(28px, -18px, 0) scale(1.06); }
        }
        @keyframes smarterp-shimmer {
          0% { transform: translateX(-120%); }
          100% { transform: translateX(220%); }
        }
        .smarterp-marquee-track {
          animation: smarterp-marquee 30s linear infinite;
        }
        .smarterp-marquee-track:hover {
          animation-play-state: paused;
        }
        .smarterp-aurora-a {
          animation: smarterp-aurora-drift 16s ease-in-out infinite;
        }
        .smarterp-aurora-b {
          animation: smarterp-aurora-drift 22s ease-in-out infinite reverse;
        }
        .smarterp-cta-shimmer::after {
          content: "";
          position: absolute;
          inset: 0;
          width: 45%;
          background: linear-gradient(110deg, transparent 20%, rgba(255,255,255,0.45) 50%, transparent 80%);
          transform: translateX(-120%);
          animation: smarterp-shimmer 3.8s ease-in-out infinite;
        }
        @keyframes smarterp-orbit-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes smarterp-orbit-spin-rev {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
        @keyframes smarterp-float-slow {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
          50% { transform: translate3d(0, -14px, 0) rotate(2deg); }
        }
        @keyframes smarterp-float-reverse {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
          50% { transform: translate3d(0, 14px, 0) rotate(-2deg); }
        }
        @keyframes smarterp-beam-glide {
          0%, 100% { transform: translate3d(-6%, 0, 0) rotate(-18deg); opacity: 0.35; }
          50% { transform: translate3d(6%, 3%, 0) rotate(-18deg); opacity: 0.6; }
        }
        .smarterp-orbit-cw { animation: smarterp-orbit-spin 64s linear infinite; }
        .smarterp-orbit-ccw { animation: smarterp-orbit-spin-rev 48s linear infinite; }
        .smarterp-float-slow { animation: smarterp-float-slow 8s ease-in-out infinite; }
        .smarterp-float-rev { animation: smarterp-float-reverse 9.5s ease-in-out infinite; }
        .smarterp-beam { animation: smarterp-beam-glide 14s ease-in-out infinite; }
      `}</style>

      {/* Top Scroll Progress Bar */}
      <motion.div
        style={{ scaleX }}
        className="fixed top-0 left-0 right-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-blue-600 via-indigo-500 to-violet-500"
      />

      {/* Pure Light Ambient Background Mesh & Floating Geometric Architecture (NO dark colors) */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-gradient-to-b from-[#F4F8FF] via-white to-[#F8FAFF]" aria-hidden="true">
        {/* Crisp architectural dot grid */}
        <div
          className="absolute inset-0 opacity-[0.48]"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgba(148,163,184,0.4) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
            maskImage: "radial-gradient(ellipse 90% 70% at 50% 20%, black 40%, transparent 100%)",
            WebkitMaskImage: "radial-gradient(ellipse 90% 70% at 50% 20%, black 40%, transparent 100%)",
          }}
        />

        {/* Soft luminous pastel aurora orbs */}
        <div className="smarterp-aurora-a absolute -top-40 left-[10%] h-[540px] w-[540px] rounded-full bg-blue-200/50 blur-[110px]" />
        <div className="smarterp-aurora-b absolute -top-24 right-[6%] h-[480px] w-[480px] rounded-full bg-indigo-200/45 blur-[120px]" />
        <div className="smarterp-aurora-a absolute top-[38%] -left-24 h-[440px] w-[440px] rounded-full bg-sky-100/65 blur-[100px]" />
        <div className="smarterp-aurora-b absolute top-[58%] -right-24 h-[460px] w-[460px] rounded-full bg-violet-100/60 blur-[110px]" />

        {/* Subtle drifting diagonal light ribbons */}
        <div className="smarterp-beam absolute -top-32 left-[18%] h-[780px] w-[180px] bg-gradient-to-b from-blue-200/25 via-white/10 to-transparent blur-2xl" />
        <div className="smarterp-beam absolute -top-20 right-[20%] h-[760px] w-[160px] bg-gradient-to-b from-violet-200/22 via-white/10 to-transparent blur-2xl" style={{ animationDelay: "-6s" }} />

        {/* Rotating precision concentric orbital rings (centered behind hero) */}
        <div className="absolute left-1/2 top-[34%] h-[920px] w-[920px] -translate-x-1/2 -translate-y-1/2 opacity-70">
          <svg viewBox="0 0 920 920" className="smarterp-orbit-cw h-full w-full fill-none">
            <circle cx="460" cy="460" r="390" stroke="url(#orbGrad1)" strokeWidth="1" strokeDasharray="6 14" />
            <circle cx="460" cy="460" r="450" stroke="url(#orbGrad2)" strokeWidth="1" />
            <circle cx="850" cy="460" r="5" className="fill-blue-400/70" />
            <circle cx="70" cy="460" r="4" className="fill-indigo-400/60" />
            <defs>
              <linearGradient id="orbGrad1" x1="0" y1="0" x2="920" y2="920" gradientUnits="userSpaceOnUse">
                <stop stopColor="#60A5FA" stopOpacity="0.4" />
                <stop offset="0.5" stopColor="#818CF8" stopOpacity="0.18" />
                <stop offset="1" stopColor="#A78BFA" stopOpacity="0.35" />
              </linearGradient>
              <linearGradient id="orbGrad2" x1="920" y1="0" x2="0" y2="920" gradientUnits="userSpaceOnUse">
                <stop stopColor="#93C5FD" stopOpacity="0.22" />
                <stop offset="1" stopColor="#C4B5FD" stopOpacity="0.22" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div className="absolute left-1/2 top-[34%] h-[620px] w-[620px] -translate-x-1/2 -translate-y-1/2 opacity-60">
          <svg viewBox="0 0 620 620" className="smarterp-orbit-ccw h-full w-full fill-none">
            <circle cx="310" cy="310" r="295" stroke="rgba(99,102,241,0.16)" strokeWidth="1" strokeDasharray="4 18" />
            <circle cx="310" cy="15" r="4.5" className="fill-violet-400/70" />
            <circle cx="310" cy="605" r="3.5" className="fill-sky-400/70" />
          </svg>
        </div>

        {/* Floating frosted geometric squircles along margins */}
        <div className="smarterp-float-slow absolute left-[6%] top-[24%] hidden h-16 w-16 rotate-12 rounded-2xl border border-blue-200/60 bg-white/45 shadow-[0_12px_32px_rgba(37,99,235,0.08)] backdrop-blur-md lg:block" />
        <div className="smarterp-float-rev absolute right-[7%] top-[20%] hidden h-14 w-14 -rotate-12 rounded-2xl border border-indigo-200/60 bg-white/45 shadow-[0_12px_32px_rgba(79,70,229,0.08)] backdrop-blur-md lg:block" />
        <div className="smarterp-float-rev absolute left-[4%] top-[68%] hidden h-12 w-12 rotate-45 rounded-xl border border-sky-200/70 bg-white/40 shadow-[0_8px_24px_rgba(14,165,233,0.08)] backdrop-blur-md lg:block" />
        <div className="smarterp-float-slow absolute right-[5%] top-[72%] hidden h-20 w-20 -rotate-6 rounded-3xl border border-violet-200/60 bg-white/40 shadow-[0_12px_32px_rgba(124,58,237,0.08)] backdrop-blur-md lg:block" />

        {/* Subtle glowing floating telemetry dots */}
        <div className="absolute left-[16%] top-[16%] h-2.5 w-2.5 rounded-full bg-blue-400/60 shadow-[0_0_16px_rgba(59,130,246,0.55)] animate-pulse" />
        <div className="absolute right-[15%] top-[30%] h-2 w-2 rounded-full bg-indigo-400/60 shadow-[0_0_14px_rgba(99,102,241,0.55)] animate-pulse" style={{ animationDelay: "1.1s" }} />
        <div className="absolute left-[13%] top-[54%] h-2 w-2 rounded-full bg-emerald-400/65 shadow-[0_0_14px_rgba(16,185,129,0.5)] animate-pulse" style={{ animationDelay: "0.6s" }} />
        <div className="absolute right-[18%] top-[58%] h-2.5 w-2.5 rounded-full bg-violet-400/60 shadow-[0_0_16px_rgba(139,92,246,0.5)] animate-pulse" style={{ animationDelay: "1.8s" }} />
      </div>

      {/* Content Wrapper */}
      <div className="relative z-10 w-full max-w-full">
        {/* ── 1. Premium Floating Glass Header ────────────────────────────── */}
        <header
          className={`sticky top-0 z-50 w-full transition-all duration-300 ${
            scrolled
              ? "border-b border-slate-200/80 bg-white/85 backdrop-blur-xl shadow-[0_8px_30px_rgba(15,23,42,0.04)]"
              : "border-b border-slate-200/50 bg-white/65 backdrop-blur-lg"
          }`}
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
            <Link href="/" className="group flex shrink-0 items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 shadow-[0_6px_18px_rgba(37,99,235,0.28)] transition-transform duration-300 group-hover:scale-105">
                <Building2 className="h-5 w-5 text-white" />
              </div>
              <span className="text-lg font-black tracking-tight text-slate-900 sm:text-xl">
                SmartERP<span className="text-blue-600">.</span>
              </span>
            </Link>

            {/* Clean single navigation list (no duplicate Customer Portal link) */}
            <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
              <a href="#demo" className="transition-colors hover:text-blue-600">Product Demo</a>
              <a href="#features" className="transition-colors hover:text-blue-600">Features</a>
              <a href="#pricing" className="transition-colors hover:text-blue-600">Pricing</a>
              <a href="#benefits" className="transition-colors hover:text-blue-600">Why SmartERP</a>
            </nav>

            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="hidden items-center gap-1.5 rounded-xl border-slate-200 bg-white/90 px-3.5 text-xs font-semibold text-slate-700 shadow-xs transition-all hover:border-blue-200 hover:bg-blue-50/70 hover:text-blue-700 sm:inline-flex"
              >
                <Link href="/customer/landing" prefetch={true}>
                  <UserCheck className="h-3.5 w-3.5 text-blue-600" />
                  Customer Portal
                </Link>
              </Button>

              <Button
                asChild
                variant="ghost"
                size="sm"
                className="hidden rounded-xl px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 sm:inline-flex sm:text-sm"
              >
                <Link href="/auth/login?mode=login" prefetch={true}>
                  Sign In
                </Link>
              </Button>

              <Button
                asChild
                size="sm"
                className="smarterp-cta-shimmer relative overflow-hidden rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 text-xs font-semibold text-white shadow-[0_8px_22px_rgba(37,99,235,0.28)] transition-all hover:from-blue-700 hover:to-indigo-700 hover:shadow-[0_10px_28px_rgba(37,99,235,0.34)] sm:px-4 sm:text-sm"
              >
                <Link href="/auth/login?mode=signup" prefetch={true}>
                  Get Started
                </Link>
              </Button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 md:hidden"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.24, ease: EASE_OUT }}
                className="overflow-hidden border-t border-slate-200/80 bg-white/95 backdrop-blur-xl md:hidden"
              >
                <div className="space-y-1.5 px-4 py-4">
                  <Link
                    href="/auth/login?mode=login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block rounded-xl bg-slate-100 px-3.5 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-200/70"
                  >
                    Sign In to Account
                  </Link>
                  {[
                    { href: "#demo", label: "Product Demo" },
                    { href: "#features", label: "Features" },
                    { href: "#pricing", label: "Pricing" },
                    { href: "#benefits", label: "Why SmartERP" },
                  ].map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="block rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-blue-50 hover:text-blue-700"
                    >
                      {item.label}
                    </a>
                  ))}
                  <Link
                    href="/customer/landing"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl bg-blue-50 px-3.5 py-2.5 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-100/80"
                  >
                    <Sparkles className="h-4 w-4" />
                    Customer Portal
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        {/* ── 2. Hero Section ─────────────────────────────────────────────── */}
        <section className="relative px-4 pt-12 pb-16 sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
          {/* Desktop Floating Glassmorphic Wing Cards (strictly in outer margins, never overlapping headline) */}
          <div className="pointer-events-none absolute inset-x-0 top-10 mx-auto hidden max-w-[1440px] select-none xl:block" aria-hidden="true">
            {/* Top-Left: Live GPS Dispatch */}
            <motion.div
              initial={{ opacity: 0, x: -24, y: 12 }}
              animate={{ opacity: 1, x: 0, y: [0, -10, 0] }}
              transition={{ opacity: { duration: 0.7 }, x: { duration: 0.7, ease: EASE_OUT }, y: { duration: 6, repeat: Infinity, ease: "easeInOut" } }}
              className="absolute left-8 top-4 w-56 rounded-2xl border border-blue-200/75 bg-white/88 p-3.5 shadow-[0_18px_45px_-16px_rgba(37,99,235,0.2)] backdrop-blur-xl"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-600">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-500 opacity-70" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-600" />
                  </span>
                  Live Dispatch
                </span>
                <Radio className="h-3.5 w-3.5 text-blue-500" />
              </div>
              <p className="text-xs font-extrabold text-slate-900">12 Engineers Active</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Geofenced GPS verified</p>
              <div className="mt-2.5 flex items-center -space-x-1.5">
                {["bg-blue-500", "bg-indigo-500", "bg-emerald-500", "bg-violet-500"].map((bg, idx) => (
                  <span key={idx} className={`h-5 w-5 rounded-full border-2 border-white ${bg}`} />
                ))}
                <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-slate-100 text-[9px] font-bold text-slate-600">+8</span>
              </div>
            </motion.div>

            {/* Bottom-Left: Automated Payroll */}
            <motion.div
              initial={{ opacity: 0, x: -24, y: 12 }}
              animate={{ opacity: 1, x: 0, y: [0, 10, 0] }}
              transition={{ opacity: { duration: 0.7, delay: 0.18 }, x: { duration: 0.7, delay: 0.18, ease: EASE_OUT }, y: { duration: 7.2, repeat: Infinity, ease: "easeInOut", delay: 0.6 } }}
              className="absolute left-12 top-72 w-52 rounded-2xl border border-emerald-200/75 bg-white/88 p-3.5 shadow-[0_18px_45px_-16px_rgba(16,185,129,0.18)] backdrop-blur-xl"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Payroll Sync</span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Auto</span>
              </div>
              <div className="flex h-8 items-end gap-1.5">
                {[38, 62, 48, 78, 66, 94, 84].map((h, idx) => (
                  <div
                    key={idx}
                    className="flex-1 rounded-t-sm bg-gradient-to-t from-emerald-500 to-teal-300 opacity-85"
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
              <p className="mt-2 text-[11px] font-semibold text-slate-700">100% audit-ready payouts</p>
            </motion.div>

            {/* Top-Right: CNC AI Diagnosis */}
            <motion.div
              initial={{ opacity: 0, x: 24, y: 12 }}
              animate={{ opacity: 1, x: 0, y: [0, 10, 0] }}
              transition={{ opacity: { duration: 0.7, delay: 0.1 }, x: { duration: 0.7, delay: 0.1, ease: EASE_OUT }, y: { duration: 6.4, repeat: Infinity, ease: "easeInOut", delay: 0.3 } }}
              className="absolute right-8 top-6 w-56 rounded-2xl border border-indigo-200/75 bg-white/88 p-3.5 shadow-[0_18px_45px_-16px_rgba(79,70,229,0.2)] backdrop-blur-xl"
            >
              <div className="mb-2 flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-tr from-blue-600 to-violet-600 text-white shadow-sm">
                  <Cpu className="h-3.5 w-3.5" />
                </div>
                <div className="text-left">
                  <p className="text-[11px] font-extrabold text-slate-900">CNC AI Copilot</p>
                  <p className="text-[10px] font-medium text-indigo-600">Fanuc 0i-MF</p>
                </div>
              </div>
              <div className="rounded-xl bg-indigo-50/80 px-2.5 py-1.5 text-left text-[11px] font-semibold text-indigo-800">
                Alarm 401 diagnosed · 98% match
              </div>
            </motion.div>

            {/* Bottom-Right: Invoice Paid */}
            <motion.div
              initial={{ opacity: 0, x: 24, y: 12 }}
              animate={{ opacity: 1, x: 0, y: [0, -10, 0] }}
              transition={{ opacity: { duration: 0.7, delay: 0.24 }, x: { duration: 0.7, delay: 0.24, ease: EASE_OUT }, y: { duration: 7.5, repeat: Infinity, ease: "easeInOut", delay: 1 } }}
              className="absolute right-12 top-72 w-52 rounded-2xl border border-violet-200/75 bg-white/88 p-3.5 shadow-[0_18px_45px_-16px_rgba(124,58,237,0.18)] backdrop-blur-xl"
            >
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold text-slate-500">INV-2026-0042</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" /> Paid
                </span>
              </div>
              <p className="text-left text-sm font-black text-slate-900">₹42,500</p>
              <p className="mt-0.5 text-left text-[10px] font-medium text-slate-500">GST invoice sent to client</p>
            </motion.div>
          </div>

          <div className="mx-auto max-w-7xl text-center">
            {/* Animated Status Pill */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
              className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-blue-200/80 bg-white/85 px-4 py-1.5 text-xs font-semibold text-blue-700 shadow-[0_6px_20px_rgba(37,99,235,0.08)] backdrop-blur-md"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-500 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-600" />
              </span>
              Next-Gen ERP &amp; CNC Field Workforce Intelligence
              <ChevronRight className="h-3.5 w-3.5 text-blue-500" />
            </motion.div>

            {/* Hero Display Heading */}
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.06, ease: EASE_OUT }}
              className="mx-auto mb-6 max-w-4xl text-4xl font-black leading-[1.06] tracking-[-0.03em] text-slate-900 sm:text-6xl lg:text-[4.65rem]"
            >
              Streamline Field Crews &amp; Operations{" "}
              <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 bg-clip-text text-transparent">
                With Precision.
              </span>
            </motion.h1>

            {/* Hero Subtitle */}
            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.14, ease: EASE_OUT }}
              className="mx-auto mb-9 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg"
            >
              The intelligent platform built for CNC service, industrial maintenance, and field engineering teams. Track live jobs, diagnose machine issues faster, automate payroll, and give your customers real-time visibility.
            </motion.p>

            {/* Action CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.22, ease: EASE_OUT }}
              className="mb-5 flex flex-col items-center justify-center gap-3.5 sm:flex-row"
            >
              <Button
                asChild
                size="lg"
                className="smarterp-cta-shimmer group relative w-full overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 via-blue-600 to-indigo-600 px-8 py-6 text-base font-bold text-white shadow-[0_14px_34px_-8px_rgba(37,99,235,0.48)] transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-8px_rgba(37,99,235,0.55)] sm:w-auto"
              >
                <Link href="/auth/login?mode=signup" prefetch={true}>
                  Start Free Trial
                  <ArrowRight className="ml-2 h-5 w-5 transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>

              <Button
                asChild
                size="lg"
                variant="outline"
                className="w-full rounded-2xl border-slate-200/90 bg-white/90 px-8 py-6 text-base font-semibold text-slate-800 shadow-[0_8px_24px_rgba(15,23,42,0.05)] backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 sm:w-auto"
              >
                <Link href="/customer/landing" prefetch={true}>
                  <UserCheck className="mr-2 h-5 w-5 text-blue-600" />
                  Access Customer Portal
                  <ExternalLink className="ml-2 h-4 w-4 opacity-60" />
                </Link>
              </Button>
            </motion.div>

            {/* Micro Trust Line */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.34 }}
              className="mb-14 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500"
            >
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> 5 Dedicated Role Portals
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Live GPS &amp; CNC AI
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Enterprise RLS Security
              </span>
            </motion.div>

            {/* ── 3D Floating Light Command-Center Stage ──────────────────── */}
            <div ref={heroStageRef} className="relative mx-auto max-w-5xl [perspective:1400px]">
              {/* Soft outer luminous halo */}
              <div className="pointer-events-none absolute -inset-4 -z-10 rounded-[2.5rem] bg-gradient-to-tr from-blue-200/45 via-indigo-100/35 to-violet-200/40 blur-2xl" />

              {/* Floating Telemetry Card — Top Left */}
              <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
                className="absolute -left-8 top-14 z-20 hidden w-56 rounded-2xl border border-slate-200/80 bg-white/92 p-3.5 text-left shadow-[0_18px_40px_-14px_rgba(37,99,235,0.2)] backdrop-blur-xl xl:block"
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-600">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    Live Job Active
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-slate-400">#CNC-2048</span>
                </div>
                <p className="text-xs font-bold text-slate-900">Spindle Alarm Resolved</p>
                <p className="mt-0.5 text-[11px] text-slate-500">Fanuc 0i-MF · On-site engineer</p>
              </motion.div>

              {/* Floating Telemetry Card — Top Right */}
              <motion.div
                animate={{ y: [0, 10, 0] }}
                transition={{ duration: 5.8, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
                className="absolute -right-8 top-24 z-20 hidden w-56 rounded-2xl border border-indigo-200/70 bg-white/92 p-3.5 text-left shadow-[0_18px_40px_-14px_rgba(79,70,229,0.2)] backdrop-blur-xl xl:block"
              >
                <div className="mb-1.5 flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-tr from-blue-600 to-violet-600">
                    <Sparkles className="h-3.5 w-3.5 text-white" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-900">SmartERP AI</p>
                    <p className="text-[10px] font-medium text-emerald-600">Multi-Agent Online</p>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-blue-50/80 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700">
                  <span>Diagnosis Speed</span>
                  <span className="flex items-center gap-0.5">
                    <TrendingUp className="h-3 w-3" /> 3.2× faster
                  </span>
                </div>
              </motion.div>

              {/* Floating Telemetry Card — Bottom Left */}
              <motion.div
                animate={{ y: [0, 8, 0] }}
                transition={{ duration: 6.2, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
                className="absolute -left-6 bottom-10 z-20 hidden w-52 rounded-2xl border border-slate-200/80 bg-white/92 p-3.5 text-left shadow-[0_18px_40px_-14px_rgba(15,23,42,0.12)] backdrop-blur-xl xl:block"
              >
                <div className="mb-2 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-700">Today&apos;s Attendance</span>
                  <span className="font-bold text-blue-600">92%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <motion.div
                    initial={{ width: "0%" }}
                    animate={{ width: "92%" }}
                    transition={{ duration: 1.4, delay: 0.5, ease: EASE_OUT }}
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500"
                  />
                </div>
                <p className="mt-1.5 text-[10px] font-medium text-slate-500">Geofenced GPS verified</p>
              </motion.div>

              {/* Light Frosted Browser Showcase Frame */}
              <motion.div
                style={{ rotateX: stageRotateX, scale: stageScale }}
                className="overflow-hidden rounded-[1.75rem] border border-slate-200/90 bg-white/95 shadow-[0_36px_90px_-24px_rgba(37,99,235,0.22),0_12px_28px_-12px_rgba(15,23,42,0.08)] backdrop-blur-xl"
              >
                {/* Light Browser Chrome Bar */}
                <div className="flex items-center justify-between border-b border-slate-200/80 bg-gradient-to-r from-slate-50 via-white to-slate-50 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-rose-400/90" />
                    <span className="h-3 w-3 rounded-full bg-amber-400/90" />
                    <span className="h-3 w-3 rounded-full bg-emerald-400/90" />
                  </div>
                  <div className="hidden items-center gap-2 rounded-lg border border-slate-200/80 bg-white px-3.5 py-1 font-mono text-[11px] font-medium text-slate-500 shadow-xs sm:flex">
                    <Lock className="h-3 w-3 text-emerald-500" />
                    prozync.in/platform-overview
                  </div>
                  <button
                    type="button"
                    onClick={toggleHeroMute}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                  >
                    {isHeroMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-blue-600" />}
                    {isHeroMuted ? "Unmute" : "Sound On"}
                  </button>
                </div>

                {/* Video or Light-Mode Interactive Dashboard Preview Fallback */}
                <div className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/40">
                  {!heroVideoError ? (
                    <>
                      <video
                        ref={heroVideoRef}
                        src="/videos/hero-showcase.mp4"
                        autoPlay={!isMobile}
                        loop
                        muted
                        playsInline
                        preload={isMobile ? "none" : "metadata"}
                        onError={() => setHeroVideoError(true)}
                        className="h-full w-full object-cover"
                      />
                      {isMobile && !isHeroPlaying && (
                        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/82 p-5 text-center backdrop-blur-md">
                          <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Platform Showcase
                          </span>
                          <p className="mb-4 max-w-xs text-xs text-slate-600">
                            Tap to watch live field operations, automated payroll &amp; CNC tracking.
                          </p>
                          <Button
                            size="sm"
                            className="gap-2 rounded-full bg-blue-600 px-5 text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700"
                            onClick={() => {
                              if (heroVideoRef.current) {
                                heroVideoRef.current.play().then(() => setIsHeroPlaying(true)).catch(() => {})
                              }
                            }}
                          >
                            <Play className="h-4 w-4 fill-white" />
                            Watch Showcase
                          </Button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex h-full w-full flex-col justify-between p-6 text-left sm:p-8">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-700">
                            <Activity className="h-3.5 w-3.5" /> Live Workspace Preview
                          </span>
                          <h3 className="mt-2 text-lg font-extrabold text-slate-900 sm:text-2xl">
                            Unified Command Center
                          </h3>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setHeroVideoError(false)
                            heroVideoRef.current?.load()
                          }}
                          className="gap-1.5 rounded-xl border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Reload Video
                        </Button>
                      </div>

                      <div className="my-4 grid flex-1 grid-cols-1 gap-4 sm:grid-cols-3">
                        {[
                          { label: "Active Jobs", value: "28", delta: "+14% this week", color: "text-blue-600", bg: "bg-blue-50" },
                          { label: "Engineers On Site", value: "16", delta: "GPS verified", color: "text-emerald-600", bg: "bg-emerald-50" },
                          { label: "Open Invoices", value: "₹2.4L", delta: "GST ready", color: "text-indigo-600", bg: "bg-indigo-50" },
                        ].map((metric) => (
                          <div key={metric.label} className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-xs">
                            <p className="text-xs font-semibold text-slate-500">{metric.label}</p>
                            <p className={`mt-2 text-3xl font-black tracking-tight ${metric.color}`}>{metric.value}</p>
                            <span className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${metric.bg} ${metric.color}`}>
                              {metric.delta}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ── 2b. Infinite Capability Ribbon ──────────────────────────────── */}
        <div className="relative overflow-hidden border-y border-slate-200/70 bg-white/75 py-4 backdrop-blur-md">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-white to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-white to-transparent" />
          <div className="smarterp-marquee-track flex w-max items-center gap-8">
            {[...CAPABILITY_RIBBON, ...CAPABILITY_RIBBON].map((item, i) => (
              <div key={`${item}-${i}`} className="flex items-center gap-2.5 whitespace-nowrap text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500" />
                {item}
              </div>
            ))}
          </div>
        </div>

        {/* ── 2c. Animated Impact Metrics ─────────────────────────────────── */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { target: 5000, suffix: "+", label: "Active Crews", sub: "Dispatching daily", accent: "text-blue-600", bar: "from-blue-500 to-sky-400" },
              { target: 50000, suffix: "+", label: "Jobs Dispatched", sub: "Tracked end-to-end", accent: "text-indigo-600", bar: "from-indigo-500 to-blue-500" },
              { target: 1200, suffix: "+", label: "Service Teams", sub: "Across industrial sectors", accent: "text-violet-600", bar: "from-violet-500 to-indigo-500" },
              { target: 99, suffix: ".9%", label: "Platform Uptime", sub: "Enterprise reliability", accent: "text-emerald-600", bar: "from-emerald-500 to-teal-400" },
            ].map((stat, idx) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.5, delay: idx * 0.07, ease: EASE_OUT }}
                className="group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white/85 p-6 text-center shadow-[0_8px_28px_rgba(15,23,42,0.03)] backdrop-blur-xl transition-all hover:-translate-y-1 hover:border-blue-200 hover:shadow-[0_18px_40px_-18px_rgba(37,99,235,0.16)]"
              >
                <div className={`text-3xl font-black tracking-tight sm:text-4xl ${stat.accent}`}>
                  <AnimatedCounter target={stat.target} suffix={stat.suffix} />
                </div>
                <div className="mt-1.5 text-sm font-bold text-slate-900">{stat.label}</div>
                <div className="mt-0.5 text-xs text-slate-500">{stat.sub}</div>
                <div className={`mx-auto mt-4 h-1 w-12 rounded-full bg-gradient-to-r opacity-70 transition-all duration-300 group-hover:w-20 group-hover:opacity-100 ${stat.bar}`} />
              </motion.div>
            ))}
          </div>
        </section>

        {/* ── 3. Interactive Product Demo Section (LIGHT) ─────────────────── */}
        <section
          id="demo"
          className="scroll-mt-20 border-y border-slate-200/70 bg-gradient-to-b from-slate-50/90 via-blue-50/40 to-white px-4 py-20 sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-7xl text-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/90 px-4 py-1.5 text-xs font-semibold text-indigo-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Interactive Product Demo
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.05 }}
              className="mb-4 text-3xl font-black tracking-tight text-slate-900 sm:text-5xl"
            >
              See SmartERP in Action
            </motion.h2>
            <p className="mx-auto mb-9 max-w-2xl text-sm text-slate-600 sm:text-lg">
              Watch how owners, HR, field engineers, and customers stay synchronized inside one fast, modern workspace.
            </p>

            {/* Interactive Chapter Tabs */}
            <div className="mx-auto mb-8 flex max-w-3xl flex-wrap items-center justify-center gap-2">
              {DEMO_CHAPTERS.map((ch) => {
                const Icon = ch.icon
                const active = activeChapter === ch.id
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveChapter(ch.id)}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
                      active
                        ? "border-blue-600 bg-blue-600 text-white shadow-[0_8px_20px_rgba(37,99,235,0.25)]"
                        : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {ch.label}
                  </button>
                )
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.p
                key={activeChapter}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="mx-auto mb-6 max-w-xl text-xs font-medium text-blue-700 sm:text-sm"
              >
                {DEMO_CHAPTERS.find((c) => c.id === activeChapter)?.detail}
              </motion.p>
            </AnimatePresence>

            {/* Light Frosted Browser Mockup */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, ease: EASE_OUT }}
              className="mx-auto max-w-4xl overflow-hidden rounded-[1.75rem] border border-slate-200/90 bg-white shadow-[0_30px_80px_-24px_rgba(37,99,235,0.18)]"
            >
              <div className="flex items-center justify-between border-b border-slate-200/80 bg-slate-50/90 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-rose-400/90" />
                  <span className="h-3 w-3 rounded-full bg-amber-400/90" />
                  <span className="h-3 w-3 rounded-full bg-emerald-400/90" />
                </div>
                <div className="hidden rounded-lg border border-slate-200 bg-white px-4 py-1 font-mono text-xs text-slate-500 sm:block">
                  app.prozync.in/live-demo
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleDemoMute}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:bg-blue-50 hover:text-blue-700"
                    title={isDemoMuted ? "Unmute" : "Mute"}
                  >
                    {isDemoMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4 text-blue-600" />}
                  </button>
                  <button
                    type="button"
                    onClick={toggleDemoPlay}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:bg-blue-50 hover:text-blue-700"
                    title={isDemoPlaying ? "Pause" : "Play"}
                  >
                    {isDemoPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 text-blue-600" />}
                  </button>
                </div>
              </div>

              <div className="relative aspect-video bg-gradient-to-br from-slate-50 via-white to-blue-50/60">
                {!demoVideoError ? (
                  <>
                    <video
                      ref={demoVideoRef}
                      preload="none"
                      loop
                      muted
                      playsInline
                      onError={() => setDemoVideoError(true)}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={toggleDemoPlay}
                      className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/92 px-4 py-2 text-xs font-semibold text-slate-800 shadow-lg backdrop-blur-md transition-all hover:bg-white hover:text-blue-700"
                    >
                      {isDemoPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current text-blue-600" />}
                      {isDemoPlaying ? "Pause Video" : "Play Video"}
                    </button>
                  </>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                    <Sparkles className="mb-3 h-10 w-10 text-blue-500" />
                    <p className="text-base font-bold text-slate-900">Interactive Demo Ready</p>
                    <p className="mt-1 max-w-md text-xs text-slate-500">
                      Create a free workspace to explore live dispatching, AI diagnosis, payroll, and customer tracking firsthand.
                    </p>
                    <Button asChild size="sm" className="mt-5 rounded-xl bg-blue-600 text-white hover:bg-blue-700">
                      <Link href="/auth/login?mode=signup">Start Free Trial</Link>
                    </Button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        </section>

        {/* ── 4. Customer Portal Highlight (LIGHT Luminous Card) ──────────── */}
        <section id="customer-portal" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
            className="relative overflow-hidden rounded-[2rem] border border-blue-200/80 bg-gradient-to-br from-[#EEF5FF] via-white to-[#F3F0FF] p-8 shadow-[0_28px_70px_-24px_rgba(37,99,235,0.18)] sm:p-12"
          >
            {/* Subtle decorative glow */}
            <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-blue-200/40 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-violet-200/35 blur-3xl" />

            <div className="relative z-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="space-y-5 text-left lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/90 px-3.5 py-1 text-xs font-semibold text-blue-700 shadow-xs">
                  <UserCheck className="h-3.5 w-3.5 text-blue-600" />
                  For Service Clients &amp; Plant Managers
                </div>
                <h3 className="text-2xl font-black tracking-tight text-slate-900 sm:text-4xl">
                  Track Your Service Requests Live
                </h3>
                <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                  Powered by SmartERP? Access your dedicated customer portal to monitor technician arrival, real-time job updates, invoices, and service history without calling support.
                </p>
                <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-semibold text-slate-700 sm:text-sm">
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Live Map Location
                  </span>
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Instant Status Alerts
                  </span>
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" /> No App Download Required
                  </span>
                </div>
                <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                  <Button
                    asChild
                    size="lg"
                    className="rounded-xl bg-blue-600 px-6 py-6 text-sm font-bold text-white shadow-[0_10px_26px_rgba(37,99,235,0.28)] hover:bg-blue-700"
                  >
                    <Link href="/customer/landing">
                      <UserCheck className="mr-2 h-5 w-5" />
                      Access Customer Portal
                    </Link>
                  </Button>
                  <Button
                    asChild
                    size="lg"
                    variant="outline"
                    className="rounded-xl border-slate-200 bg-white/90 px-6 py-6 text-sm font-semibold text-slate-800 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700"
                  >
                    <Link href="/customer/login">
                      Customer Sign In
                      <ChevronRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>

              {/* Live Service Timeline Visual */}
              <div className="lg:col-span-5">
                <div className="rounded-3xl border border-slate-200/80 bg-white/95 p-6 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.1)] backdrop-blur-xl">
                  <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
                    <div>
                      <p className="font-mono text-[11px] font-semibold text-blue-600">SR-2026-1042</p>
                      <p className="text-sm font-bold text-slate-900">CNC Axis Calibration</p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Live
                    </span>
                  </div>
                  <div className="space-y-4">
                    {trackingSteps.map((step, i) => (
                      <div key={step.label} className="flex items-start gap-3">
                        <div className="flex flex-col items-center">
                          <div
                            className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                              step.done
                                ? "border-emerald-500 bg-emerald-500 text-white"
                                : step.active
                                ? "border-blue-600 bg-blue-50 text-blue-600 ring-4 ring-blue-100"
                                : "border-slate-200 bg-slate-50 text-slate-300"
                            }`}
                          >
                            {step.done ? <Check className="h-3.5 w-3.5" /> : <span className="h-2 w-2 rounded-full bg-current" />}
                          </div>
                          {i < trackingSteps.length - 1 && (
                            <div className={`mt-1 h-5 w-0.5 ${step.done ? "bg-emerald-300" : "bg-slate-200"}`} />
                          )}
                        </div>
                        <div className="flex flex-1 items-center justify-between pt-0.5">
                          <span className={`text-xs font-bold ${step.done || step.active ? "text-slate-900" : "text-slate-400"}`}>
                            {step.label}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500">{step.time}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* ── 5. Asymmetric Bento Features Grid ───────────────────────────── */}
        <section id="features" className="scroll-mt-20 mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700">
              <Layers className="h-3.5 w-3.5" />
              Complete Platform Suite
            </div>
            <h2 className="mb-4 text-3xl font-black tracking-tight text-slate-900 sm:text-5xl">
              Built for Industrial Service &amp; Scale
            </h2>
            <p className="text-sm text-slate-600 sm:text-lg">
              Everything you need to command field crews, diagnose machines, process payroll, and delight customers.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-6">
            {/* Large Featured Card: Smart AI Copilot */}
            <BentoCard className="lg:col-span-4" delay={0}>
              <div className="flex h-full flex-col justify-between gap-6 sm:flex-row sm:items-center">
                <div className="max-w-md">
                  <div className="mb-4 inline-flex rounded-2xl bg-gradient-to-tr from-blue-600 to-violet-600 p-3 text-white shadow-md shadow-blue-500/20">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <h3 className="mb-2 text-xl font-extrabold text-slate-900">SmartERP Multi-Agent AI</h3>
                  <p className="text-sm leading-relaxed text-slate-600">
                    Ask natural questions about jobs, attendance, payroll, or CNC alarm codes. Get live database-backed answers and step-by-step troubleshooting guidance.
                  </p>
                </div>
                <div className="w-full max-w-[260px] shrink-0 space-y-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5">
                  <div className="ml-auto w-fit rounded-2xl rounded-br-sm bg-blue-600 px-3 py-2 text-[11px] font-medium text-white shadow-xs">
                    Show unaccepted jobs today
                  </div>
                  <div className="rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-700 shadow-xs">
                    <span className="font-bold text-blue-700">3 jobs pending</span> acceptance across Field Team A. Want to notify supervisors?
                  </div>
                </div>
              </div>
            </BentoCard>

            {/* Crew Management */}
            <BentoCard className="lg:col-span-2" delay={0.06}>
              <div className="mb-4 inline-flex rounded-2xl bg-blue-50 p-3 text-blue-600">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="mb-2 text-base font-extrabold text-slate-900">Crew Management</h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Real-time workforce scheduling, skill matching, role permissions, and instant dispatching.
              </p>
            </BentoCard>

            {/* GPS Time Tracking */}
            <BentoCard className="lg:col-span-2" delay={0.1}>
              <div className="mb-4 inline-flex rounded-2xl bg-emerald-50 p-3 text-emerald-600">
                <Clock className="h-6 w-6" />
              </div>
              <h3 className="mb-2 text-base font-extrabold text-slate-900">GPS Time Tracking</h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Geofenced clock-in/out, automated overtime calculation, and verified shift audit trails.
              </p>
            </BentoCard>

            {/* Automated Payroll */}
            <BentoCard className="lg:col-span-2" delay={0.14}>
              <div className="mb-4 inline-flex rounded-2xl bg-indigo-50 p-3 text-indigo-600">
                <DollarSign className="h-6 w-6" />
              </div>
              <h3 className="mb-2 text-base font-extrabold text-slate-900">Automated Payroll</h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Transaction-safe salary computation, deductions, payslip PDFs, and duplicate-proof payouts.
              </p>
            </BentoCard>

            {/* Live Field Telemetry */}
            <BentoCard className="lg:col-span-2" delay={0.18}>
              <div className="mb-4 inline-flex rounded-2xl bg-sky-50 p-3 text-sky-600">
                <MapPin className="h-6 w-6" />
              </div>
              <h3 className="mb-2 text-base font-extrabold text-slate-900">Live Field Telemetry</h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Real-time route visibility for mobile technicians with smart site geofence notifications.
              </p>
            </BentoCard>

            {/* Enterprise Security */}
            <BentoCard className="lg:col-span-3" delay={0.22}>
              <div className="flex items-start gap-4">
                <div className="inline-flex shrink-0 rounded-2xl bg-violet-50 p-3 text-violet-600">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="mb-1.5 text-base font-extrabold text-slate-900">Enterprise Security &amp; RLS</h3>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Strict PostgreSQL Row-Level Security, encrypted TLS connections, rotated HttpOnly sessions, and immutable audit logs.
                  </p>
                </div>
              </div>
            </BentoCard>

            {/* Invoices & Automation */}
            <BentoCard className="lg:col-span-3" delay={0.26}>
              <div className="flex items-start gap-4">
                <div className="inline-flex shrink-0 rounded-2xl bg-amber-50 p-3 text-amber-600">
                  <FileText className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="mb-1.5 text-base font-extrabold text-slate-900">GST Invoices &amp; Automation</h3>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Generate branded GST invoices with company profiles, automated email delivery, and secure download links in one click.
                  </p>
                </div>
              </div>
            </BentoCard>
          </div>
        </section>

        {/* ── 6. Benefits + Light Mobile PWA Showcase ─────────────────────── */}
        <section id="benefits" className="scroll-mt-20 mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, ease: EASE_OUT }}
              className="lg:col-span-7"
            >
              <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-700">
                <Zap className="h-3.5 w-3.5" />
                Operational Advantage
              </span>
              <h2 className="mb-6 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
                Why Industry Leaders Choose SmartERP
              </h2>
              <div className="space-y-3.5">
                {benefits.map((benefit, index) => (
                  <motion.div
                    key={benefit}
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.05, duration: 0.4 }}
                    className="flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-white/80 p-3.5 shadow-xs backdrop-blur-sm"
                  >
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
                    <span className="text-sm font-medium text-slate-800">{benefit}</span>
                  </motion.div>
                ))}
              </div>
            </motion.div>

            {/* Light 3D-tilted Mobile PWA Showcase */}
            <motion.div
              initial={{ opacity: 0, y: 26 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.65, ease: EASE_OUT }}
              className="lg:col-span-5"
            >
              <div className="relative rounded-[2rem] border border-slate-200/90 bg-gradient-to-br from-white via-blue-50/40 to-indigo-50/40 p-7 shadow-[0_28px_70px_-24px_rgba(37,99,235,0.2)]">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-600/20">
                    <Smartphone className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">Mobile-First Field PWA</h3>
                    <p className="text-xs font-medium text-slate-500">Zero app-store friction</p>
                  </div>
                </div>

                {/* Inner Light Phone Card */}
                <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm">
                  <div className="mb-3 flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-900">Assigned Job</span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">Clocked In</span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">VMC-850 Preventive Service</p>
                  <p className="mt-1 text-xs text-slate-500">Precision Tools Pvt Ltd · Site B</p>
                  <div className="mt-4 flex gap-2">
                    <div className="flex-1 rounded-xl bg-blue-600 py-2 text-center text-xs font-bold text-white">
                      Upload Proof
                    </div>
                    <div className="flex-1 rounded-xl border border-slate-200 bg-slate-50 py-2 text-center text-xs font-semibold text-slate-700">
                      Parts Request
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> Offline Sync
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1">
                    <MessageSquare className="h-3.5 w-3.5 text-blue-500" /> Instant Alerts
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1">
                    <Zap className="h-3.5 w-3.5 text-indigo-500" /> Web &amp; APK
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ── 6b. Live Pricing Section (Light) ────────────────────────────── */}
        <div className="border-y border-slate-200/70 bg-gradient-to-b from-white via-slate-50/80 to-white">
          <PricingSection id="pricing" headingAs="h2" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8" />
        </div>

        {/* ── 7. Light Luminous Primary CTA Section ───────────────────────── */}
        <section id="cta" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
            className="relative overflow-hidden rounded-[2.25rem] border border-blue-200/90 bg-gradient-to-br from-[#EFF6FF] via-[#F5F3FF] to-[#ECFEFF] p-10 text-center shadow-[0_30px_80px_-28px_rgba(37,99,235,0.22)] sm:p-16"
          >
            {/* Animated subtle rings */}
            <motion.div
              animate={{ scale: [1, 1.08, 1], opacity: [0.35, 0.55, 0.35] }}
              transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
              className="pointer-events-none absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full border border-blue-300/60"
            />
            <div className="relative z-10 mx-auto max-w-2xl">
              <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/90 px-4 py-1 text-xs font-semibold text-blue-700 shadow-xs">
                <Sparkles className="h-3.5 w-3.5" />
                Start in Minutes
              </span>
              <h2 className="mb-4 text-3xl font-black tracking-tight text-slate-900 sm:text-5xl">
                Ready to Modernize Your Operations?
              </h2>
              <p className="mb-9 text-sm leading-relaxed text-slate-600 sm:text-base">
                Join CNC service providers, industrial maintenance teams, and growing service businesses running smarter operations with SmartERP.
              </p>
              <div className="flex flex-col justify-center gap-3.5 sm:flex-row">
                <Button
                  asChild
                  size="lg"
                  className="smarterp-cta-shimmer relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-8 py-6 text-sm font-bold text-white shadow-[0_14px_30px_-8px_rgba(37,99,235,0.4)] hover:from-blue-700 hover:to-indigo-700"
                >
                  <Link href="/auth/login?mode=signup" prefetch={true}>
                    Start Your Trial
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="rounded-2xl border-slate-200 bg-white/95 px-8 py-6 text-sm font-semibold text-slate-800 shadow-xs hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-700"
                >
                  <Link href="/customer/landing" prefetch={true}>
                    <UserCheck className="mr-2 h-5 w-5 text-blue-600" />
                    Access Customer Portal
                  </Link>
                </Button>
              </div>
            </div>
          </motion.div>
        </section>

        {/* ── 8. Contact Info Bar ─────────────────────────────────────────── */}
        <section className="border-t border-slate-200/80 bg-slate-50/70 py-10">
          <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
            <h3 className="mb-4 text-xs font-bold uppercase tracking-widest text-slate-500">
              Enterprise Inquiries &amp; Support
            </h3>
            <div className="flex flex-col items-center justify-center gap-6 text-xs font-semibold text-slate-700 sm:flex-row sm:text-sm">
              <a href="mailto:prozyncinnovations@gmail.com" className="flex items-center gap-2 transition-colors hover:text-blue-600">
                <Mail className="h-4 w-4 text-blue-600" />
                <span>prozyncinnovations@gmail.com</span>
              </a>
              <a href="tel:+919535134351" className="flex items-center gap-2 transition-colors hover:text-blue-600">
                <Phone className="h-4 w-4 text-blue-600" />
                <span>+91 9535134351</span>
              </a>
              <div className="flex items-center gap-2 text-slate-600">
                <MapPin className="h-4 w-4 text-blue-600" />
                <span>Bangalore, India</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── 9. Footer ───────────────────────────────────────────────────── */}
        <footer className="border-t border-slate-200/80 bg-white py-12">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 grid grid-cols-1 gap-8 text-center md:grid-cols-4 md:text-left">
              <div className="space-y-3 md:col-span-1">
                <Link href="/" className="flex items-center justify-center gap-2.5 md:justify-start">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 shadow-sm">
                    <Building2 className="h-5 w-5 text-white" />
                  </div>
                  <span className="text-xl font-black tracking-tight text-slate-900">SmartERP.</span>
                </Link>
                <p className="text-xs leading-relaxed text-slate-500">
                  Enterprise field workforce management and real-time customer service tracking for industrial service teams.
                </p>
              </div>

              <div>
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-900">Portals</h4>
                <ul className="space-y-2 text-xs text-slate-600">
                  <li>
                    <Link href="/customer/landing" className="flex items-center justify-center gap-1.5 transition-colors hover:text-blue-600 md:justify-start">
                      <UserCheck className="h-3.5 w-3.5 text-blue-600" /> Customer Portal
                    </Link>
                  </li>
                  <li><Link href="/customer/login" className="transition-colors hover:text-blue-600">Customer Sign In</Link></li>
                  <li><Link href="/auth/login" className="transition-colors hover:text-blue-600">Staff &amp; Crew Sign In</Link></li>
                </ul>
              </div>

              <div>
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-900">Product</h4>
                <ul className="space-y-2 text-xs text-slate-600">
                  <li><a href="#demo" className="transition-colors hover:text-blue-600">Interactive Demo</a></li>
                  <li><a href="#features" className="transition-colors hover:text-blue-600">Features</a></li>
                  <li><a href="#pricing" className="transition-colors hover:text-blue-600">Pricing Plans</a></li>
                  <li><a href="#benefits" className="transition-colors hover:text-blue-600">Why SmartERP</a></li>
                </ul>
              </div>

              <div>
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-900">Company &amp; Legal</h4>
                <ul className="space-y-2 text-xs text-slate-600">
                  <li><Link href="/about" className="transition-colors hover:text-blue-600">About Us</Link></li>
                  <li><Link href="/contact" className="transition-colors hover:text-blue-600">Contact Support</Link></li>
                  <li><Link href="/terms" className="transition-colors hover:text-blue-600">Terms of Service</Link></li>
                  <li><Link href="/privacy" className="transition-colors hover:text-blue-600">Privacy Policy</Link></li>
                </ul>
              </div>
            </div>

            <div className="border-t border-slate-200/80 pt-6 text-center text-xs text-slate-500">
              <p>© {new Date().getFullYear()} SmartERP. All rights reserved. Prozync Innovations.</p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
