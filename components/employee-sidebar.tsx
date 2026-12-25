"use client"

import { useState, useEffect } from "react"
import { NavLink } from "@/components/nav-link"
import { usePathname } from "next/navigation"
import { cn, isRouteActive } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/contexts/auth-context"
import { useNotifications } from "@/contexts/notification-context"
import { ThemeToggle } from "@/components/theme-toggle"
import { NotificationCenterDrawer } from "@/components/notification-center-drawer"
import {
  HardHat,
  LayoutDashboard,
  Clock,
  Briefcase,
  Package,
  DollarSign,
  MessageSquare,
  BarChart3,
  Settings,
  Megaphone,
  LogOut,
  Menu,
  X,
  Cpu,
  BookOpen,
  Award,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ShieldAlert,
  Radio,
  FileText,
  MapPin,
  Sparkles,
  Factory,
  Search,
} from "lucide-react"
import { useSidebarCollapse } from "@/hooks/use-sidebar-collapse"
import { UserAvatar } from "@/components/ui/user-avatar"

export interface NavLeafItem {
  name: string
  href: string
  icon: any
  badge?: string | number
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

const navCategories: NavCategory[] = [
  {
    title: "Daily Operations",
    items: [
      { name: "Dashboard", href: "/employee", icon: LayoutDashboard },
      { name: "My Tasks & Jobs", href: "/employee/jobs", icon: Briefcase },
      { name: "Production Workspace", href: "/employee/production", icon: Factory },
      { name: "Time Tracking & Shift", href: "/employee/time-tracking", icon: Clock },
    ],
  },
  {
    title: "CNC Field Service",
    items: [
      {
        name: "Service Operations",
        icon: Cpu,
        isGroup: true,
        children: [
          { name: "Machine Registry", href: "/employee/machines", icon: Cpu },
          { name: "SOPs & Manuals", href: "/employee/knowledge-base", icon: BookOpen },
        ],
      },
    ],
  },
  {
    title: "HR & Self-Service",
    items: [
      { name: "HR Hub & Leaves", href: "/employee/hr-hub", icon: Megaphone },
      { name: "My Payroll", href: "/employee/payroll", icon: DollarSign },
      { name: "Skill Passport", href: "/employee/skills", icon: Award },
    ],
  },
  {
    title: "Supplies & Comms",
    items: [
      { name: "Materials & Supplies", href: "/employee/materials", icon: Package },
      { name: "Messages & Alerts", href: "/employee/messages", icon: MessageSquare },
      { name: "Performance Reports", href: "/employee/reports", icon: BarChart3 },
      { name: "Settings & Security", href: "/employee/settings", icon: Settings },
    ],
  },
]

// Flatten all hrefs for active route resolution
const allHrefs = navCategories.flatMap((cat) =>
  cat.items.flatMap((item) => (item.isGroup ? item.children.map((c) => c.href) : [item.href]))
)

export function EmployeeSidebar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const { isCollapsed, toggleCollapsed } = useSidebarCollapse()
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    "Service Operations": true,
  })

  const pathname = usePathname()
  const { user, signOut } = useAuth()
  const { getUnreadCount } = useNotifications()
  const unreadCount = getUnreadCount()

  // Auto-expand groups if child route is active
  useEffect(() => {
    setIsMobileMenuOpen(false)
    navCategories.forEach((cat) => {
      cat.items.forEach((item) => {
        if (item.isGroup) {
          const hasActiveChild = item.children.some((c) => pathname.startsWith(c.href))
          if (hasActiveChild) {
            setOpenGroups((prev) => ({ ...prev, [item.name]: true }))
          }
        }
      })
    })
  }, [pathname])

  const toggleGroup = (name: string) => {
    setOpenGroups((prev) => ({ ...prev, [name]: !prev[name] }))
  }

  // Prevent browser pull-to-refresh and background scroll while mobile drawer is open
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

  const handleSignOut = async () => {
    await signOut()
    window.location.href = "/"
  }

  return (
    <>
      {/* Mobile menu button */}
      <div className={cn("lg:hidden fixed top-4 z-[60] transition-all duration-300", isMobileMenuOpen ? "left-[212px]" : "left-4")}>
        <Button variant="outline" size="icon" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} aria-expanded={isMobileMenuOpen} aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}>
          {isMobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </Button>
      </div>

      {/* Sidebar */}
      <aside aria-label="Employee navigation sidebar" data-collapsed={isCollapsed}
        className={cn(
          "erp-sidebar fixed inset-y-0 left-0 z-50 lg:z-40 bg-card lg:bg-card/95 lg:backdrop-blur-md border-r border-border transform transition-transform duration-300 ease-in-out lg:translate-x-0 flex flex-col h-dvh overflow-visible overscroll-y-contain",
          isCollapsed ? "w-64 lg:w-20" : "w-64",
          isMobileMenuOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full",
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

        {/* Logo and Brand Header */}
        <div className={cn("p-4 border-b border-border/80 flex items-center shrink-0 bg-background/50", isCollapsed ? "lg:justify-center lg:px-2" : "justify-between lg:pr-5")}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="erp-brand-mark h-9 w-9 rounded-xl bg-gradient-to-tr from-amber-600 to-orange-500 flex items-center justify-center text-white shadow-md shadow-orange-500/20 ring-1 ring-white/20 shrink-0">
              <HardHat className="h-5 w-5" />
            </div>
            <div className={cn("flex flex-col min-w-0", isCollapsed && "lg:hidden")}>
              <h1 className="text-sm font-black tracking-tight text-foreground truncate">SmartERP</h1>
              <span className="erp-role-label text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 w-fit">
                Staff Portal
              </span>
            </div>
          </div>
          <div className={cn("flex items-center gap-1 shrink-0", isCollapsed && "lg:hidden")}>
            <NotificationCenterDrawer />
            <ThemeToggle compact />
          </div>
        </div>

        {/* Navigation Categories */}
        <nav className="flex-1 min-h-0 p-3 space-y-3 overflow-y-auto overscroll-y-contain touch-pan-y scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
          {/* Quick Search / Command Palette Trigger */}
          <button
            type="button"
            onClick={() => {
              setIsMobileMenuOpen(false)
              document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true }))
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-muted-foreground bg-sidebar-accent/50 hover:bg-sidebar-accent hover:text-foreground border border-sidebar-border/60 transition-all duration-150 cursor-pointer shadow-2xs group"
            title="Search any task, job, or tool (⌘K / Ctrl+K)"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 text-muted-foreground group-hover:text-amber-500 transition-colors shrink-0" />
              <span className={cn("truncate", isCollapsed && "lg:hidden")}>Quick Search...</span>
            </span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-background/80 border border-border/80 text-muted-foreground shadow-2xs shrink-0">
              <span className="text-[9px]">⌘</span>K
            </kbd>
          </button>
          {navCategories.map((category) => (
            <div key={category.title} className="space-y-1">
              <h3 data-nav-heading className="px-3 text-[10px] font-bold tracking-wider uppercase text-muted-foreground/70 mb-1.5 select-none">
                {category.title}
              </h3>
              {category.items.map((item) => {
                if (item.isGroup) {
                  const isGroupOpen = !!openGroups[item.name]
                  const hasActiveChild = item.children.some((c) => isRouteActive(pathname, c.href, allHrefs))

                  return (
                    <div key={item.name} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => toggleGroup(item.name)} aria-expanded={isGroupOpen} aria-label={item.name} title={item.name} data-nav-group
                        className={cn(
                          "w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-150 group text-left select-none",
                          hasActiveChild
                            ? "bg-muted/70 text-foreground font-bold"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <item.icon
                            className={cn(
                              "h-4 w-4 shrink-0 transition-colors",
                              hasActiveChild ? "text-amber-500" : "text-muted-foreground group-hover:text-foreground"
                            )}
                          />
                          <span data-nav-label className="truncate">{item.name}</span>
                        </div>
                        {isGroupOpen ? (
                          <ChevronDown data-nav-detail className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
                        ) : (
                          <ChevronRight data-nav-detail className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
                        )}
                      </button>

                      {isGroupOpen && (
                        <div data-nav-children className="pl-3.5 ml-2.5 border-l border-border/60 space-y-0.5 mt-0.5">
                          {item.children.map((child) => {
                            const isChildActive = isRouteActive(pathname, child.href, allHrefs)
                            return (
                              <NavLink
                                active={isChildActive}
                                key={child.name}
                                href={child.href}
                                id={child.name}
                                onClick={() => setIsMobileMenuOpen(false)}
                                className={cn(
                                  "flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 group relative",
                                  isChildActive
                                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold border-l-2 border-amber-500 pl-2 shadow-xs"
                                    : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                                )}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <child.icon
                                    className={cn(
                                      "h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:scale-105",
                                      isChildActive ? "text-amber-500" : "text-muted-foreground group-hover:text-foreground"
                                    )}
                                  />
                                  <span data-nav-label className="truncate">{child.name}</span>
                                </div>
                              </NavLink>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                }

                // Leaf Items
                const isActive = isRouteActive(pathname, item.href, allHrefs)
                const isMsg = item.name.includes("Messages")
                return (
                  <NavLink
                    active={isActive}
                    key={item.name}
                    href={item.href}
                    id={item.name}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-150 group relative select-none",
                      isActive
                        ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold border-l-2 border-amber-500 shadow-xs"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50 hover:translate-x-0.5"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <item.icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110",
                          isActive ? "text-amber-500" : "text-muted-foreground group-hover:text-foreground"
                        )}
                      />
                      <span className={cn("truncate", isCollapsed && "lg:hidden")}>{item.name}</span>
                    </div>

                    {isMsg && unreadCount > 0 && (
                      <span data-nav-detail className="bg-red-500 text-white text-[10px] font-black px-1.5 py-0.2 rounded-full min-w-[1.25rem] text-center shadow-xs animate-pulse">
                        {unreadCount}
                      </span>
                    )}
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>

        {/* User Card & Sign Out */}
        <div className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-border/80 shrink-0 bg-background/50">
          <div className="p-2.5 rounded-xl bg-card border border-border/80 shadow-xs">
            <div className="flex items-center gap-2.5 mb-2">
              <UserAvatar
                name={user?.name || "Employee"}
                email={user?.email}
                src={(user as { avatar_url?: string | null } | null)?.avatar_url || null}
                size="sm"
              />
              <div className={cn("flex-1 min-w-0", isCollapsed && "lg:hidden")}>
                <p className="text-xs font-bold text-foreground truncate">{user?.name || "Employee"}</p>
                <p className="text-[10px] text-muted-foreground truncate font-mono">
                  {user?.position || user?.email}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full h-7 text-[11px] font-semibold hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-colors"
              onClick={handleSignOut}
              title="Sign Out"
            >
              <LogOut className={cn("h-3 w-3", !isCollapsed && "mr-1.5")} />
              <span className={cn(isCollapsed && "lg:hidden")}>Sign Out</span>
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 bg-black/50 z-[45] lg:hidden backdrop-blur-xs" onClick={() => setIsMobileMenuOpen(false)} />
      )}
    </>
  )
}
