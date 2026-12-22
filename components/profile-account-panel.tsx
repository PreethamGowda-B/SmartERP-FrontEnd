"use client"

import React, { useEffect, useState, useRef } from "react"
import { Camera, Trash2, Loader2, Shield, LogOut, Monitor, CheckCircle2 } from "lucide-react"
import { toast } from "sonner"
import { apiClient } from "@/lib/apiClient"
import { UserAvatar } from "@/components/ui/user-avatar"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/ui/enterprise"
import { ThemeToggle } from "@/components/theme-toggle"
import { useAuth } from "@/contexts/auth-context"

interface ProfileData {
  id: string
  name: string
  email: string
  phone?: string | null
  position?: string | null
  department?: string | null
  role?: string
  avatar_url?: string | null
}

interface SessionItem {
  id: number
  user_agent: string
  ip_address: string
  created_at: string
  last_activity_at: string
  is_current: boolean
}

/**
 * Reusable Profile & Account Management panel for Owner, HR, Employee, and Super Admin.
 * Wired strictly to existing backend APIs (/api/settings/profile, /api/settings/avatar,
 * /api/settings/change-password, /api/auth/sessions, /api/auth/logout-all).
 */
export function ProfileAccountPanel() {
  const { user, setUser } = useAuth()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [sessions, setSessions] = useState<SessionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [revokingAll, setRevokingAll] = useState(false)
  const [sessionsError, setSessionsError] = useState<string | null>(null)
  const [loadingSessions, setLoadingSessions] = useState(false)

  const loadSessions = async () => {
    setLoadingSessions(true)
    setSessionsError(null)
    try {
      const sessRes = await apiClient("/api/auth/sessions")
      if (sessRes && Array.isArray(sessRes.sessions)) {
        setSessions(sessRes.sessions)
      } else {
        setSessions([])
      }
    } catch (err: any) {
      setSessionsError(err?.message || "Could not load active sessions.")
    } finally {
      setLoadingSessions(false)
    }
  }

  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  const syncAuthUser = (patch: Partial<NonNullable<typeof user>>) => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("smarterp:profile-updated", { detail: patch }))
    }
    let base = user
    if (!base && typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("smarterp_admin_user") || localStorage.getItem("smarterp_user")
        if (stored) base = JSON.parse(stored)
      } catch {}
    }
    if (!base) return
    const updatedUser = { ...base, ...patch }
    setUser(updatedUser)
    try {
      const profileKey = base.role === "super_admin" ? "smarterp_admin_user" : "smarterp_user"
      localStorage.setItem(profileKey, JSON.stringify(updatedUser))
    } catch {}
  }

  useEffect(() => {
    let active = true
    Promise.all([
      apiClient("/api/settings/profile").catch(() => null),
      apiClient("/api/auth/sessions").catch(() => null),
    ]).then(([profRes, sessRes]) => {
      if (!active) return
      const p = profRes?.user || profRes?.profile || profRes
      if (p && p.email) {
        setProfile(p)
        setName(p.name || "")
        setPhone(p.phone || "")
        if (typeof window !== "undefined") {
          const nextAvatar = p.avatar_url ?? null
          if ((user as { avatar_url?: string | null } | null)?.avatar_url !== nextAvatar || user?.name !== p.name) {
            syncAuthUser({ avatar_url: nextAvatar, name: p.name || user?.name })
          }
        }
      }
      if (sessRes && Array.isArray(sessRes.sessions)) {
        setSessions(sessRes.sessions)
        setSessionsError(null)
      } else if (sessRes === null) {
        setSessionsError("Could not load active sessions. Please retry.")
      }
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast.error("Name is required.")
      return
    }
    setSavingProfile(true)
    try {
      await apiClient("/api/settings/profile", {
        method: "PUT",
        body: JSON.stringify({ name: name.trim(), phone: phone.trim() }),
      })
      setProfile((prev) => (prev ? { ...prev, name: name.trim(), phone: phone.trim() } : prev))
      toast.success("Profile updated.")
    } catch (err: any) {
      toast.error(err?.message || "Failed to update profile.")
    } finally {
      setSavingProfile(false)
    }
  }

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Please select a JPG, PNG, or WebP image.")
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Profile photo must be 2 MB or smaller.")
      return
    }
    const formData = new FormData()
    formData.append("avatar", file)
    setUploadingAvatar(true)
    try {
      const res = await apiClient("/api/settings/avatar", {
        method: "POST",
        body: formData,
      })
      if (res?.avatar_url) {
        setProfile((prev) => (prev ? { ...prev, avatar_url: res.avatar_url } : prev))
        syncAuthUser({ avatar_url: res.avatar_url })
        toast.success("Profile photo updated.")
      }
    } catch (err: any) {
      toast.error(err?.message || "Could not upload profile photo.")
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true)
    try {
      await apiClient("/api/settings/avatar", { method: "DELETE" })
      setProfile((prev) => (prev ? { ...prev, avatar_url: null } : prev))
      syncAuthUser({ avatar_url: null })
      toast.success("Profile photo removed.")
    } catch (err: any) {
      toast.error(err?.message || "Could not remove profile photo.")
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.")
      return
    }
    if (newPassword.length < 10) {
      toast.error("Password must be at least 10 characters long.")
      return
    }
    setSavingPassword(true)
    try {
      await apiClient("/api/settings/change-password", {
        method: "PUT",
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      toast.success("Password updated successfully.")
    } catch (err: any) {
      toast.error(err?.message || "Failed to update password.")
    } finally {
      setSavingPassword(false)
    }
  }

  const handleRevokeSession = async (sessionId: number) => {
    try {
      await apiClient(`/api/auth/sessions/${sessionId}`, { method: "DELETE" })
      setSessions((prev) => prev.filter((s) => s.id !== sessionId))
      toast.success("Session revoked.")
    } catch (err: any) {
      toast.error(err?.message || "Failed to revoke session.")
    }
  }

  const handleLogoutAllOther = async () => {
    setRevokingAll(true)
    try {
      await apiClient("/api/auth/logout-all", {
        method: "POST",
        body: JSON.stringify({ keepCurrent: true }),
      })
      setSessions((prev) => prev.filter((s) => s.is_current))
      toast.success("Signed out of all other devices.")
    } catch (err: any) {
      toast.error(err?.message || "Failed to revoke other sessions.")
    } finally {
      setRevokingAll(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 rounded-xl border border-border bg-card erp-shimmer relative overflow-hidden" />
        <div className="h-48 rounded-xl border border-border bg-card erp-shimmer relative overflow-hidden" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Profile & Photo */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-[var(--shadow-card)]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <UserAvatar
              name={profile?.name}
              email={profile?.email}
              src={profile?.avatar_url}
              size="xl"
            />
            <div className="min-w-0 space-y-1">
              <h2 className="text-base font-semibold text-foreground truncate">
                {profile?.name || "Your Account"}
              </h2>
              <p className="text-sm text-muted-foreground truncate">{profile?.email}</p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {profile?.role && (
                  <StatusBadge label={profile.role.replace("_", " ")} tone="info" dot={false} />
                )}
                {profile?.position && (
                  <span className="text-xs text-muted-foreground">{profile.position}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleAvatarSelected}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadingAvatar ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Camera className="mr-1.5 h-4 w-4" />}
              {profile?.avatar_url ? "Change Photo" : "Upload Photo"}
            </Button>
            {profile?.avatar_url && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={uploadingAvatar}
                onClick={handleRemoveAvatar}
              >
                <Trash2 className="mr-1.5 h-4 w-4 text-destructive" />
                Remove
              </Button>
            )}
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="profile-name" className="text-xs font-medium text-muted-foreground">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="profile-phone" className="text-xs font-medium text-muted-foreground">
              Phone Number
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="sm:col-span-2 flex items-center justify-between pt-1">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <CheckCircle2 className="h-3.5 w-3.5 text-success" />
              Email address changes require administrator verification.
            </div>
            <Button type="submit" size="sm" disabled={savingProfile}>
              {savingProfile && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </div>
        </form>
      </section>

      {/* Appearance & Password */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-border bg-card p-6 shadow-[var(--shadow-card)] space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Appearance</h3>
            <p className="text-xs text-muted-foreground mt-1">
              Switch between light and dark interface themes.
            </p>
          </div>
          <ThemeToggle />
        </section>

        <section className="lg:col-span-2 rounded-xl border border-border bg-card p-6 shadow-[var(--shadow-card)]">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Password & Security</h3>
          </div>
          <form onSubmit={handleChangePassword} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="password"
              placeholder="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              required
            />
            <input
              type="password"
              placeholder="New password (10+ chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              required
            />
            <input
              type="password"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              required
            />
            <div className="sm:col-span-3 flex justify-end pt-1">
              <Button type="submit" size="sm" disabled={savingPassword}>
                {savingPassword && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                Update Password
              </Button>
            </div>
          </form>
        </section>
      </div>

      {/* Active Sessions */}
      <section className="rounded-xl border border-border bg-card p-6 shadow-[var(--shadow-card)] space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Active Sessions</h3>
            <p className="text-xs text-muted-foreground">
              Review devices currently signed in to your account.
            </p>
          </div>
          {sessions.length > 1 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={revokingAll}
              onClick={handleLogoutAllOther}
            >
              <LogOut className="mr-1.5 h-4 w-4" />
              Sign out other devices
            </Button>
          )}
        </div>

        <div className="divide-y divide-border">
          {sessionsError ? (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-4">
              <p className="text-sm text-destructive">{sessionsError}</p>
              <Button type="button" variant="outline" size="sm" disabled={loadingSessions} onClick={loadSessions}>
                {loadingSessions ? "Retrying…" : "Retry"}
              </Button>
            </div>
          ) : sessions.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">No active sessions found.</p>
          ) : (
            sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-4 py-3">
                <div className="flex items-start gap-3 min-w-0">
                  <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-foreground truncate">
                        {s.user_agent}
                      </p>
                      {s.is_current && <StatusBadge label="Current" tone="success" dot={false} />}
                    </div>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      IP: {s.ip_address} · Active {new Date(s.last_activity_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                {!s.is_current && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRevokeSession(s.id)}
                  >
                    Revoke
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  )
}
