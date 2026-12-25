"use client"

import type React from "react"
import { useState, useEffect, createContext, useContext, useCallback, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ShieldCheck, ChevronLeft, ChevronRight, X, Loader2 } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { getCurrentUser } from "@/lib/auth"
import { logger } from "@/lib/logger"
import { apiClient } from "@/lib/apiClient"
import { AdminSidebar } from "./admin/AdminSidebar"
import { AdminTopNav } from "./admin/AdminTopNav"
import { isSuperAdminPortalContext } from "@/lib/superadmin-routing.mjs"

interface AdminLayoutProps {
  children: React.ReactNode
}

interface AdminNavigationContextValue {
  isInsideAdminLayout: boolean
  isNavigating: boolean
  pendingHref: string | null
  startNavigation: (href: string) => void
}

const AdminNavigationContext = createContext<AdminNavigationContextValue>({
  isInsideAdminLayout: false,
  isNavigating: false,
  pendingHref: null,
  startNavigation: () => {},
})

export function useAdminNavigation() {
  return useContext(AdminNavigationContext)
}

let verifiedAdminUserId: string | null = null

function getStoredVerifiedAdminId(): string | null {
  if (verifiedAdminUserId) return verifiedAdminUserId
  if (typeof window !== "undefined") {
    try {
      return sessionStorage.getItem("smarterp_admin_verified_uid")
    } catch {}
  }
  return null
}

function setStoredVerifiedAdminId(id: string | null) {
  verifiedAdminUserId = id
  if (typeof window !== "undefined") {
    try {
      if (id) sessionStorage.setItem("smarterp_admin_verified_uid", id)
      else sessionStorage.removeItem("smarterp_admin_verified_uid")
    } catch {}
  }
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const parentCtx = useContext(AdminNavigationContext)
  if (parentCtx.isInsideAdminLayout) {
    return <>{children}</>
  }

  return <AdminLayoutShell>{children}</AdminLayoutShell>
}

function AdminLayoutShell({ children }: AdminLayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [isNavigating, setIsNavigating] = useState(false)
  const [pendingHref, setPendingHref] = useState<string | null>(null)
  const navTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pathname = usePathname()
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const userId = user?.id
  const [platformAccess, setPlatformAccess] = useState<'checking' | 'allowed' | 'denied' | 'unavailable'>(() =>
    userId && getStoredVerifiedAdminId() === String(userId) ? 'allowed' : 'checking'
  )
  const [accessRetry, setAccessRetry] = useState(0)
  const [isSuperAdminContext, setIsSuperAdminContext] = useState(() =>
    typeof window !== "undefined" ? isSuperAdminPortalContext(window.location.hostname, pathname) : true
  )

  const startNavigation = useCallback((href: string) => {
    const normalizedCurrent = (pathname || "").replace(/\/$/, "") || "/"
    const normalizedTarget = (href || "").replace(/\/$/, "") || "/"
    if (normalizedCurrent === normalizedTarget) return
    setPendingHref(normalizedTarget)
    setIsNavigating(true)
    if (navTimeoutRef.current) clearTimeout(navTimeoutRef.current)
    navTimeoutRef.current = setTimeout(() => {
      setIsNavigating(false)
      setPendingHref(null)
    }, 10000)
  }, [pathname])

  useEffect(() => {
    setMounted(true)
    return () => {
      if (navTimeoutRef.current) clearTimeout(navTimeoutRef.current)
    }
  }, [])

  useEffect(() => {
    setIsSuperAdminContext(isSuperAdminPortalContext(window.location.hostname, pathname))
  }, [pathname])

  // Close mobile drawer and clear tab-switching loading state on route change
  useEffect(() => {
    setIsMobileMenuOpen(false)
    setIsNavigating(false)
    setPendingHref(null)
    if (navTimeoutRef.current) {
      clearTimeout(navTimeoutRef.current)
      navTimeoutRef.current = null
    }
  }, [pathname])

  // The API is authoritative and strictly validates the super_admin role server-side.
  useEffect(() => {
    if (!mounted) return
    if (!isSuperAdminContext) {
      setStoredVerifiedAdminId(null)
      setPlatformAccess('denied')
      return
    }

    const verifiedId = getStoredVerifiedAdminId()
    const cachedUserId = userId || getCurrentUser()?.id
    if (verifiedId && cachedUserId && verifiedId === String(cachedUserId) && accessRetry === 0) {
      if (isLoading || (userId && verifiedId === String(userId))) {
        setPlatformAccess('allowed')
        return
      }
    }

    if (isLoading) return
    if (!userId) {
      setStoredVerifiedAdminId(null)
      setPlatformAccess('denied')
      router.replace("/superadmin/login")
      return
    }
    if (verifiedId === String(userId) && accessRetry === 0) {
      setPlatformAccess('allowed')
      return
    }

    let active = true
    setPlatformAccess('checking')
    apiClient<{ authorized: boolean }>("/api/admin/access")
      .then((result) => {
        if (!active) return
        if (result?.authorized) {
          setStoredVerifiedAdminId(String(userId))
          setPlatformAccess('allowed')
        } else {
          setStoredVerifiedAdminId(null)
          setPlatformAccess('denied')
        }
      })
      .catch((error: any) => {
        if (!active) return
        setStoredVerifiedAdminId(null)
        if (error?.status === 401 || error?.status === 403) {
          logger.warn("🚫 Access denied: platform admin authorization failed")
          setPlatformAccess('denied')
          router.replace("/superadmin/login")
        } else {
          setPlatformAccess('unavailable')
        }
      })
    return () => { active = false }
  }, [mounted, userId, isLoading, accessRetry, router, isSuperAdminContext])

  if (mounted && !isSuperAdminContext) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6 text-center text-slate-700">
        <p>The Super Admin console is available only at superadmin.prozync.in.</p>
      </div>
    )
  }

  if (!mounted) {
    return <div className="h-screen w-full bg-slate-50" aria-hidden="true" />
  }

  if (platformAccess === 'checking' || (isLoading && !getStoredVerifiedAdminId())) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-50 text-slate-900 font-sans">
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center mb-4 shadow-sm animate-pulse">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <p className="text-slate-700 font-semibold tracking-tight text-sm">Verifying platform administrator access...</p>
        <p className="text-slate-400 text-xs mt-1">SmartERP Enterprise Security Guard</p>
      </div>
    )
  }

  if (platformAccess === 'denied') return null

  if (platformAccess === 'unavailable') {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center gap-4 bg-slate-50 text-slate-900 font-sans">
        <p className="text-sm font-semibold">Platform access could not be verified because the API is unavailable.</p>
        <button className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold" onClick={() => setAccessRetry((value) => value + 1)}>
          Retry verification
        </button>
      </div>
    )
  }

  return (
    <AdminNavigationContext.Provider value={{ isInsideAdminLayout: true, isNavigating, pendingHref, startNavigation }}>
      <div data-portal="superadmin" className="erp-workspace flex h-dvh bg-slate-50/60 text-slate-900 overflow-hidden overflow-x-hidden font-sans">
        {/* Desktop Sidebar */}
        <div className="hidden lg:flex relative shrink-0">
          <AdminSidebar
            isOpen={isSidebarOpen}
            setIsOpen={setIsSidebarOpen}
          />
          {/* Toggle Collapse Button */}
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            title={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            className="absolute -right-3 top-20 w-6 h-6 rounded-full bg-white text-slate-500 hover:text-slate-900 flex items-center justify-center shadow-sm border border-slate-200 hover:bg-slate-50 hover:scale-105 transition-all z-40 focus:outline-none"
          >
            {isSidebarOpen ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Mobile Sidebar Overlay / Drawer */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsMobileMenuOpen(false)}
                className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
              />
              {/* Off-canvas Sheet */}
              <motion.div
                initial={{ x: -280 }}
                animate={{ x: 0 }}
                exit={{ x: -280 }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                className="relative z-50 h-full shadow-2xl flex"
              >
                <AdminSidebar
                  isOpen={true}
                  setIsOpen={() => {}}
                  isMobile={true}
                  closeMobile={() => setIsMobileMenuOpen(false)}
                />
                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="absolute top-4 -right-10 w-8 h-8 rounded-full bg-white text-slate-700 flex items-center justify-center shadow-md focus:outline-none"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-50/60 relative">
          {/* Top Navigation */}
          <AdminTopNav
            onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
            onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
            isSidebarOpen={isSidebarOpen}
          />

          {/* Top Tab-Switching Progress Bar */}
          {isNavigating && (
            <div className="h-0.5 w-full bg-indigo-100 overflow-hidden relative z-30 shrink-0" role="progressbar" aria-label="Loading tab">
              <div className="h-full w-1/2 bg-indigo-600 animate-[pulse_0.9s_ease-in-out_infinite] rounded-r-full" />
            </div>
          )}

          {/* Page Content Body */}
          <main className="erp-content flex-1 overflow-y-auto overflow-x-hidden px-3 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent relative">
            <div className="max-w-7xl mx-auto min-w-0">
              {children}
            </div>
          </main>
        </div>
      </div>
    </AdminNavigationContext.Provider>
  )
}
