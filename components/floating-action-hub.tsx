"use client"

import { useState, useEffect } from "react"
import dynamic from "next/dynamic"
import { usePathname } from "next/navigation"
import { useSubscription } from "@/contexts/subscription-context"

const SmartAIPanel = dynamic(
  () => import("./smart-ai-panel").then((mod) => mod.SmartAIPanel),
  { ssr: false }
)

const FeedbackFAB = dynamic(
  () => import("./feedback-fab").then((mod) => mod.FeedbackFAB),
  { ssr: false }
)

const CUSTOMER_HIDDEN_NAV_PREFIXES = [
  "/customer/landing",
  "/customer/login",
  "/customer/signup",
  "/customer/verify-otp",
  "/customer/onboarding",
  "/customer/onboarding-wizard",
]

/**
 * FloatingActionHub
 *
 * Single unified entry point for the SmartERP Intelligence Hub.
 * Renders SmartAIPanel when AI access is enabled, and falls back to FeedbackFAB
 * so Starter-plan / non-AI users always have a direct bug/feedback reporting button.
 */
export function FloatingActionHub() {
  const [mounted, setMounted] = useState(false)
  const pathname = usePathname()
  const { plan } = useSubscription()

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) return null

  const isMessages = Boolean(pathname?.includes("/messages"))
  const hasBottomNav =
    Boolean(pathname?.startsWith("/employee")) ||
    (Boolean(pathname?.startsWith("/customer")) &&
      pathname !== "/customer" &&
      !CUSTOMER_HIDDEN_NAV_PREFIXES.some((p) => pathname === p || pathname?.startsWith(`${p}/`)))

  const fabPositionClass =
    isMessages && hasBottomNav
      ? "fixed bottom-[calc(env(safe-area-inset-bottom)+9.5rem)] right-3 z-40 lg:bottom-28 lg:right-5"
      : isMessages
      ? "fixed bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] right-3 z-40 sm:bottom-28 sm:right-5"
      : hasBottomNav
      ? "fixed bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] right-3 z-40 lg:bottom-5 lg:right-5"
      : "fixed bottom-5 right-5 z-40"

  const hasAIAccess = Boolean(plan?.features?.ai_assistant)
  return (
    <>
      {hasAIAccess ? <SmartAIPanel /> : <FeedbackFAB className={fabPositionClass} />}
    </>
  )
}
