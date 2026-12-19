"use client"
import { getApiOrigin } from "@/lib/api-environment.mjs";

import { useState, useEffect, useCallback, useRef, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAuth } from "@/contexts/auth-context"
import { Building2, User, Bell, Shield, Globe, SettingsIcon, Copy, Check, Users, Loader2, Eye, EyeOff, Sparkles, Download, Database, CreditCard, Headset } from "lucide-react"
import { cn } from "@/lib/utils"
import { OwnerLayout } from "@/components/owner-layout"
import { DangerZoneAccountDeletion } from "@/components/danger-zone-account-deletion"
import { ActiveSessionsCard } from "@/components/auth/ActiveSessionsCard"
import { AvatarUploadControl } from "@/components/ui/avatar-upload-control"
import { useAiVisibility } from "@/hooks/use-ai-visibility"
import { BillingView } from "@/components/billing-view"
import { SupportView } from "@/components/support-view"
import Link from "next/link"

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

function SettingsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get("tab")
  const [activeTab, setActiveTab] = useState("profile")

  useEffect(() => {
    if (tabParam === "billing" || tabParam === "plans") {
      setActiveTab("billing")
    } else if (tabParam === "support") {
      setActiveTab("support")
    } else if (tabParam === "profile" || tabParam === "settings") {
      setActiveTab("profile")
    }
  }, [tabParam])

  const handleTabChange = (val: string) => {
    setActiveTab(val)
    router.replace(`/owner/settings?tab=${val}`, { scroll: false })
  }

  const { user } = useAuth()
  const { toast } = useToast()
  const { isAiEnabled, setAiEnabled } = useAiVisibility()

  // ── Profile ──────────────────────────────────────────────────────────────
  const [profile, setProfile] = useState({ name: user?.name || "", phone: "", avatar_url: null as string | null })
  const [savingProfile, setSavingProfile] = useState(false)

  // ── Company ───────────────────────────────────────────────────────────────
  const [company, setCompany] = useState({
    name: "",
    legal_name: "",
    address: "",
    phone: "",
    contact_email: "",
    website: "",
    company_id: "",
    gstin: "",
    pan: "",
    cin: "",
    logo_url: "",
    bank_name: "",
    account_number: "",
    ifsc_code: "",
    upi_id: "",
    authorized_signatory_name: "",
    stamp_url: "",
    terms_and_conditions: "",
    default_notes: "",
  })
  const [bizSettings, setBizSettings] = useState({
    autoApproval: false, overtimeAlerts: true, budgetAlerts: true,
    defaultHourlyRate: "25", overtimeMultiplier: "1.5",
  })
  const [savingCompany, setSavingCompany] = useState(false)

  // Pre-fill company_id from localStorage on client mount (set at signup/previous load)
  useEffect(() => {
    const stored = localStorage.getItem("company_code")
    if (stored) {
      setCompany((prev) => ({ ...prev, company_id: prev.company_id || stored }))
    }
  }, [])

  // ── Notifications ─────────────────────────────────────────────────────────
  const [notifPrefs, setNotifPrefs] = useState({
    email: true, push: true, whatsapp: false, sms: false, safety: true, budget: true,
  })
  const [savingNotif, setSavingNotif] = useState(false)

  // ── Password ──────────────────────────────────────────────────────────────
  const [passwords, setPasswords] = useState({ current: "", newPw: "", confirm: "" })
  const [showPw, setShowPw] = useState(false)
  const [savingPw, setSavingPw] = useState(false)
  const [securityTab, setSecurityTab] = useState<"current" | "otp">("current")
  const [resetOtp, setResetOtp] = useState("")
  const [resetToken, setResetToken] = useState("")
  const [resetPw, setResetPw] = useState("")
  const [resetConfirm, setResetConfirm] = useState("")
  const [resetOtpSent, setResetOtpSent] = useState(false)
  const [sendingResetOtp, setSendingResetOtp] = useState(false)
  const [resettingPw, setResettingPw] = useState(false)
  const [passwordSuccessMessage, setPasswordSuccessMessage] = useState("")
  const resetSubmitLock = useRef(false)

  // ── Invite / Company ID ───────────────────────────────────────────────────
  const [inviteLink, setInviteLink] = useState("")
  const [loadingInvite, setLoadingInvite] = useState(false)
  const [exportingBackup, setExportingBackup] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const handleDownloadBackup = async () => {
    setExportingBackup(true)
    try {
      const token = getAuthToken()
      const res = await fetch(`${API}/api/export/company-backup`, {
        headers: { Authorization: token ? `Bearer ${token}` : "" }
      })
      if (!res.ok) throw new Error("Failed to generate backup archive.")
      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `SmartERP_Full_Backup_${company.company_id || 'COMPANY'}_${new Date().toISOString().split('T')[0]}.zip`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      toast({ title: "Backup Complete 🎉", description: "All company tables, CSVs, and metadata downloaded successfully." })
    } catch (err: any) {
      toast({ title: "Export Error", description: err.message || "Failed to download backup.", variant: "destructive" })
    } finally {
      setExportingBackup(false)
    }
  }

  // ── Load profile + company on mount ──────────────────────────────────────
  const loadData = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([
        apiClient("/api/settings/profile"),
        apiClient("/api/settings/company"),
      ])

      if (p) {
        setProfile({ name: p.name || "", phone: p.phone || "", avatar_url: p.avatar_url || null })
        if (p.notification_prefs && Object.keys(p.notification_prefs).length) {
          setNotifPrefs((prev) => ({ ...prev, ...p.notification_prefs }))
        }
      }

      if (c) {
        const cid = c.company_id || ""
        const companyName = c.legal_name || c.name || ""
        if (companyName) {
          localStorage.setItem("company_info", JSON.stringify(c))
          localStorage.setItem("smarterp-company-profile", JSON.stringify(c))
          localStorage.setItem("company_name", companyName)
        }
        setCompany({
          name: c.name || "",
          legal_name: c.legal_name || c.name || "",
          address: c.address || "",
          phone: c.phone || "",
          contact_email: c.contact_email || "",
          website: c.website || "",
          company_id: cid,
          gstin: c.gstin || "",
          pan: c.pan || "",
          cin: c.cin || "",
          logo_url: c.logo_url || "",
          bank_name: c.bank_name || "",
          account_number: c.account_number || "",
          ifsc_code: c.ifsc_code || "",
          upi_id: c.upi_id || "",
          authorized_signatory_name: c.authorized_signatory_name || "",
          stamp_url: c.stamp_url || "",
          terms_and_conditions: c.terms_and_conditions || "",
          default_notes: c.default_notes || "",
        })
        // Persist for future loads
        if (cid) localStorage.setItem("company_code", cid)
        if (c.settings && Object.keys(c.settings).length) {
          setBizSettings((prev) => ({ ...prev, ...c.settings }))
        }
      } else {
        // API failed — keep whatever is already in state (pre-filled from localStorage)
        const fallback = localStorage.getItem("company_code")
        if (fallback) setCompany((prev) => ({ ...prev, company_id: prev.company_id || fallback }))
      }
    } catch (e) {
      logger.error("Settings load error:", e)
    }
  }, [])

  useEffect(() => { if (user?.role === "owner") loadData() }, [user?.role, loadData])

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

  const handleUpdateCompany = async () => {
    if (!company.name?.trim()) {
      return toast({ title: "Company name required", description: "Please enter a company name before saving.", variant: "destructive" })
    }
    setSavingCompany(true)
    try {
      const data = await apiClient("/api/settings/company", {
        method: "PUT",
        body: JSON.stringify({ ...company, settings: bizSettings }),
      })
      // Update local state with what the server returned (includes short company_id)
      if (data && data.company) {
        setCompany((prev) => ({
          ...prev,
          name: data.company.name || prev.name,
          company_id: data.company.company_id || prev.company_id,
        }))
        if (data.company.company_id) localStorage.setItem("company_code", data.company.company_id)
      }
      toast({
        title: "✅ Company information updated!",
        description: "Your changes are now visible to employees.",
      })
    } catch (e: any) {
      toast({ title: "Update failed", description: e.message || "Failed to update company", variant: "destructive" })
    } finally { setSavingCompany(false) }
  }

  const handleSaveNotifPrefs = async (newPrefs: typeof notifPrefs) => {
    setSavingNotif(true)
    try {
      await apiClient("/api/settings/notification-prefs", {
        method: "PUT",
        body: JSON.stringify(newPrefs),
      })
    } catch (e) { /* silent */ } finally { setSavingNotif(false) }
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

      setPasswordSuccessMessage("Your password was changed successfully. You can use the new password the next time you sign in.")
      toast({ title: "Password changed", description: "Your new password is ready to use." })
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
      setPasswordSuccessMessage("Your password was changed successfully.")
      toast({ title: "Password changed", description: "Your password has been updated." })
      setPasswords({ current: "", newPw: "", confirm: "" })
    } catch (e: any) {
      toast({ title: "Error", description: e.message || "Failed to change password", variant: "destructive" })
    } finally { setSavingPw(false) }
  }

  const handleGenerateInviteLink = async () => {
    setLoadingInvite(true)
    try {
      const data = await apiClient("/api/auth/company/generate-invite", {
        method: "POST",
      })
      if (data && data.invite_link) {
        setInviteLink(data.invite_link)
        toast({ title: "Invite link generated" })
      }
    } catch (e) {
      toast({ title: "Error", description: "Failed to generate invite link", variant: "destructive" })
    } finally { setLoadingInvite(false) }
  }

  const copyToClipboard = (text: string, label: string, key?: string) => {
    if (!text) return
    navigator.clipboard.writeText(text)
    if (key) {
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(null), 2500)
    }
    toast({ title: "Copied!", description: `${label} copied to clipboard` })
  }

  return (
    <OwnerLayout>
      <div className="p-4 md:p-6 space-y-6">
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight bg-linear-to-r from-primary to-primary/70 bg-clip-text text-transparent">
                Settings & Account Hub
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                Manage organization profile, subscription tier, billing, and dedicated support.
              </p>
            </div>

            <TabsList className="grid grid-cols-3 w-full sm:w-auto h-11 p-1 bg-card rounded-2xl border border-border/70 shadow-xs">
              <TabsTrigger value="profile" className="flex items-center gap-1.5 text-xs font-semibold rounded-xl data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xs transition-all">
                <SettingsIcon className="h-3.5 w-3.5" />
                <span>Company & Profile</span>
              </TabsTrigger>
              <TabsTrigger value="billing" className="flex items-center gap-1.5 text-xs font-semibold rounded-xl data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xs transition-all">
                <CreditCard className="h-3.5 w-3.5" />
                <span>Plan & Billing</span>
              </TabsTrigger>
              <TabsTrigger value="support" className="flex items-center gap-1.5 text-xs font-semibold rounded-xl data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xs transition-all">
                <Headset className="h-3.5 w-3.5" />
                <span>Priority Support</span>
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Sub-Tab 1: Profile & Settings */}
          <TabsContent value="profile" className="space-y-6 mt-0">
            <div className="flex items-center justify-between pb-2">
              <h2 className="text-lg font-bold">General Business Settings</h2>
              <Button
                onClick={() => handleTabChange("billing")}
                className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white border-0 shadow-sm text-xs h-8 px-3"
              >
                <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                Manage Plan
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* ── Company Information ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Building2 className="h-5 w-5" />Company Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Company Trade / Display Name</Label>
                <Input value={company.name} onChange={(e) => setCompany((p) => ({ ...p, name: e.target.value }))} placeholder="Your Company Name" />
              </div>
              <div className="space-y-2">
                <Label>Legal Business Name (For Invoices)</Label>
                <Input value={company.legal_name} onChange={(e) => setCompany((p) => ({ ...p, legal_name: e.target.value }))} placeholder="e.g. Acme Innovations Pvt Ltd" />
              </div>
              <div className="space-y-2">
                <Label>Company Logo Image URL</Label>
                <Input value={company.logo_url} onChange={(e) => setCompany((p) => ({ ...p, logo_url: e.target.value }))} placeholder="https://example.com/logo.png" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>GSTIN Number</Label>
                  <Input value={company.gstin} onChange={(e) => setCompany((p) => ({ ...p, gstin: e.target.value }))} placeholder="27AAAAA0000A1Z5" className="font-mono uppercase" />
                </div>
                <div className="space-y-2">
                  <Label>PAN Number</Label>
                  <Input value={company.pan} onChange={(e) => setCompany((p) => ({ ...p, pan: e.target.value }))} placeholder="AAAAA0000A" className="font-mono uppercase" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Business Address</Label>
                <Textarea value={company.address} onChange={(e) => setCompany((p) => ({ ...p, address: e.target.value }))} placeholder="123 Main St, City, State, Country, Pincode" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input value={company.phone} onChange={(e) => setCompany((p) => ({ ...p, phone: e.target.value }))} placeholder="+91 99999 99999" />
                </div>
                <div className="space-y-2">
                  <Label>Contact Email</Label>
                  <Input type="email" value={company.contact_email} onChange={(e) => setCompany((p) => ({ ...p, contact_email: e.target.value }))} placeholder="info@company.com" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Website</Label>
                <Input value={company.website} onChange={(e) => setCompany((p) => ({ ...p, website: e.target.value }))} placeholder="https://www.company.com" />
              </div>
              <Separator />
              <div className="space-y-2 font-bold text-sm text-foreground">Bank & UPI Payment Details (For Invoice Printing)</div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Bank Name</Label>
                  <Input value={company.bank_name} onChange={(e) => setCompany((p) => ({ ...p, bank_name: e.target.value }))} placeholder="HDFC Bank / ICICI Bank" />
                </div>
                <div className="space-y-2">
                  <Label>Account Number</Label>
                  <Input value={company.account_number} onChange={(e) => setCompany((p) => ({ ...p, account_number: e.target.value }))} placeholder="50100012345678" className="font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>IFSC Code</Label>
                  <Input value={company.ifsc_code} onChange={(e) => setCompany((p) => ({ ...p, ifsc_code: e.target.value }))} placeholder="HDFC0001234" className="font-mono uppercase" />
                </div>
                <div className="space-y-2">
                  <Label>UPI ID (Generates Dynamic QR Code)</Label>
                  <Input value={company.upi_id} onChange={(e) => setCompany((p) => ({ ...p, upi_id: e.target.value }))} placeholder="company@upi" className="font-mono" />
                </div>
              </div>
              <Separator />
              <div className="space-y-2 font-bold text-sm text-foreground">Signatory & Legal Terms</div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Authorized Signatory Name</Label>
                  <Input value={company.authorized_signatory_name} onChange={(e) => setCompany((p) => ({ ...p, authorized_signatory_name: e.target.value }))} placeholder="Managing Director / Owner" />
                </div>
                <div className="space-y-2">
                  <Label>Digital Stamp / Signature Image URL</Label>
                  <Input value={company.stamp_url} onChange={(e) => setCompany((p) => ({ ...p, stamp_url: e.target.value }))} placeholder="https://example.com/stamp.png" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Default Invoice Terms & Conditions</Label>
                <Textarea value={company.terms_and_conditions} onChange={(e) => setCompany((p) => ({ ...p, terms_and_conditions: e.target.value }))} placeholder="1. Payment due within 15 days..." />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Company ID (Permanent Code)</Label>
                  {copiedKey === "company_id_profile" && (
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 animate-in fade-in slide-in-from-right-1 duration-200">
                      <Check className="h-3 w-3 stroke-[3]" /> Copied!
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={company.company_id}
                    readOnly
                    placeholder="e.g. MYCO001"
                    className={cn(
                      "font-mono bg-muted opacity-80 cursor-not-allowed transition-all",
                      copiedKey === "company_id_profile" && "border-emerald-500 ring-1 ring-emerald-500/30"
                    )}
                  />
                  {company.company_id && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => copyToClipboard(company.company_id, "Company ID", "company_id_profile")}
                      className={cn(
                        "transition-all duration-200 shrink-0",
                        copiedKey === "company_id_profile" && "border-emerald-500 bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:border-emerald-600 dark:text-emerald-300"
                      )}
                      title="Copy Company ID"
                    >
                      {copiedKey === "company_id_profile" ? (
                        <Check className="h-4 w-4 text-emerald-600 animate-in zoom-in-75 duration-200" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-tight">
                  Company ID is permanent and cannot be changed.
                </p>
              </div>
              <Button onClick={handleUpdateCompany} disabled={savingCompany}>
                {savingCompany ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving…</> : "Save Company & Invoice Settings"}
              </Button>

            </CardContent>
          </Card>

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
                <Input value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" value={user?.email || ""} disabled className="opacity-60" />
                <p className="text-xs text-muted-foreground">Email cannot be changed</p>
              </div>
              <div className="space-y-2">
                <Label>Phone Number</Label>
                <Input value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} placeholder="+91 99999 99999" />
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Input value="Owner" disabled className="opacity-60" />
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
                <Bell className="h-5 w-5" />Notification Preferences
                {savingNotif && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground ml-auto" />}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {([
                { key: "email", label: "Email Notifications", desc: "Receive notifications via email", configured: true },
                { key: "push", label: "Push Notifications", desc: "In-app push notifications", configured: true },
                { key: "whatsapp", label: "WhatsApp Notifications", desc: "Job assignment, OTP, & status updates via Meta WhatsApp Cloud API", configured: false },
                { key: "sms", label: "SMS Notifications", desc: "Critical alerts via SMS", configured: true },
                { key: "safety", label: "Safety Alerts", desc: "Immediate safety incident alerts", configured: true },
                { key: "budget", label: "Budget Alerts", desc: "Project budget threshold alerts", configured: true },
              ] as const).map(({ key, label, desc, configured }, i, arr) => (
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

          {/* ── Business Settings ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><SettingsIcon className="h-5 w-5" />Business Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Auto-approve Material Requests</Label>
                  <p className="text-sm text-muted-foreground">Automatically approve small requests</p>
                </div>
                <Switch
                  checked={bizSettings.autoApproval}
                  onCheckedChange={(v) => setBizSettings((p) => ({ ...p, autoApproval: v }))}
                />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Overtime Alerts</Label>
                  <p className="text-sm text-muted-foreground">Alert when employees exceed hours</p>
                </div>
                <Switch
                  checked={bizSettings.overtimeAlerts}
                  onCheckedChange={(v) => setBizSettings((p) => ({ ...p, overtimeAlerts: v }))}
                />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Budget Threshold Alerts</Label>
                  <p className="text-sm text-muted-foreground">Alert at 80% of budget</p>
                </div>
                <Switch
                  checked={bizSettings.budgetAlerts}
                  onCheckedChange={(v) => setBizSettings((p) => ({ ...p, budgetAlerts: v }))}
                />
              </div>
              <Separator />
              <div className="space-y-2">
                <Label>Default Hourly Rate (₹)</Label>
                <Input
                  type="number"
                  value={bizSettings.defaultHourlyRate}
                  onChange={(e) => setBizSettings((p) => ({ ...p, defaultHourlyRate: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Overtime Multiplier</Label>
                <Select value={bizSettings.overtimeMultiplier} onValueChange={(v) => setBizSettings((p) => ({ ...p, overtimeMultiplier: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1.5">1.5×</SelectItem>
                    <SelectItem value="2.0">2.0×</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleUpdateCompany} disabled={savingCompany}>
                {savingCompany ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving…</> : "Save Business Settings"}
              </Button>
            </CardContent>
          </Card>

          {/* ── Security ── */}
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
                  <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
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
                  Reset via Email OTP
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

          {/* ── Company & Team Management ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" />Company & Team Management</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {company.company_id ? (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Company ID</Label>
                      {copiedKey === "company_id_team" && (
                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 animate-in fade-in slide-in-from-right-1 duration-200">
                          <Check className="h-3 w-3 stroke-[3]" /> Copied!
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Input
                        value={company.company_id}
                        readOnly
                        className={cn(
                          "font-mono text-lg font-semibold transition-all",
                          copiedKey === "company_id_team" && "border-emerald-500 ring-1 ring-emerald-500/30"
                        )}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => copyToClipboard(company.company_id, "Company ID", "company_id_team")}
                        className={cn(
                          "transition-all duration-200 shrink-0",
                          copiedKey === "company_id_team" && "border-emerald-500 bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:border-emerald-600 dark:text-emerald-300"
                        )}
                        title="Copy Company ID"
                      >
                        {copiedKey === "company_id_team" ? (
                          <Check className="h-4 w-4 text-emerald-600 animate-in zoom-in-75 duration-200" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                    <p className="text-sm text-muted-foreground">Share this ID with employees to join your company</p>
                  </div>
                  <Separator />
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Employee Invite Link</Label>
                      {copiedKey === "invite_link" && (
                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 animate-in fade-in slide-in-from-right-1 duration-200">
                          <Check className="h-3 w-3 stroke-[3]" /> Link copied!
                        </span>
                      )}
                    </div>
                    {inviteLink ? (
                      <div className="flex gap-2">
                        <Input
                          value={inviteLink}
                          readOnly
                          className={cn(
                            "text-sm transition-all",
                            copiedKey === "invite_link" && "border-emerald-500 ring-1 ring-emerald-500/30"
                          )}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => copyToClipboard(inviteLink, "Invite link", "invite_link")}
                          className={cn(
                            "transition-all duration-200 shrink-0",
                            copiedKey === "invite_link" && "border-emerald-500 bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:border-emerald-600 dark:text-emerald-300"
                          )}
                          title="Copy Invite Link"
                        >
                          {copiedKey === "invite_link" ? (
                            <Check className="h-4 w-4 text-emerald-600 animate-in zoom-in-75 duration-200" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    ) : (
                      <Button onClick={handleGenerateInviteLink} disabled={loadingInvite} className="w-full">
                        {loadingInvite ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Generating…</> : "Generate Invite Link"}
                      </Button>
                    )}
                    <p className="text-sm text-muted-foreground">Generate a shareable link for employees to join</p>
                  </div>
                </>
              ) : (
                <div className="py-4 text-center text-sm text-muted-foreground">
                  <p>Company ID not found.</p>
                  <p className="text-xs mt-1">If you just signed up, try refreshing the page.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* ── System Preferences ── */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Globe className="h-5 w-5" />System Preferences</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Timezone</Label>
                <Select defaultValue="IST">
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="IST">India Standard Time (IST)</SelectItem>
                    <SelectItem value="UTC">UTC</SelectItem>
                    <SelectItem value="EST">Eastern Time (EST)</SelectItem>
                    <SelectItem value="PST">Pacific Time (PST)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Currency</Label>
                <Select defaultValue="INR">
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INR">INR (₹)</SelectItem>
                    <SelectItem value="USD">USD ($)</SelectItem>
                    <SelectItem value="EUR">EUR (€)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Date Format</Label>
                <Select defaultValue="dd-mm-yyyy">
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dd-mm-yyyy">DD/MM/YYYY</SelectItem>
                    <SelectItem value="mm-dd-yyyy">MM/DD/YYYY</SelectItem>
                    <SelectItem value="yyyy-mm-dd">YYYY-MM-DD</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* ── Enterprise Data Backup & Portability ── */}
          <Card className="border-indigo-200 dark:border-indigo-900 bg-gradient-to-br from-indigo-50/40 via-white to-purple-50/30 dark:from-indigo-950/20 dark:to-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-indigo-950 dark:text-indigo-200">
                <Database className="h-5 w-5 text-indigo-600" />
                Data Portability & Full Backup
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-muted-foreground leading-relaxed">
                Download a complete, encrypted archive of all your business data (Jobs, Inventory Catalog, Machine Registry, Payroll, Attendance, and Invoices) packaged as organized CSV spreadsheets and JSON metadata.
              </p>
              <div className="pt-2">
                <Button
                  onClick={handleDownloadBackup}
                  disabled={exportingBackup}
                  className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs h-10 px-5 rounded-xl shadow-sm gap-2"
                >
                  {exportingBackup ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Compressing & Archiving Data...
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" />
                      Download Full Company Backup (.ZIP)
                    </>
                  )}
                </Button>
              </div>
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

          {/* ── Danger Zone: Permanent Account Deletion ── */}
          <DangerZoneAccountDeletion
            portalType="staff"
            userRole={user?.role || "owner"}
            userEmail={user?.email}
          />

            </div>
          </TabsContent>

          {/* Sub-Tab 2: Plan & Billing */}
          <TabsContent value="billing" className="mt-0">
            <BillingView />
          </TabsContent>

          {/* Sub-Tab 3: Priority Support */}
          <TabsContent value="support" className="mt-0">
            <SupportView />
          </TabsContent>
        </Tabs>
      </div>
    </OwnerLayout>
  )
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <OwnerLayout>
          <div className="p-6">
            <div className="h-8 w-48 bg-muted animate-pulse rounded-md mb-6" />
            <div className="h-64 bg-muted/40 animate-pulse rounded-xl" />
          </div>
        </OwnerLayout>
      }
    >
      <SettingsContent />
    </Suspense>
  )
}
