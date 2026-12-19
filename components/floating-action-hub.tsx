"use client"

import { useState, useEffect } from "react"
import dynamic from "next/dynamic"
import { useSubscription } from "@/contexts/subscription-context"

const SmartAIPanel = dynamic(
  () => import("./smart-ai-panel").then((mod) => mod.SmartAIPanel),
  { ssr: false }
)

const FeedbackFAB = dynamic(
  () => import("./feedback-fab").then((mod) => mod.FeedbackFAB),
  { ssr: false }
)

/**
 * FloatingActionHub
 *
 * Single unified entry point for the SmartERP Intelligence Hub.
 * Renders SmartAIPanel when AI access is enabled, and falls back to FeedbackFAB
 * so Starter-plan / non-AI users always have a direct bug/feedback reporting button.
 */
export function FloatingActionHub() {
  const [mounted, setMounted] = useState(false)
  const { plan } = useSubscription()

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) return null

  const hasAIAccess = Boolean(plan?.features?.ai_assistant)
  return (
    <>
      {hasAIAccess ? <SmartAIPanel /> : <FeedbackFAB className="fixed bottom-5 right-5 z-40" />}
    </>
  )
}
