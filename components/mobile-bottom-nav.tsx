"use client"

import React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Home,
  Briefcase,
  Clock,
  Package,
  User,
  FileText,
  PlusCircle,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface BottomNavItem {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>
}

const EMPLOYEE_NAV_ITEMS: BottomNavItem[] = [
  { label: "Home", href: "/employee", icon: Home },
  { label: "Jobs", href: "/employee/jobs", icon: Briefcase },
  { label: "Time", href: "/employee/time-tracking", icon: Clock },
  { label: "Supplies", href: "/employee/materials", icon: Package },
  { label: "Settings", href: "/employee/settings", icon: User },
]

const CUSTOMER_NAV_ITEMS: BottomNavItem[] = [
  { label: "Home", href: "/customer/dashboard", icon: Home },
  { label: "Jobs", href: "/customer/jobs", icon: Briefcase },
  { label: "New Job", href: "/customer/create-job", icon: PlusCircle },
  { label: "Docs", href: "/customer/documents", icon: FileText },
  { label: "Profile", href: "/customer/profile", icon: User },
]

export function MobileBottomNav({ portal }: { portal: "employee" | "customer" }) {
  const pathname = usePathname() || ""
  const items = portal === "employee" ? EMPLOYEE_NAV_ITEMS : CUSTOMER_NAV_ITEMS

  return (
    <nav
      aria-label={`${portal} mobile navigation`}
      className="erp-mobile-nav fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card/95 backdrop-blur-md lg:hidden"
    >
      <ul className="grid grid-cols-5 items-stretch pb-[env(safe-area-inset-bottom)]">
        {items.map((item) => {
          const isRoot = item.href === "/employee" || item.href === "/customer/dashboard"
          const active = isRoot
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`)
          const Icon = item.icon
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium transition-colors",
                  active
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-full">{item.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
