"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  LayoutDashboard,
  Users,
  Briefcase,
  Package,
  CalendarCheck,
  CreditCard,
  FileText,
  MessageSquare,
  Settings,
  Plus,
  Clock,
  LogOut,
  Building,
  Star,
  History,
} from "lucide-react"

import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
} from "@/components/ui/command"
import { useAuth } from "@/contexts/auth-context"
import { apiClient } from "@/lib/apiClient"

type RecordResult = { id: string; title: string; subtitle: string | null; category: string; url: string }
import { useCommandRegistry, type CommandItemDef } from "@/contexts/command-registry-context"

export function GlobalCommandPalette() {
  const [mounted, setMounted] = React.useState(false)
  const [open, setOpen] = React.useState(false)
  const router = useRouter()
  const { user, signOut, isLoading } = useAuth()
  const [query, setQuery] = React.useState("")
  const [recordSearch, setRecordSearch] = React.useState<{ key: string; results: RecordResult[]; unavailable: string[]; error: boolean } | null>(null)
  const canSearchRecords = !isLoading && ["owner", "admin"].includes(user?.role || "")
  const term = query.trim()
  const searchKey = JSON.stringify([user?.id, user?.companyId || user?.company_id, user?.role, term])
  const searchActive = open && canSearchRecords && term.length >= 2
  const currentSearch = searchActive && recordSearch?.key === searchKey ? recordSearch : null

  React.useEffect(() => {
    if (!searchActive) return
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const response = await apiClient<{ results: RecordResult[]; unavailable: string[] }>("/api/search/global?q=" + encodeURIComponent(term), { signal: controller.signal, timeoutMs: 10000 }, 0)
        if (!controller.signal.aborted) setRecordSearch({ key: searchKey, results: response.results || [], unavailable: response.unavailable || [], error: false })
      } catch {
        if (!controller.signal.aborted) setRecordSearch({ key: searchKey, results: [], unavailable: [], error: true })
      }
    }, 300)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [searchActive, searchKey, term])

  React.useEffect(() => {
    if (!open || isLoading) { setQuery(""); setRecordSearch(null) }
  }, [open, isLoading, user?.id, user?.companyId, user?.company_id, user?.role])

  const changeOpen = React.useCallback((next: boolean) => {
    setOpen(next)
    if (!next) { setQuery(""); setRecordSearch(null) }
  }, [])
  const { commands, recentCommandIds, executeCommand } = useCommandRegistry()

  React.useEffect(() => {
    setMounted(true)
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
    }

    const openSearch = () => setOpen(true)
    window.addEventListener("smarterp:open-search", openSearch)
    document.addEventListener("keydown", down)
    return () => {
      window.removeEventListener("smarterp:open-search", openSearch)
      document.removeEventListener("keydown", down)
    }
  }, [])

  const runCommand = React.useCallback(
    (commandDef: CommandItemDef) => {
      changeOpen(false)
      executeCommand(commandDef)
    },
    [executeCommand, changeOpen]
  )

  if (!mounted || isLoading || !user) return null

  const isOwner = ["owner", "admin", "super_admin"].includes(user.role)
  const isHR = user.role === "hr"
  const prefix = isOwner ? "/owner" : isHR ? "/hr" : "/employee"

  // Base fallback navigation commands
  const defaultCommands: CommandItemDef[] = [
    {
      id: "nav-dashboard",
      title: "Dashboard Overview",
      category: "Navigation",
      icon: LayoutDashboard,
      shortcut: "⌘D",
      action: () => router.push(prefix),
    },
    {
      id: "nav-jobs",
      title: "Jobs & Task Tracking",
      category: "Navigation",
      icon: Briefcase,
      action: () => router.push(`${prefix}/jobs`),
    },
    {
      id: "nav-employees",
      title: "Employees & Staff",
      category: "Navigation",
      icon: Users,
      action: () => router.push(`${prefix}/employees`),
    },
    {
      id: "nav-inventory",
      title: "Inventory & Stock",
      category: "Navigation",
      icon: Package,
      action: () => router.push(`${prefix}/inventory`),
    },
    {
      id: "nav-attendance",
      title: "Attendance & Clock-In",
      category: "Navigation",
      icon: CalendarCheck,
      action: () => router.push(`${prefix}/attendance`),
    },
    {
      id: "nav-payroll",
      title: "Payroll & Payslips",
      category: "Navigation",
      icon: CreditCard,
      action: () => router.push(`${prefix}/payroll`),
    },
    {
      id: "nav-messages",
      title: "Team Chat & Messages",
      category: "Navigation",
      icon: MessageSquare,
      action: () => router.push(`${prefix}/messages`),
    },
    {
      id: "nav-reports",
      title: "Reports & Analytics",
      category: "Navigation",
      icon: FileText,
      action: () => router.push(`${prefix}/reports`),
    },
    {
      id: "nav-settings",
      title: "Account Settings",
      category: "Account",
      icon: Settings,
      action: () => router.push(`${prefix}/settings`),
    },
    {
      id: "action-logout",
      title: "Sign Out",
      category: "Account",
      icon: LogOut,
      action: () => signOut(),
    },
  ]

  // Combine dynamic registered plugin commands with fallback defaults
  const allCommands = [...commands, ...defaultCommands.filter((dc) => !commands.some((c) => c.id === dc.id))]

  // Group commands by category
  const categories = Array.from(new Set(allCommands.map((c) => c.category)))

  // Recent commands list
  const recentCommands = recentCommandIds
    .map((id) => allCommands.find((c) => c.id === id))
    .filter(Boolean) as CommandItemDef[]

  return (
    <CommandDialog open={open} onOpenChange={changeOpen} title="SmartERP Quick Search" description="Type a command or search modules">
      <CommandInput value={query} onValueChange={setQuery} maxLength={100} placeholder={canSearchRecords ? "Search jobs, invoices, customers, staff..." : "Search modules and actions..."} />
      <CommandList className="max-h-87.5">
        <CommandEmpty>{searchActive ? "No matching navigation commands." : "No results found."}</CommandEmpty>

        {searchActive && (
          <CommandGroup heading="Business records" forceMount>
            {!currentSearch ? <div role="status" className="px-3 py-2 text-xs text-muted-foreground">Searching company records...</div> :
              currentSearch.error ? <div role="alert" className="px-3 py-2 text-xs text-destructive">Business records unavailable. Try again.</div> :
              <>
                {currentSearch.results.length === 0 && <div className="px-3 py-2 text-xs text-muted-foreground">No matching records in available modules.</div>}
                {currentSearch.unavailable.length > 0 && <div role="status" className="px-3 py-2 text-xs text-muted-foreground">Some modules are unavailable: {currentSearch.unavailable.join(", ")}.</div>}
                {currentSearch.results.map(record => (
                  <CommandItem forceMount key={record.category + ":" + record.id} value={record.category + ":" + record.id} onSelect={() => { changeOpen(false); router.push(record.url) }}>
                    <FileText className="mr-2 h-4 w-4 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1"><p className="truncate font-medium">{record.title}</p><p className="truncate text-xs text-muted-foreground">{record.subtitle || record.category}</p></div>
                    <span className="ml-auto text-xs capitalize text-muted-foreground">{record.category}</span>
                  </CommandItem>
                ))}
              </>
            }
          </CommandGroup>
        )}
        {/* Recent Commands Group */}
        {recentCommands.length > 0 && (
          <CommandGroup heading="Recent Commands">
            {recentCommands.map((cmd) => {
              const Icon = cmd.icon || History
              return (
                <CommandItem key={`recent-${cmd.id}`} onSelect={() => runCommand(cmd)}>
                  <Icon className="mr-2 h-4 w-4 text-muted-foreground" />
                  <span>{cmd.title}</span>
                  {cmd.shortcut && <CommandShortcut>{cmd.shortcut}</CommandShortcut>}
                </CommandItem>
              )
            })}
          </CommandGroup>
        )}

        {/* Grouped Dynamic Commands */}
        {categories.map((category) => {
          const categoryCmds = allCommands.filter((c) => c.category === category)

          return (
            <CommandGroup key={category} heading={category}>
              {categoryCmds.map((cmd) => {
                const Icon = cmd.icon || SparklesIcon
                return (
                  <CommandItem key={cmd.id} onSelect={() => runCommand(cmd)}>
                    <Icon className="mr-2 h-4 w-4 text-primary" />
                    <span>{cmd.title}</span>
                    {cmd.shortcut && <CommandShortcut>{cmd.shortcut}</CommandShortcut>}
                  </CommandItem>
                )
              })}
            </CommandGroup>
          )
        })}
      </CommandList>
    </CommandDialog>
  )
}

function SparklesIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3z" />
    </svg>
  )
}
