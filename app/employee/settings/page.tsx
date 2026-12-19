"use client"
import { getApiOrigin } from "@/lib/api-environment.mjs";

import { useState, useEffect, useCallback, useRef } from "react"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { useAuth } from "@/contexts/auth-context"
import { User, Bell, Shield, Loader2, Eye, EyeOff, Building2, Copy, CheckCheck, CheckCircle2, Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { toast as sonnerToast } from "sonner"
import { EmployeeLayout } from "@/components/employee-layout"
import { DangerZoneAccountDeletion } from "@/components/danger-zone-account-deletion"
import { ActiveSessionsCard } from "@/components/auth/ActiveSessionsCard"
import { AvatarUploadControl } from "@/components/ui/avatar-upload-control"
import { useAiVisibility } from "@/hooks/use-ai-visibility"
import { Sparkles } from "lucide-react"

import { getAuthToken, apiClient } from "@/lib/apiClient"
import { logger } from "@/lib/logger"
import { completeStaffPasswordReset, validateStaffPasswordResetForm } from "@/lib/password-reset-flow.mjs"

const API = getApiOrigin()

function authHeaders(): Record<string, string> {
  const token = getAuthToken()
  const headers: Record<string, string> = { "Content-Type": "application/json" }
  if (token) headers["Authorization"] = `Bearer ${token}`
  return headers
}

export default function EmployeeSettingsPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const { isAiEnabled, setAiEnabled } = useAiVisibility()

  // ── Profile ──────────────────────────────────────────────────────────────
  const [profile, setProfile] = useState({ name: user?.name || "", phone: "", avatar_url: null as string | null })
  const [savingProfile, setSavingProfile] = useState(false)

  // ── Notifications ─────────────────────────────────────────────────────────
  const [notifPrefs, setNotifPrefs] = useState({ email: true, push: true, sms: false })
  const [savingNotif, setSavingNotif] = useState(false)

  // ── Password ──────────────────────────────────────────────────────────────
  const [passwords, setPasswords] = useState({ current: "", newPw: "", confirm: "" })
  const [showPw, setShowPw] = useState(false)
  const [savingPw, setSavingPw] = useState(false)
  const [passwordSuccessMessage, setPasswordSuccessMessage] = useState("")

  // ── OTP Password Reset State ──────────────────────────────────────────────
  const [securityTab, setSecurityTab] = useState<"current" | "otp">("current")
  const [resetOtp, setResetOtp] = useState("")
  const [resetToken, setResetToken] = useState("")
  const [resetPw, setResetPw] = useState("")
  const [resetConfirm, setResetConfirm] = useState("")
  const [sendingResetOtp, setSendingResetOtp] = useState(false)
  const [resetOtpSent, setResetOtpSent] = useState(false)
  const [resettingPw, setResettingPw] = useState(false)
  const resetSubmitLock = useRef(false)

  // ── Company info (read-only) ───────────────────────────────────────────────
  interface CompanyInfo {
    company_id: string
    name?: string
    address?: string
    phone?: string
    contact_email?: string
  }
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo | null>(null)
  const [loadingCompany, setLoadingCompany] = useState(true)
  const [copied, setCopied] = useState(false)

  // ── Load profile on mount ─────────────────────────────────────────────────
  const loadProfile = useCallback(async () => {
    try {
      const p = await apiClient("/api/settings/profile")
      if (p) {
        setProfile({ name: p.name || "", phone: p.phone || "", avatar_url: p.avatar_url || null })
        if (p.notification_prefs && Object.keys(p.notification_prefs).length) {
          setNotifPrefs((prev) => ({ ...prev, ...p.notification_prefs }))
        }
      }
    } catch (e) {
      logger.error("Profile load error:", e)
    }
  }, [])

  const loadCompanyInfo = useCallback(async () => {
    setLoadingCompany(true)
    try {
      const data = await apiClient("/api/settings/company-info")
      if (data) {
        setCompanyInfo(data)
      }
    } catch (e) {
      logger.error("Company info load error:", e)
    } finally {
      setLoadingCompany(false)
    }
  }, [])

  useEffect(() => { loadProfile(); loadCompanyInfo() }, [loadProfile, loadCompanyInfo])

  const copyCompanyId = () => {
    if (!companyInfo?.company_id) return
    navigator.clipboard.writeText(companyInfo.company_id).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleUpdateProfile = async () => {
    setSavingProfile(true)
    try {
      await apiClient("/api/settings/profile", {
        method: "PUT",
        body: JSON.stringify({ name: profile.name, phone: profile.phone }),
      })
      toast({ title: "Profile updated", description: "Your profile has been saved." })
    } catch (e: any) {
      toast({ title: "Error", description: e.message || "Failed to update profile", variant: "destructive" })
    } finally { setSavingProfile(false) }
  }

  const handleSaveNotifPrefs = async (newPrefs: typeof notifPrefs) => {
    setSavingNotif(true)
    try {
      await apiClient("/api/settings/notification-prefs", {
        method: "PUT",
        body: JSON.stringify(newPrefs),
      })
    } catch { /* silent */ } finally { setSavingNotif(false) }
  }

  const toggleNotif = (key: keyof typeof notifPrefs, val: boolean) => {
    const updated = { ...notifPrefs, [key]: val }
    setNotifPrefs(updated)
    handleSaveNotifPrefs(updated)
  }

  const handleSendResetOtp = async () => {
    if (!user?.email) {
      return toast({ title: "Email not found", description: "Could not identify your registered email.", variant: "destructive" })
    }
    setSendingResetOtp(true)
    try {
      await apiClient("/api/auth/request-password-reset-otp", {
        method: "POST",
      })
      setResetOtpSent(true)
      setResetOtp("")
      setResetToken("")
      toast({ title: "Verification code sent", description: `A new code was sent to your account email: ${user.email}.` })
    } catch (err: any) {
      toast({ title: "Failed to send OTP", description: err.message || "Please try again later.", variant: "destructive" })
    } finally {
      setSendingResetOtp(false)
    }
  }

  const handleResetPasswordWithOtp = async () => {
    if (resetSubmitLock.current) return
    const validationError = validateStaffPasswordResetForm({
      otp: resetOtp,
      password: resetPw,
      confirmation: resetConfirm,
      resetToken,
    })
    if (validationError) {
      return toast({ title: "Check the password reset form", description: validationError, variant: "destructive" })
    }

    resetSubmitLock.current = true
    setResettingPw(true)
    setPasswordSuccessMessage("")
    try {
      await completeStaffPasswordReset({
        request: apiClient,
        email: user?.email || "",
        otp: resetOtp.trim(),
        password: resetPw,
        resetToken,
        onVerified: setResetToken,
      })

      const successMessage = "Your password was changed successfully. You can use the new password the next time you sign in."
      setPasswordSuccessMessage(successMessage)
      sonnerToast.success("Password changed successfully", { description: "Your new password is ready to use." })
      setResetOtp("")
      setResetToken("")
      setResetPw("")
      setResetConfirm("")
      setResetOtpSent(false)
      setSecurityTab("current")
    } catch (err: any) {
      toast({ title: "Password reset failed", description: err.message || "The code may be incorrect or expired. Please try again.", variant: "destructive" })
    } finally {
      resetSubmitLock.current = false
      setResettingPw(false)
    }
  }

  const handleChangePassword = async () => {
    if (passwords.newPw !== passwords.confirm) {
      return toast({ title: "Passwords don't match", variant: "destructive" })
    }
    if (passwords.newPw.length < 8) {
      return toast({ title: "Password too short", description: "At least 8 characters required", variant: "destructive" })
    }
    setSavingPw(true)
    setPasswordSuccessMessage("")
    try {
      await apiClient("/api/settings/change-password", {
        method: "PUT",
        body: JSON.stringify({ currentPassword: passwords.current, newPassword: passwords.newPw }),
      })
      const successMessage = "Your password was changed successfully. You can use the new password the next time you sign in."
      setPasswordSuccessMessage(successMessage)
      sonnerToast.success("Password changed successfully", { description: "Your new password is ready to use." })
      setPasswords({ current: "", newPw: "", confirm: "" })
    } catch (e: any) {
      toast({ title: "Error", description: e.message || "Failed to change password", variant: "destructive" })
    } finally { setSavingPw(false) }
  }

  return (
    <EmployeeLayout>
      <div className="p-6 space-y-6">
        <h1 className="text-3xl font-bold">Settings</h1>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* ── Profile Information ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><User className="h-5 w-5" />Profile Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <AvatarUploadControl
                name={profile.name || user?.name}
                email={user?.email}
                avatarUrl={profile.avatar_url}
                onChange={(nextUrl) => setProfile((p) => ({ ...p, avatar_url: nextUrl }))}
              />
              <div className="space-y-2">
                <Label>Full Name</Label>
                <Input value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} placeholder="Your name" />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" value={user?.email || ""} disabled className="bg-muted text-muted-foreground font-mono text-xs" />
              </div>
              <div className="space-y-2">
                <Label>Phone Number</Label>
                <Input
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+91 99999 99999"
                />
              </div>
              <div className="space-y-2">
                <Label>Position</Label>
                <Input value={user?.position || "Employee"} disabled className="opacity-60" />
              </div>
              <Button onClick={handleUpdateProfile} disabled={savingProfile}>
                {savingProfile ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving…</> : "Update Profile"}
              </Button>
            </CardContent>
          </Card>

          {/* ── Notification Preferences ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />Notifications
                {savingNotif && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground ml-auto" />}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {([
                { key: "email", label: "Email Notifications", desc: "Receive notifications via email" },
                { key: "push", label: "Push Notifications", desc: "In-app push notifications" },
                { key: "sms", label: "SMS Notifications", desc: "Critical alerts via SMS" },
              ] as const).map(({ key, label, desc }, i, arr) => (
                <div key={key}>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>{label}</Label>
                      <p className="text-sm text-muted-foreground">{desc}</p>
                    </div>
                    <Switch checked={notifPrefs[key]} onCheckedChange={(v) => toggleNotif(key, v)} />
                  </div>
                  {i < arr.length - 1 && <Separator className="mt-4" />}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* ── Security & Password Management ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Shield className="h-5 w-5" />Security &amp; Password</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {passwordSuccessMessage && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{passwordSuccessMessage}</span>
                </div>
              )}
              <div className="flex rounded-lg bg-muted p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setSecurityTab("current")}
                  className={`flex-1 py-1.5 rounded-md font-semibold transition-all ${
                    securityTab === "current"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Change Password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSecurityTab("otp")
                    if (!resetOtpSent) handleSendResetOtp()
                  }}
                  className={`flex-1 py-1.5 rounded-md font-semibold transition-all ${
                    securityTab === "otp"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Reset via Email OTP (Google Users)
                </button>
              </div>

              {securityTab === "current" ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Current Password</Label>
                    <div className="relative">
                      <Input
                        type={showPw ? "text" : "password"}
                        value={passwords.current}
                        onChange={(e) => setPasswords((p) => ({ ...p, current: e.target.value }))}
                        placeholder="Enter current password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>New Password</Label>
                    <Input
                      type="password"
                      value={passwords.newPw}
                      onChange={(e) => setPasswords((p) => ({ ...p, newPw: e.target.value }))}
                      placeholder="Min 8 characters"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Confirm New Password</Label>
                    <Input
                      type="password"
                      value={passwords.confirm}
                      onChange={(e) => setPasswords((p) => ({ ...p, confirm: e.target.value }))}
                      placeholder="Repeat new password"
                    />
                  </div>
                  <Button onClick={handleChangePassword} disabled={savingPw || !passwords.current || !passwords.newPw}>
                    {savingPw ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Changing…</> : "Change Password"}
                  </Button>
                </div>
              ) : (
                <div className="space-y-4 p-3.5 rounded-xl bg-muted/40 border border-border/60">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-bold">Email Verification Code</Label>
                      <button
                        type="button"
                        onClick={handleSendResetOtp}
                        disabled={sendingResetOtp}
                        className="text-xs text-primary hover:underline font-semibold"
                      >
                        {sendingResetOtp ? "Sending code..." : resetOtpSent ? "Resend OTP Code" : "Send OTP Code"}
                      </button>
                    </div>
                    <Input
                      type="text"
                      maxLength={6}
                      placeholder="Enter 6-digit OTP code"
                      value={resetOtp}
                      onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ""))}
                      className="text-center font-mono font-bold tracking-widest text-base h-10"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Sent to <span className="font-mono font-medium">{user?.email}</span>
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">New Password</Label>
                    <Input
                      type="password"
                      placeholder="8+ chars with upper, lower, number & symbol"
                      value={resetPw}
                      onChange={(e) => setResetPw(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Confirm New Password</Label>
                    <Input
                      type="password"
                      placeholder="Repeat new password"
                      value={resetConfirm}
                      onChange={(e) => setResetConfirm(e.target.value)}
                    />
                  </div>

                  <Button onClick={handleResetPasswordWithOtp} disabled={resettingPw || sendingResetOtp || (!resetToken && !resetOtp.trim()) || !resetPw}>
                    {resettingPw ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Setting Password…</> : "Reset & Save Password"}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* ── Company Information (read-only) ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />Company Information
                {loadingCompany && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground ml-auto" />}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Company ID — always visible */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Company ID</Label>
                  {copied && (
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 animate-in fade-in slide-in-from-right-1 duration-200">
                      <Check className="h-3 w-3 stroke-[3]" /> Copied!
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={companyInfo?.company_id || "—"}
                    disabled
                    className={cn(
                      "font-mono text-sm opacity-80 flex-1 transition-all",
                      copied && "border-emerald-500 ring-1 ring-emerald-500/30"
                    )}
                  />
                  {companyInfo?.company_id && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={copyCompanyId}
                      className={cn(
                        "transition-all duration-200 shrink-0",
                        copied && "border-emerald-500 bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:border-emerald-600 dark:text-emerald-300"
                      )}
                      title="Copy Company ID"
                    >
                      {copied ? (
                        <Check className="h-4 w-4 text-emerald-600 animate-in zoom-in-75 duration-200" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">Share this ID with new employees to join your company</p>
              </div>

              <Separator />

              {/* Company Name */}
              <div className="space-y-2">
                <Label>Company Name</Label>
                <Input
                  value={companyInfo?.name || ""}
                  disabled
                  className="opacity-80"
                  placeholder="Not set by owner yet"
                />
              </div>

              {/* Address */}
              <div className="space-y-2">
                <Label>Address</Label>
                <Input
                  value={companyInfo?.address || ""}
                  disabled
                  className="opacity-80"
                  placeholder="Not set by owner yet"
                />
              </div>

              {/* Phone */}
              <div className="space-y-2">
                <Label>Company Phone</Label>
                <Input
                  value={companyInfo?.phone || ""}
                  disabled
                  className="opacity-80"
                  placeholder="Not set by owner yet"
                />
              </div>

              {/* Contact Email */}
              <div className="space-y-2">
                <Label>Contact Email</Label>
                <Input
                  value={companyInfo?.contact_email || ""}
                  disabled
                  className="opacity-80"
                  placeholder="Not set by owner yet"
                />
              </div>

              <p className="text-xs text-muted-foreground pt-1">
                Contact your owner/admin to update company information.
              </p>
            </CardContent>
          </Card>

          {/* ── AI Assistant Visibility ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-violet-500" />
                SmartERP AI Assistant
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium">Show Floating AI Assistant</p>
                <p className="text-xs text-muted-foreground">
                  Turn off to hide the floating AI robot. When hidden, a compact side tab remains on the right edge to reopen it anytime.
                </p>
              </div>
              <Switch
                checked={isAiEnabled}
                onCheckedChange={setAiEnabled}
                aria-label="Toggle SmartERP AI Assistant"
              />
            </CardContent>
          </Card>

          {/* ── Active Sessions Management ── */}
          <ActiveSessionsCard />

          {/* ── Danger Zone: Personal Account Deletion ── */}
          <DangerZoneAccountDeletion
            portalType="staff"
            userRole={user?.role || "employee"}
            userEmail={user?.email}
          />

        </div>
      </div>
    </EmployeeLayout>
  )
}
