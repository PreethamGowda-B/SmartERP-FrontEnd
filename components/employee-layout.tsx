"use client"

import type React from "react"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { EmployeeSidebar } from "@/components/employee-sidebar"
import { useLoading } from "@/contexts/loading-context"
import PageTransition from './page-transition'
import { useLocationTracking } from "@/hooks/useLocationTracking"
import { useNotifications } from "@/contexts/notification-context"
import { useSidebarCollapse } from "@/hooks/use-sidebar-collapse"
import { MobileBottomNav } from "@/components/mobile-bottom-nav"
import { UserAvatar } from "@/components/ui/user-avatar"
import { safeLocalStorage } from "@/lib/storage"
import { cn } from "@/lib/utils"

interface EmployeeLayoutProps {
  children: React.ReactNode
}

const EMPLOYEE_ROLES = ["employee", "manager"]

export function EmployeeLayout({ children }: EmployeeLayoutProps) {
  const { user, isLoading } = useAuth()
  const { isConnected } = useNotifications()
  const router = useRouter()
  const { isCollapsed } = useSidebarCollapse()

  // ── Location tracking (runs on every employee page) ──────────────────────
  // Must be called at the top level to follow the Rules of Hooks
  useLocationTracking({})
  // ───────────────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!isLoading) {
      if (!user || !EMPLOYEE_ROLES.includes(user.role)) {
        router.push("/")
      } else if (user.role === "employee" && !user.company_id && !user.companyId) {
        if (typeof window !== "undefined" && window.location.pathname !== "/employee/onboarding") {
          router.push("/employee/onboarding")
        }
      } else if (typeof window !== "undefined" && !safeLocalStorage.getItem("company_info")) {
        import("@/lib/apiClient").then(({ apiClient }) => {
          apiClient("/api/settings/company-info").then((c) => {
            if (c && (c.name || c.legal_name)) {
              safeLocalStorage.setItem("company_info", JSON.stringify(c))
              safeLocalStorage.setItem("smarterp-company-profile", JSON.stringify(c))
              safeLocalStorage.setItem("company_name", c.legal_name || c.name)
            }
          }).catch(() => {})
        })
      }
    }
  }, [user, isLoading, router])

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <EmployeeSidebar />
        <div className={cn("flex flex-col min-h-screen transition-[padding] duration-300", isCollapsed ? "lg:pl-20" : "lg:pl-64")}>
          <header className="h-16 border-b border-border/50 flex items-center justify-between px-8 bg-background/50 backdrop-blur-md sticky top-0 z-40">
            <div className="h-5 w-36 bg-muted/60 animate-pulse rounded-md" />
            <div className="h-8 w-24 bg-muted/60 animate-pulse rounded-md" />
          </header>
          <main className="flex-1 p-8 space-y-6">
            <div className="h-8 w-48 bg-muted/80 animate-pulse rounded-lg" />
            <div className="h-64 w-full bg-muted/40 animate-pulse rounded-xl" />
          </main>
        </div>
      </div>
    )
  }

  if (!user || !EMPLOYEE_ROLES.includes(user.role)) {
    return null
  }

  return (
    <div data-portal="employee" className="erp-workspace min-h-screen bg-background overflow-x-clip">
      <EmployeeSidebar />
      <div className={cn("flex flex-col min-h-screen min-w-0 w-full transition-[padding] duration-300", isCollapsed ? "lg:pl-20" : "lg:pl-64")}>
        <header className="erp-navbar h-16 border-b border-border/50 flex items-center justify-between pl-16 pr-3 sm:px-8 bg-background/95 lg:backdrop-blur-md sticky top-0 z-40">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
             <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-secondary/50 border border-border/50 shadow-inner min-w-0">
              <div className={cn(
                "w-2 h-2 rounded-full animate-pulse shrink-0",
                isConnected ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" : "bg-red-500"
              )} />
              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider sm:tracking-widest text-muted-foreground truncate">
                {isConnected ? "Live Stream Active" : "Reconnecting..."}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-black tracking-tight">{user?.name}</p>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{user?.role} Portal</p>
            </div>
            <UserAvatar
              name={user?.name}
              email={user?.email}
              src={(user as { avatar_url?: string | null } | null)?.avatar_url || null}
              size="sm"
            />
          </div>
        </header>

        <MainContent>{children}</MainContent>
      </div>

      <PageTransition />
      <MobileBottomNav portal="employee" />
    </div>
  )
}

function MainContent({ children }: { children: React.ReactNode }) {
  const { isActivelyLoading } = useLoading()
  return (
    <main
      className={cn(
        "erp-content p-3 sm:p-4 lg:p-6 pb-24 sm:pb-28 transition-opacity duration-150 ease-out",
        isActivelyLoading ? "opacity-50" : "opacity-100"
      )}
    >
      {children}
    </main>
  )
}
