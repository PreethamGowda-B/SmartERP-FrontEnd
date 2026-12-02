"use client"

import { useState, useEffect, useCallback } from "react"

const STORAGE_KEY = "smarterp_sidebar_collapsed"
const EVENT_NAME = "smarterp:sidebar-toggle"

export function useSidebarCollapse() {
  const [isCollapsed, setIsCollapsed] = useState(false)

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      setIsCollapsed(localStorage.getItem(STORAGE_KEY) === "true")
    } catch {}

    const handleSync = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail
      if (typeof detail === "boolean") {
        setIsCollapsed(detail)
      } else {
        try {
          setIsCollapsed(localStorage.getItem(STORAGE_KEY) === "true")
        } catch {}
      }
    }

    window.addEventListener(EVENT_NAME, handleSync)
    return () => window.removeEventListener(EVENT_NAME, handleSync)
  }, [])

  const setCollapsed = useCallback((next: boolean) => {
    setIsCollapsed(next)
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY, String(next))
      } catch {}
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }))
    }
  }, [])

  const toggleCollapsed = useCallback(() => {
    setCollapsed(!isCollapsed)
  }, [isCollapsed, setCollapsed])

  return { isCollapsed, setCollapsed, toggleCollapsed }
}
