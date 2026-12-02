"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { apiClient } from "@/lib/apiClient"
import { toast } from "sonner"
import { Monitor, Smartphone, Globe, LogOut, RefreshCw, Shield, Loader2 } from "lucide-react"

interface SessionItem {
  id: number
  token_family: string | null
  user_agent: string
  ip_address: string
  created_at: string
  last_activity_at: string
  expires_at: string
  is_current: boolean
}

function summarizeDevice(ua: string) {
  const lower = (ua || "").toLowerCase()
  const isMobile = /android|iphone|ipad|mobile/.test(lower)
  const browser = lower.includes("edg")
    ? "Edge"
    : lower.includes("chrome")
    ? "Chrome"
    : lower.includes("firefox")
    ? "Firefox"
    : lower.includes("safari")
    ? "Safari"
    : "Browser"
  const os = lower.includes("windows")
    ? "Windows"
    : lower.includes("mac os")
    ? "macOS"
    : lower.includes("android")
    ? "Android"
    : lower.includes("iphone") || lower.includes("ipad")
    ? "iOS"
    : lower.includes("linux")
    ? "Linux"
    : "Device"
  return { isMobile, label: `${browser} on ${os}` }
}

export function ActiveSessionsCard() {
  const [sessions, setSessions] = useState<SessionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [revokingId, setRevokingId] = useState<number | null>(null)
  const [revokingAll, setRevokingAll] = useState(false)

  const loadSessions = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiClient<{ success: boolean; sessions: SessionItem[] }>("/api/auth/sessions")
      setSessions(Array.isArray(res?.sessions) ? res.sessions : [])
    } catch (err: any) {
      toast.error(err?.message || "Failed to load active sessions")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSessions()
  }, [loadSessions])

  const handleRevoke = async (id: number) => {
    setRevokingId(id)
    try {
      const res = await apiClient<{ success: boolean; isCurrent?: boolean }>(`/api/auth/sessions/${id}`, {
        method: "DELETE",
      })
      toast.success("Session revoked")
      if (res?.isCurrent) {
        window.location.href = "/auth/login?mode=login"
        return
      }
      setSessions((prev) => prev.filter((s) => s.id !== id))
    } catch (err: any) {
      toast.error(err?.message || "Failed to revoke session")
    } finally {
      setRevokingId(null)
    }
  }

  const handleSignOutOthers = async () => {
    setRevokingAll(true)
    try {
      const res = await apiClient<{ success: boolean; revokedCount: number }>("/api/auth/logout-all", {
        method: "POST",
        body: JSON.stringify({ keepCurrent: true }),
      })
      toast.success(`Signed out ${res?.revokedCount ?? 0} other session(s)`)
      await loadSessions()
    } catch (err: any) {
      toast.error(err?.message || "Failed to sign out other sessions")
    } finally {
      setRevokingAll(false)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="h-4 w-4 text-primary" />
            Active Sessions
          </CardTitle>
          <CardDescription>
            Manage devices currently signed in to your account. Sessions expire automatically after 7 days of inactivity.
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadSessions} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          {sessions.length > 1 && (
            <Button variant="destructive" size="sm" onClick={handleSignOutOthers} disabled={revokingAll}>
              {revokingAll ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <LogOut className="h-3.5 w-3.5 mr-1" />}
              Sign out others
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading active sessions...
          </div>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground py-2">No active sessions found.</p>
        ) : (
          <div className="space-y-3">
            {sessions.map((s) => {
              const device = summarizeDevice(s.user_agent)
              const Icon = device.isMobile ? Smartphone : Monitor
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/20 p-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">{device.label}</span>
                        {s.is_current && (
                          <Badge variant="secondary" className="text-[10px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                            Current Session
                          </Badge>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <Globe className="h-3 w-3" /> {s.ip_address}
                        </span>
                        <span>•</span>
                        <span>Last active: {new Date(s.last_activity_at).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={revokingId === s.id}
                    onClick={() => handleRevoke(s.id)}
                  >
                    {revokingId === s.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Revoke"}
                  </Button>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
