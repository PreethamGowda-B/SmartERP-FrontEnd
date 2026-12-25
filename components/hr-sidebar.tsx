"use client"

import { useState, useEffect, useRef } from "react"
import { NavLink } from "@/components/nav-link"
import { useSubscription } from "@/contexts/subscription-context"
import { usePathname } from "next/navigation"
import { cn, isRouteActive } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/contexts/auth-context"
import {
  Building2,
  LayoutDashboard,
  Users,
  Clock,
  DollarSign,
  LogOut,
  Menu,
  X,
  MessageSquare,
  Headset,
  Megaphone,
  Files,
  Briefcase,
  UserCheck,
  Inbox,
  Search,
  Settings,
  ChevronLeft,
  ChevronRight,
  Receipt,
} from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"
import { NotificationCenterDrawer } from "@/components/notification-center-drawer"
import { useSidebarCollapse } from "@/hooks/use-sidebar-collapse"
import { UserAvatar } from "@/components/ui/user-avatar"

interface HRNavItem {
  name: string
  href: string
  icon: any
  aliases?: string[]
  requiresFeature?: "messages" | "payroll"
}

interface HRNavCategory {
  title: string
  items: HRNavItem[]
}

const dashboardItem: HRNavItem = {
  name: "Dashboard",
  href: "/hr",
  icon: LayoutDashboard,
}

const navCategories: HRNavCategory[] = [
  {
    title: "Operations",
    items: [
      { name: "Tasks", href: "/hr/tasks", icon: Briefcase },
      { name: "Customer Jobs", href: "/hr/customer-jobs", icon: UserCheck },
    ],
  },
  {
    title: "People & HR",
    items: [
      { name: "Employees", href: "/hr/employees", icon: Users },
      { name: "Attendance", href: "/hr/attendance", icon: Clock },
      { name: "Payroll", href: "/hr/payroll", icon: DollarSign, requiresFeature: "payroll" },
      { name: "HR Hub", href: "/hr/hr-hub", icon: Megaphone },
      { name: "Requests", href: "/hr/requests", icon: Inbox, aliases: ["/hr/leave"] },
    ],
  },
  {
    title: "Finance & Billing",
    items: [
      { name: "Invoices & Billing", href: "/hr/invoices", icon: Receipt },
    ],
  },
  {
    title: "Documents",
    items: [
      { name: "Documents", href: "/hr/documents", icon: Files },
    ],
  },
  {
    title: "Communication",
    items: [
      { name: "Messages & Alerts", href: "/hr/messages", icon: MessageSquare, aliases: ["/hr/notifications"], requiresFeature: "messages" },
    ],
  },
  {
    title: "Settings",
    items: [
      { name: "Support", href: "/hr/support", icon: Headset },
      { name: "Settings", href: "/hr/settings", icon: Settings },
    ],
  },
]

const allHrNavHrefs: string[] = [
  dashboardItem.href,
  ...navCategories.flatMap((cat) => cat.items.flatMap((item) => [item.href, ...(item.aliases || [])])),
]

function isHRNavActive(item: HRNavItem, pathname: string | null): boolean {
  if (isRouteActive(pathname, item.href, allHrNavHrefs)) return true
  if (item.aliases && pathname) {
    const current = pathname.replace(/\/$/, "") || "/"
    return item.aliases.some((alias) => {
      const target = alias.replace(/\/$/, "") || "/"
      return current === target || current.startsWith(target + "/")
    })
  }
  return false
}

export function HRSidebar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const { isCollapsed, toggleCollapsed } = useSidebarCollapse()
  const { plan } = useSubscription()
  const features = (plan?.features || {}) as Record<string, boolean>
  const pathname = usePathname()
  const { user, signOut } = useAuth()
  const navRef = useRef<HTMLDivElement>(null)

  const handleSignOut = async () => {
    await signOut()
    window.location.href = "/"
  }

  useEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const saved = sessionStorage.getItem("hr_sidebar_scroll")
    if (saved) nav.scrollTop = parseInt(saved, 10)
  }, [pathname])

  const handleNavScroll = () => {
    if (navRef.current) {
      sessionStorage.setItem("hr_sidebar_scroll", String(navRef.current.scrollTop))
    }
  }

  useEffect(() => {
    if (typeof document === "undefined" || !isMobileMenuOpen) return
    const prevBodyOverflow = document.body.style.overflow
    const prevHtmlOverscroll = document.documentElement.style.overscrollBehaviorY
    document.body.style.overflow = "hidden"
    document.documentElement.style.overscrollBehaviorY = "contain"
    return () => {
      document.body.style.overflow = prevBodyOverflow
      document.documentElement.style.overscrollBehaviorY = prevHtmlOverscroll
    }
  }, [isMobileMenuOpen])

  return (
    <>
      {/* Mobile Header Bar */}
      <div className="erp-navbar lg:hidden fixed top-0 left-0 right-0 z-50 h-14 bg-card border-b px-4 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            className="h-9 w-9"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Toggle navigation menu" aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </Button>
          <span className="font-extrabold text-sm tracking-tight text-foreground">SmartERP HR</span>
        </div>
        <div className="flex items-center gap-2">
          <NotificationCenterDrawer />
          <ThemeToggle compact />
        </div>
      </div>

      {/* Sidebar */}
      <aside
        aria-label="HR navigation sidebar" data-collapsed={isCollapsed}
        className={cn(
          "erp-sidebar fixed inset-y-0 left-0 z-40 pt-14 lg:pt-0 bg-card border-r border-border flex flex-col transform transition-transform duration-300 ease-in-out shadow-xs h-dvh overflow-visible overscroll-y-contain lg:translate-x-0",
          isCollapsed ? "w-64 lg:w-20" : "w-64",
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* SuperAdmin-style Circular Edge Collapse Toggle */}
        <button
          type="button"
          onClick={toggleCollapsed}
          title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          aria-label={isCollapsed ? "Expand navigation sidebar" : "Collapse navigation sidebar"}
          className="hidden lg:flex absolute -right-3 top-6 z-50 h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition-all hover:bg-accent hover:text-foreground"
        >
          {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
        </button>

        {/* Header */}
        <div className={cn("p-4 border-b border-sidebar-border/80 flex items-center shrink-0 bg-sidebar/50 backdrop-blur-md", isCollapsed ? "lg:justify-center lg:px-2" : "justify-between")}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="erp-brand-mark p-2 bg-primary/10 rounded-xl border border-primary/20 shadow-xs shrink-0">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            <div className={cn("flex flex-col min-w-0", isCollapsed && "lg:hidden")}>
              <h1 className="text-sm font-black tracking-tight text-foreground truncate">SmartERP</h1>
              <span className="erp-role-label text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 w-fit">
                HR Portal
              </span>
            </div>
          </div>
          <div className={cn("flex items-center gap-1 shrink-0", isCollapsed && "lg:hidden")}>
            <NotificationCenterDrawer />
            <ThemeToggle compact />
          </div>
        </div>

        {/* Scrollable nav area */}
        <div
          ref={navRef}
          onScroll={handleNavScroll}
          className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-3 space-y-4"
        >
          {/* Quick Search / Command Palette Trigger */}
          <button
            type="button"
            onClick={() => {
              setIsMobileMenuOpen(false)
              document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true }))
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-muted-foreground bg-sidebar-accent/50 hover:bg-sidebar-accent hover:text-foreground border border-sidebar-border/60 transition-all duration-150 cursor-pointer shadow-2xs group"
            title="Search any page, employee, or action (⌘K / Ctrl+K)"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
              <span className={cn("truncate", isCollapsed && "lg:hidden")}>Quick Search...</span>
            </span>
            <kbd className={cn("hidden sm:inline-flex items-center gap-0.5 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-background/80 border border-border/80 text-muted-foreground shadow-2xs shrink-0", isCollapsed && "lg:hidden")}>
              <span className="text-[9px]">⌘</span>K
            </kbd>
          </button>

          {/* Dashboard */}
          <div className="space-y-1">
            <NavLink
              active={isHRNavActive(dashboardItem, pathname)}
              key={dashboardItem.name}
              href={dashboardItem.href}
              id={dashboardItem.name}
              onClick={() => setIsMobileMenuOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200 relative group",
                isHRNavActive(dashboardItem, pathname)
                  ? "bg-primary/15 text-primary font-bold border-l-2 border-primary shadow-xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/75 hover:translate-x-0.5"
              )}
            >
              <dashboardItem.icon className={cn("h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110", isHRNavActive(dashboardItem, pathname) && "text-primary")} />
              <span className={cn("truncate", isCollapsed && "lg:hidden")}>{dashboardItem.name}</span>
            </NavLink>
          </div>

          {/* Categorized Nav */}
          {navCategories.map((category) => {
            const visibleItems = category.items.filter((item) => {
              if (item.requiresFeature === "messages" && !features.messages) return false
              if (item.requiresFeature === "payroll" && !features.payroll) return false
              return true
            })
            if (visibleItems.length === 0) return null
            return (
              <div key={category.title} className="space-y-1.5">
                <p className={cn("px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70", isCollapsed && "lg:hidden")}>
                  {category.title}
                </p>
                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const isActive = isHRNavActive(item, pathname)
                    return (
                      <NavLink
                        active={isActive}
                        key={item.name}
                        href={item.href}
                        id={item.name}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={cn(
                          "flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200 relative group",
                          isActive
                            ? "bg-primary/15 text-primary font-bold border-l-2 border-primary shadow-xs"
                            : "text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/75 hover:translate-x-0.5"
                        )}
                      >
                        <item.icon className={cn("h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110", isActive && "text-primary")} />
                        <span className={cn("truncate", isCollapsed && "lg:hidden")}>{item.name}</span>
                      </NavLink>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-sidebar-border shrink-0 mt-auto bg-card">
          <div className="p-3 rounded-xl bg-sidebar-accent/40 border border-sidebar-border/60 backdrop-blur-xs">
            <div className="flex items-center gap-3 mb-2.5">
              <UserAvatar
                name={user?.name || "HR Manager"}
                email={user?.email}
                src={(user as { avatar_url?: string | null } | null)?.avatar_url || null}
                size="sm"
              />
              <div className={cn("flex-1 min-w-0", isCollapsed && "lg:hidden")}>
                <p className="text-xs font-bold text-foreground truncate">{user?.name || "HR Manager"}</p>
                <p className="text-[10px] text-muted-foreground truncate">{user?.email}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full h-8 text-xs font-semibold hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-colors"
              onClick={handleSignOut}
              title="Sign Out"
            >
              <LogOut className={cn("h-3.5 w-3.5", !isCollapsed && "mr-2")} />
              <span className={cn(isCollapsed && "lg:hidden")}>Sign Out</span>
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}
    </>
  )
}
