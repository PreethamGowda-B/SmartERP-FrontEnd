"use client"

import type React from "react"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { HRSidebar } from "@/components/hr-sidebar"
import { useLoading } from "@/contexts/loading-context"
import PageTransition from './page-transition'
import { useSidebarCollapse } from "@/hooks/use-sidebar-collapse"
import { safeLocalStorage } from "@/lib/storage"
import { cn } from "@/lib/utils"

interface HRLayoutProps {
  children: React.ReactNode
  noPadding?: boolean
}

export function HRLayout({ children, noPadding = false }: HRLayoutProps) {
  const { user, isLoading } = useAuth()
  const router = useRouter()
  const { isCollapsed } = useSidebarCollapse()

  useEffect(() => {
    if (!isLoading && (!user || (user.role !== "hr" && user.role !== "owner"))) {
      router.push("/")
    } else if (user && (user.role === "hr" || user.role === "owner") && typeof window !== "undefined" && !safeLocalStorage.getItem("company_info")) {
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
  }, [user, isLoading, router])

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background overflow-x-hidden">
        <HRSidebar />
        <div className={cn("flex flex-col min-h-screen transition-[padding] duration-300", isCollapsed ? "lg:pl-20" : "lg:pl-64")}>
          <main className="flex-1 p-8 space-y-6">
            <div className="h-8 w-48 bg-muted/80 animate-pulse rounded-lg" />
            <div className="h-64 w-full bg-muted/40 animate-pulse rounded-xl" />
          </main>
        </div>
      </div>
    )
  }

  if (!user || (user.role !== "hr" && user.role !== "owner")) {
    return null
  }

  return (
    <div data-portal="hr" className="erp-workspace min-h-screen bg-background overflow-x-hidden">
      <HRSidebar />
      <div className={cn("pt-14 lg:pt-0 flex flex-col h-dvh overflow-hidden min-w-0 w-full transition-[padding] duration-300", isCollapsed ? "lg:pl-20" : "lg:pl-64")}>
        <MainContent noPadding={noPadding}>{children}</MainContent>
      </div>

      <PageTransition />
    </div>
  )
}

function MainContent({ children, noPadding = false }: { children: React.ReactNode; noPadding?: boolean }) {
  const { isActivelyLoading } = useLoading()
  return (
    <main
      className={cn(
        "erp-content",
        noPadding
          ? "flex-1 min-h-0 flex flex-col overflow-hidden transition-opacity duration-150 ease-out"
          : "flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 lg:p-6 pb-24 sm:pb-28 transition-opacity duration-150 ease-out",
        isActivelyLoading ? "opacity-50" : "opacity-100"
      )}>
      {children}
    </main>
  )
}
