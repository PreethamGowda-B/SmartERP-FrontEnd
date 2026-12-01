"use client"

import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { AlertTriangle, CheckCircle2, WifiOff, X } from "lucide-react"

type NoticeState = "hidden" | "degraded" | "offline" | "service-unavailable" | "restored"
type VisibleNoticeState = Exclude<NoticeState, "hidden">
type SlowNetworkEvent = { isSlow: boolean; state?: NoticeState }

const subscribers: Array<(event: SlowNetworkEvent) => void> = []

/** Reports a slow ordinary API request without treating it as a sign-out event. */
export const triggerSlowNetworkNotice = (isSlow: boolean) => {
  subscribers.forEach((subscriber) => subscriber({ isSlow }))
}

/** Publishes an observed connection state without clearing the active session. */
export const triggerNetworkNotice = (state: NoticeState) => {
  subscribers.forEach((subscriber) => subscriber({ isSlow: state === "degraded", state }))
}

const noticeContent: Record<VisibleNoticeState, {
  eyebrow: string
  title: string
  messages: string[]
  Icon: typeof AlertTriangle
  classes: string
  iconClasses: string
}> = {
  degraded: {
    eyebrow: "Connection check",
    title: "Your connection needs attention",
    messages: [
      "Your signal is fluctuating. Some updates may take a little longer to appear.",
      "We’re still connected, but response times are slower than usual. Please keep this page open.",
      "Network quality is changing. Your current work remains safely on screen while we reconnect.",
    ],
    Icon: AlertTriangle,
    classes: "border-amber-500/25 bg-white/95 text-slate-900 dark:bg-zinc-900/95 dark:text-zinc-100",
    iconClasses: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
  offline: {
    eyebrow: "Connection status: offline",
    title: "You’re currently offline",
    messages: [
      "Check your internet connection. We’ll refresh your workspace as soon as you’re back online.",
      "Your connection is out of service. Review your Wi-Fi or mobile data, then try again.",
      "SmartERP can’t reach the network right now. Your visible work stays available until you reconnect.",
    ],
    Icon: WifiOff,
    classes: "border-rose-500/25 bg-white/95 text-slate-900 dark:bg-zinc-900/95 dark:text-zinc-100",
    iconClasses: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  },
  "service-unavailable": {
    eyebrow: "Service update",
    title: "SmartERP is temporarily unavailable",
    messages: [
      "Our service is taking a short pause. Please wait a moment, then try again.",
      "Your internet may be working normally. SmartERP is reconnecting to the service.",
      "We’re checking the service connection. Your session remains active while we restore access.",
    ],
    Icon: AlertTriangle,
    classes: "border-amber-500/25 bg-white/95 text-slate-900 dark:bg-zinc-900/95 dark:text-zinc-100",
    iconClasses: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
  restored: {
    eyebrow: "Connection restored",
    title: "You’re back online",
    messages: ["Your connection is active again. SmartERP is refreshing available data."],
    Icon: CheckCircle2,
    classes: "border-emerald-500/25 bg-white/95 text-slate-900 dark:bg-zinc-900/95 dark:text-zinc-100",
    iconClasses: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
}

export function SlowNetworkNotice() {
  const [state, setState] = useState<NoticeState>("hidden")
  const [messageIndex, setMessageIndex] = useState(0)

  useEffect(() => {
    let autoHideTimer: ReturnType<typeof setTimeout> | undefined
    const clearAutoHideTimer = () => {
      if (autoHideTimer) clearTimeout(autoHideTimer)
      autoHideTimer = undefined
    }
    const scheduleAutoHide = (ms: number) => {
      clearAutoHideTimer()
      autoHideTimer = setTimeout(() => setState("hidden"), ms)
    }
    const handleSlowRequest = (event: SlowNetworkEvent) => {
      if (event.state) {
        setState(event.state)
        if (event.state === "restored") {
          scheduleAutoHide(2500)
        } else if (event.state === "degraded" || event.state === "service-unavailable") {
          scheduleAutoHide(4000)
        } else {
          clearAutoHideTimer()
        }
        return
      }
      // Only surface a connectivity notice when the browser itself reports offline;
      // slow server responses on a healthy connection should not alarm the user.
      if (event.isSlow && typeof navigator !== "undefined" && !navigator.onLine) {
        clearAutoHideTimer()
        setState("offline")
      } else if (!event.isSlow) {
        setState((current) => current === "degraded" ? "hidden" : current)
      }
    }
    const handleOffline = () => {
      clearAutoHideTimer()
      setState("offline")
    }
    const handleOnline = () => {
      setState((current) => {
        if (current === "hidden") return "hidden"
        scheduleAutoHide(2500)
        return "restored"
      })
    }

    subscribers.push(handleSlowRequest)
    window.addEventListener("offline", handleOffline)
    window.addEventListener("online", handleOnline)
    if (!navigator.onLine) setState("offline")

    return () => {
      clearAutoHideTimer()
      const index = subscribers.indexOf(handleSlowRequest)
      if (index >= 0) subscribers.splice(index, 1)
      window.removeEventListener("offline", handleOffline)
      window.removeEventListener("online", handleOnline)
    }
  }, [])

  const content = state === "hidden" ? null : noticeContent[state]

  useEffect(() => {
    setMessageIndex(0)
    if (!content || content.messages.length < 2) return
    const messageTimer = window.setInterval(() => {
      setMessageIndex((current) => (current + 1) % content.messages.length)
    }, 5500)
    return () => window.clearInterval(messageTimer)
  }, [state, content])

  const message = content ? content.messages[messageIndex % content.messages.length] : ""

  return (
    <AnimatePresence>
      {content && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          role="status"
          aria-live="polite"
          className="fixed top-4 right-4 z-[9999] w-[calc(100%_-_2rem)] max-w-sm"
        >
          <div className={`relative overflow-hidden rounded-xl border px-3.5 py-3 shadow-lg backdrop-blur-md ${content.classes}`}>
            <div className="flex items-start gap-3">
              <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${content.iconClasses}`}>
                <content.Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1 pr-5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] opacity-60">{content.eyebrow}</p>
                <p className="text-xs font-semibold tracking-tight">{content.title}</p>
                <motion.p
                  key={`${state}-${messageIndex}`}
                  initial={{ opacity: 0, y: 2 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="mt-0.5 text-xs leading-snug opacity-75"
                >
                  {message}
                </motion.p>
              </div>
              <button
                type="button"
                onClick={() => setState("hidden")}
                aria-label="Dismiss notification"
                className="rounded-md p-1 opacity-50 transition hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
