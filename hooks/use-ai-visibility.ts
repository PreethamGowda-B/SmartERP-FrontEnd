"use client"

import { useState, useEffect, useCallback } from "react"

const STORAGE_KEY = "smarterp_ai_enabled"
const EVENT_NAME = "smarterp:ai-visibility-changed"

export function useAiVisibility() {
  const [isAiEnabled, setIsAiEnabledState] = useState(true)

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      setIsAiEnabledState(stored !== "false")
    } catch {}

    const handleSync = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail
      if (typeof detail === "boolean") {
        setIsAiEnabledState(detail)
      } else {
        try {
          setIsAiEnabledState(localStorage.getItem(STORAGE_KEY) !== "false")
        } catch {}
      }
    }

    window.addEventListener(EVENT_NAME, handleSync)
    return () => window.removeEventListener(EVENT_NAME, handleSync)
  }, [])

  const setAiEnabled = useCallback((next: boolean) => {
    setIsAiEnabledState(next)
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY, String(next))
      } catch {}
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }))
    }
  }, [])

  return { isAiEnabled, setAiEnabled }
}
