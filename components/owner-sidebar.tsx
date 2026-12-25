"use client"

import { useState, useEffect, useRef } from "react"
import { NavLink } from "@/components/nav-link"
import { useSubscription } from "@/contexts/subscription-context"
import { usePathname, useRouter } from "next/navigation"
import { cn, isRouteActive } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/contexts/auth-context"
import {
  Building2,
  LayoutDashboard,
  Users,
  Briefcase,
  Clock,
  Package,
  DollarSign,
  BarChart3,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  Box,
  MessageSquare,
  MapPin,
  CreditCard,
  Headset,
  Megaphone,
  Files,
  ShieldCheck,
  Radio,
  Bot,
  Cpu,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Layers,
  Factory,
  Search,
} from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"
import { NotificationCenterDrawer } from "@/components/notification-center-drawer"
import { useSidebarCollapse } from "@/hooks/use-sidebar-collapse"
import { UserAvatar } from "@/components/ui/user-avatar"

export interface NavLeafItem {
  name: string
  href: string
  icon: any
  aliases?: string[]
  isGroup?: false
}

export interface NavGroupItem {
  name: string
  icon: any
  isGroup: true
  children: NavLeafItem[]
}

export type NavItem = NavLeafItem | NavGroupItem

export interface NavCategory {
  title: string
  items: NavItem[]
}

export const dashboardItem: NavLeafItem = {
  name: "Dashboard",
  href: "/owner",
  icon: LayoutDashboard,
}

const navCategories: NavCategory[] = [
  {
    title: "Operations",
    items: [
      {
        name: "Tasks",
        href: "/owner/jobs",
        icon: Briefcase,
        aliases: ["/owner/customer-jobs"],
      },
      { name: "Production & Dispatch", href: "/owner/production", icon: Factory },
      { name: "Tracking", href: "/owner/tracking", icon: MapPin },
      { name: "Customers", href: "/owner/customers", icon: Users },
      { name: "Quotations", href: "/owner/quotations", icon: Files },
      {
        name: "Service Operations",
        icon: Cpu,
        isGroup: true,
        children: [
          { name: "Machine Registry", href: "/owner/machines", icon: Cpu },
          { name: "Command Center", href: "/owner/cnc/command-center", icon: Radio },
          { name: "Vendors", href: "/owner/cnc/vendors", icon: Briefcase },
          { name: "Warranty Management", href: "/owner/cnc/warranty", icon: ShieldCheck },
          { name: "Route Optimization", href: "/owner/cnc/route-optimization", icon: MapPin },
          { name: "Automations", href: "/owner/cnc/automations", icon: Bot },
          { name: "Executive BI", href: "/owner/cnc/bi", icon: BarChart3 },
          { name: "Service Reports", href: "/owner/cnc/reports", icon: Layers },
        ],
      },
    ],
  },
  {
    title: "People & HR",
    items: [
      { name: "Employees", href: "/owner/employees", icon: Users },
      { name: "Attendance", href: "/owner/attendance", icon: Clock },
      {
        name: "Payroll",
        href: "/owner/payroll",
        icon: DollarSign,
        aliases: ["/owner/payroll/pre-run-validation"],
      },
      { name: "HR Hub", href: "/owner/hr-hub", icon: Megaphone },
    ],
  },
  {
    title: "Inventory & Materials",
    items: [
      {
        name: "Inventory",
        href: "/owner/inventory",
        icon: Box,
        aliases: ["/owner/materials", "/owner/inventory/forecasts"],
      },
    ],
  },
  {
    title: "Finance & Billing",
    items: [
      {
        name: "Invoices & Billing",
        href: "/owner/finance/invoices",
        icon: Files,
        aliases: ["/owner/finance", "/owner/finance/payments"],
      },
      {
        name: "GST & Tax",
        href: "/owner/finance/gst",
        icon: ShieldCheck,
        aliases: ["/owner/gst-reconciliation", "/owner/finance/gst-reconciliation", "/owner/finance/gst-reports"],
      },
    ],
  },
  {
    title: "Documents & Reports",
    items: [
      { name: "Documents", href: "/owner/documents", icon: Files },
      { name: "Reports", href: "/owner/reports", icon: BarChart3 },
    ],
  },
  {
    title: "Communication",
    items: [
      {
        name: "Messages & Alerts",
        href: "/owner/messages",
        icon: MessageSquare,
        aliases: ["/owner/notifications"],
      },
    ],
  },
  {
    title: "Settings",
    items: [
      {
        name: "Settings",
        href: "/owner/settings",
        icon: Settings,
        aliases: ["/owner/billing", "/owner/support"],
      },
    ],
  },
]

export function isNavLeafActive(
  item: NavLeafItem,
  pathname: string | null,
  allHrefs: string[] = []
): boolean {
  if (isRouteActive(pathname, item.href, allHrefs)) return true
  if (item.aliases && pathname) {
    const currentPath = pathname.replace(/\/$/, "") || "/"
    return item.aliases.some((alias) => {
      const targetAlias = alias.replace(/\/$/, "") || "/"
      return currentPath === targetAlias || currentPath.startsWith(targetAlias + "/")
    })
  }
  return false
}

const allNavHrefs: string[] = [
  dashboardItem.href,
  ...navCategories.flatMap((cat) =>
    cat.items.flatMap((i) => {
      if (i.isGroup) {
        return i.children.flatMap((c) => [c.href, ...(c.aliases || [])])
      }
      return [i.href, ...(i.aliases || [])]
    })
  ),
]

const STORAGE_KEY_GROUPS = "smarterp_owner_sidebar_groups"

export function OwnerSidebar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const { isCollapsed, toggleCollapsed } = useSidebarCollapse()
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    "Service Operations": true,
  })

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_GROUPS)
        if (saved) {
          setOpenGroups(JSON.parse(saved))
        }
      } catch (_) {}
    }
  }, [])

  const { plan } = useSubscription()
  const features = (plan?.features || {}) as Record<string, boolean>
  const pathname = usePathname()
  const router = useRouter()
  const { user, signOut } = useAuth()
  const navRef = useRef<HTMLDivElement>(null)

  const handleSignOut = async () => {
    await signOut()
    window.location.href = "/"
  }

  // Automatically expand group containing the currently active route
  useEffect(() => {
    for (const cat of navCategories) {
      for (const item of cat.items) {
        if ("isGroup" in item && item.isGroup) {
          const hasActiveChild = item.children.some((c) => isNavLeafActive(c, pathname, allNavHrefs))
          if (hasActiveChild && !openGroups[item.name]) {
            setOpenGroups((prev) => {
              const updated = { ...prev, [item.name]: true }
              try {
                localStorage.setItem(STORAGE_KEY_GROUPS, JSON.stringify(updated))
              } catch (_) {}
              return updated
            })
          }
        }
      }
    }
  }, [pathname, openGroups])

  const toggleGroup = (groupName: string) => {
    setOpenGroups((prev) => {
      const nextState = !prev[groupName]
      const updated = { ...prev, [groupName]: nextState }
      try {
        localStorage.setItem(STORAGE_KEY_GROUPS, JSON.stringify(updated))
      } catch (_) {}
      return updated
    })
  }

  // Persist sidebar scroll position across route changes
  useEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const saved = sessionStorage.getItem("owner_sidebar_scroll")
    if (saved) nav.scrollTop = parseInt(saved, 10)
  }, [pathname])

  const handleNavScroll = () => {
    if (navRef.current) {
      sessionStorage.setItem("owner_sidebar_scroll", String(navRef.current.scrollTop))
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
          <span className="font-extrabold text-sm tracking-tight text-foreground">SmartERP</span>
        </div>
        <div className="flex items-center gap-2">
          <NotificationCenterDrawer />
          <ThemeToggle compact />
        </div>
      </div>

      {/* Sidebar */}
      <aside
        aria-label="Owner navigation sidebar" data-collapsed={isCollapsed}
        className={cn(
          "erp-sidebar fixed inset-y-0 left-0 z-40 pt-14 lg:pt-0 bg-card border-r border-border flex flex-col transform transition-transform duration-300 ease-in-out shadow-xs h-dvh overflow-visible overscroll-y-contain lg:translate-x-0",
          isCollapsed ? "w-64 lg:w-20" : "w-64",
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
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
          <div className="flex items-center gap-2.5 flex-nowrap whitespace-nowrap shrink-0 min-w-0">
            <div className="erp-brand-mark p-2 bg-primary/10 rounded-xl border border-primary/20 shadow-xs shrink-0">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            <div className={cn("flex flex-col min-w-0 flex-nowrap whitespace-nowrap", isCollapsed && "lg:hidden")}>
              <h1 className="text-sm font-black tracking-tight text-foreground truncate flex-nowrap whitespace-nowrap">
                SmartERP
              </h1>
              <span className="erp-role-label text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 flex-nowrap whitespace-nowrap w-fit">
                Owner Portal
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
            title="Search any page, job, or action (⌘K / Ctrl+K)"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
              <span className="truncate">Quick Search...</span>
            </span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-background/80 border border-border/80 text-muted-foreground shadow-2xs shrink-0">
              <span className="text-[9px]">⌘</span>K
            </kbd>
          </button>

          {/* Standalone Dashboard */}
          <div className="space-y-1">
            <NavLink
              key={dashboardItem.name}
              href={dashboardItem.href}
              id={dashboardItem.name}
              onClick={() => setIsMobileMenuOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200 relative group",
                isNavLeafActive(dashboardItem, pathname, allNavHrefs)
                  ? "bg-primary/15 text-primary font-bold border-l-2 border-primary shadow-xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/75 hover:translate-x-0.5"
              )}
            >
              <dashboardItem.icon
                className={cn(
                  "h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110",
                  isNavLeafActive(dashboardItem, pathname, allNavHrefs) && "text-primary"
                )}
              />
              <span className={cn("truncate", isCollapsed && "lg:hidden")}>{dashboardItem.name}</span>
            </NavLink>
          </div>

          {/* Grouped Nav Categories */}
          {navCategories.map((category) => {
            return (
              <div key={category.title} className="space-y-1.5">
                <p className={cn("px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70", isCollapsed && "lg:hidden")}>
                  {category.title}
                </p>
                <div className="space-y-1">
                  {category.items.map((item) => {
                    // 1. Group / Expandable Section (e.g. CNC Service Edition Sections)
                    if ("isGroup" in item && item.isGroup) {
                      const isOpen = !!openGroups[item.name]
                      const hasActiveChild = item.children.some((c) =>
                        isNavLeafActive(c, pathname, allNavHrefs)
                      )

                      return (
                        <div key={item.name} className="space-y-1">
                          <button
                            type="button"
                            onClick={() => toggleGroup(item.name)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault()
                                toggleGroup(item.name)
                              }
                            }}
                            aria-expanded={isOpen} aria-label={item.name} title={item.name} data-nav-group
                            className={cn(
                              "w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-200 group text-left",
                              hasActiveChild
                                ? "bg-primary/10 text-primary font-bold"
                                : "text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/75"
                            )}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <item.icon
                                className={cn(
                                  "h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110",
                                  hasActiveChild ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                                )}
                              />
                              <span data-nav-label className="truncate">{item.name}</span>
                            </div>
                            <div data-nav-detail className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={cn(
                                  "text-[10px] px-1.5 py-0.2 rounded-md font-mono transition-colors",
                                  hasActiveChild
                                    ? "bg-primary/20 text-primary font-bold"
                                    : "bg-muted text-muted-foreground"
                                )}
                              >
                                {item.children.length}
                              </span>
                              {isOpen ? (
                                <ChevronDown className="h-3.5 w-3.5 transition-transform duration-200" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 transition-transform duration-200" />
                              )}
                            </div>
                          </button>

                          {/* Nested Child Items */}
                          {isOpen && (
                            <div data-nav-children className="ml-3 pl-2.25 border-l-2 border-border/60 space-y-1 pt-0.5">
                              {item.children.map((child) => {
                                const isChildActive = isNavLeafActive(child, pathname, allNavHrefs)
                                return (
                                  <NavLink
                                    active={isChildActive}
                                    key={child.name}
                                    href={child.href}
                                    id={child.name}
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className={cn(
                                      "flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 relative group",
                                      isChildActive
                                        ? "bg-primary/15 text-primary font-bold shadow-xs border-l-2 border-primary"
                                        : "text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/75 hover:translate-x-0.5"
                                    )}
                                  >
                                    <child.icon
                                      className={cn(
                                        "h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110",
                                        isChildActive && "text-primary font-bold"
                                      )}
                                    />
                                    <span data-nav-label className="truncate">{child.name}</span>
                                  </NavLink>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    }

                    // 2. Standard Flat Nav Link
                    const isActive = isNavLeafActive(item, pathname, allNavHrefs)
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
                        <item.icon
                          className={cn(
                            "h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110",
                            isActive && "text-primary"
                          )}
                        />
                        <span className={cn("truncate", isCollapsed && "lg:hidden")}>{item.name}</span>
                      </NavLink>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>

        {/* Footer - user info */}
        <div className="p-3 border-t border-sidebar-border shrink-0 mt-auto bg-card">
          <div className="p-3 rounded-xl bg-sidebar-accent/40 border border-sidebar-border/60 backdrop-blur-xs">
            <div className="flex items-center gap-3 mb-2.5">
              <UserAvatar
                name={user?.name || "Owner User"}
                email={user?.email}
                src={(user as { avatar_url?: string | null } | null)?.avatar_url || null}
                size="sm"
              />
              <div className={cn("flex-1 min-w-0", isCollapsed && "lg:hidden")}>
                <p className="text-xs font-bold text-foreground truncate">{user?.name || "Owner User"}</p>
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
