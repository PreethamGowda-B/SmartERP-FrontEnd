"use client"

import { useState, useEffect } from "react"
import { SmartAIPanel } from "./smart-ai-panel"
import { FeedbackFAB } from "./feedback-fab"
import { useSubscription } from "@/contexts/subscription-context"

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
      <SmartAIPanel />
      {!hasAIAccess && <FeedbackFAB className="fixed bottom-5 right-5 z-40" />}
    </>
  )
}
