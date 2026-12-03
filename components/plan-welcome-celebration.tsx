"use client"

import { useEffect, useState, useCallback, useRef, Suspense } from "react"
import { motion, AnimatePresence } from "framer-motion"
import confetti from "canvas-confetti"
import {
  CheckCircle2,
  Sparkles,
  Download,
  ArrowRight,
  Receipt,
  ShieldCheck,
  Ticket,
  Crown,
} from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useSubscription } from "@/contexts/subscription-context"

export interface SubscriptionInvoiceData {
  invoiceNumber: string
  companyName?: string | null
  ownerName?: string | null
  ownerEmail?: string | null
  planName: string
  billingCycle: string
  originalAmount: number
  discountAmount?: number
  amountPaid: number
  couponCode?: string | null
  paymentId?: string | null
  orderId?: string | null
  paidAt?: string | null
  expiryDate?: string | null
}

interface CelebrationPayload {
  plan: {
    id: number
    name: string
    features?: Record<string, boolean>
    employee_limit?: number | null
  }
  invoice: SubscriptionInvoiceData
  billingCycle: string
  timestamp: number
}

const FEATURE_LABELS: Record<string, string> = {
  payroll: "Payroll & Salary Pre-Run Audit",
  messages: "Team & Customer Messaging",
  ai_assistant: "SmartERP AI Assistant & Copilot",
  basic_reports: "Operational Reports",
  export_reports: "CSV / PDF Report Exports",
  advanced_reports: "Advanced Analytics & Forecasting",
  inventory_images: "Inventory Image Uploads",
  location_tracking: "Live Technician GPS Tracking",
  ar_collections: "AR Collections & Reminders",
  inventory_forecasts: "Smart Inventory Forecasts",
}

function escapeHtml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

export function printSubscriptionInvoice(inv: SubscriptionInvoiceData) {
  if (typeof window === "undefined") return
  const paidDate = inv.paidAt ? new Date(inv.paidAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : new Date().toLocaleDateString("en-IN")
  const validUntil = inv.expiryDate ? new Date(inv.expiryDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "Active Billing Cycle"
  const original = Number(inv.originalAmount || inv.amountPaid || 0)
  const discount = Number(inv.discountAmount || 0)
  const paid = Number(inv.amountPaid || 0)

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Subscription Invoice ${escapeHtml(inv.invoiceNumber)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0; padding: 36px; background: #f8fafc; }
    .sheet { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; box-shadow: 0 10px 30px rgba(15,23,42,0.06); }
    .top { background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #fff; padding: 28px 32px; display: flex; justify-content: space-between; align-items: center; }
    .brand { font-size: 22px; font-weight: 800; letter-spacing: -0.02em; }
    .tag { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.9; margin-top: 4px; }
    .inv-num { text-align: right; }
    .inv-num strong { display: block; font-size: 15px; }
    .inv-num span { font-size: 12px; opacity: 0.85; }
    .body { padding: 32px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 28px; font-size: 13px; }
    .label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.05em; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 13px; }
    th { text-align: left; padding: 10px 12px; background: #f1f5f9; color: #475569; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; }
    td { padding: 12px; border-bottom: 1px solid #e2e8f0; }
    .right { text-align: right; }
    .totals { margin-left: auto; width: 280px; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; padding: 6px 0; }
    .totals .grand { border-top: 2px solid #0f172a; margin-top: 8px; padding-top: 10px; font-size: 16px; font-weight: 800; color: #4f46e5; }
    .meta { margin-top: 24px; padding: 14px 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; font-size: 12px; color: #475569; }
    @media print { body { background: #fff; padding: 0; } .sheet { box-shadow: none; border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div>
        <div class="brand">SmartERP</div>
        <div class="tag">Subscription Tax Receipt &amp; Tax Invoice</div>
      </div>
      <div class="inv-num">
        <strong>${escapeHtml(inv.invoiceNumber)}</strong>
        <span>Paid on ${escapeHtml(paidDate)}</span>
      </div>
    </div>
    <div class="body">
      <div class="grid">
        <div>
          <div class="label">Billed To</div>
          <div><strong>${escapeHtml(inv.companyName || "SmartERP Workspace")}</strong></div>
          <div>${escapeHtml(inv.ownerName || "Account Owner")}</div>
          <div>${escapeHtml(inv.ownerEmail || "")}</div>
        </div>
        <div>
          <div class="label">Payment Details</div>
          <div>Status: <strong style="color:#059669">PAID</strong></div>
          <div>Valid Until: <strong>${escapeHtml(validUntil)}</strong></div>
          <div>Payment ID: <span style="font-family:monospace">${escapeHtml(inv.paymentId || "Verified")}</span></div>
        </div>
      </div>
      <table>
        <thead>
          <tr><th>Description</th><th>Billing Cycle</th><th class="right">Amount</th></tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>SmartERP ${escapeHtml(inv.planName)} Plan Subscription</strong></td>
            <td style="text-transform:capitalize">${escapeHtml(inv.billingCycle)}</td>
            <td class="right">₹${original.toLocaleString("en-IN")}</td>
          </tr>
          ${discount > 0 ? `<tr><td>Promo Coupon Applied (${escapeHtml(inv.couponCode || "DISCOUNT")})</td><td>Discount</td><td class="right" style="color:#059669">-₹${discount.toLocaleString("en-IN")}</td></tr>` : ""}
        </tbody>
      </table>
      <div class="totals">
        <div><span>Subtotal</span><span>₹${original.toLocaleString("en-IN")}</span></div>
        ${discount > 0 ? `<div style="color:#059669"><span>Coupon Savings</span><span>-₹${discount.toLocaleString("en-IN")}</span></div>` : ""}
        <div class="grand"><span>Total Paid</span><span>₹${paid.toLocaleString("en-IN")} INR</span></div>
      </div>
      <div class="meta">
        Order Reference: <span style="font-family:monospace">${escapeHtml(inv.orderId || "N/A")}</span><br/>
        This is a system-generated subscription receipt from SmartERP (Prozync Innovations).
      </div>
    </div>
  </div>
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 250); };</script>
</body>
</html>`

  const win = window.open("", "_blank", "width=820,height=900")
  if (win) {
    win.document.open()
    win.document.write(html)
    win.document.close()
  }
}

function PlanWelcomeCelebrationInner() {
  const [payload, setPayload] = useState<CelebrationPayload | null>(null)
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()
  const { refreshSubscription } = useSubscription()
  const confettiFiredRef = useRef(false)

  const fireCelebrationConfetti = useCallback(() => {
    if (confettiFiredRef.current) return
    confettiFiredRef.current = true
    try {
      const colors = ["#4f46e5", "#7c3aed", "#10b981", "#f59e0b", "#ec4899", "#3b82f6"]
      confetti({ particleCount: 95, angle: 60, spread: 75, origin: { x: 0, y: 0.65 }, colors, startVelocity: 48, zIndex: 9999 })
      confetti({ particleCount: 95, angle: 120, spread: 75, origin: { x: 1, y: 0.65 }, colors, startVelocity: 48, zIndex: 9999 })
      setTimeout(() => {
        confetti({ particleCount: 140, spread: 115, origin: { x: 0.5, y: 0.35 }, colors, scalar: 1.15, startVelocity: 40, zIndex: 9999 })
      }, 450)
      setTimeout(() => {
        confetti({ particleCount: 90, spread: 145, origin: { x: 0.5, y: 0.5 }, colors: ["#f59e0b", "#fbbf24", "#ffffff", "#4f46e5"], scalar: 1.25, zIndex: 9999 })
      }, 1100)
    } catch {}
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    const raw = sessionStorage.getItem("smarterp_plan_celebration")
    const upgradedParam = searchParams?.get("upgraded")
    if (!raw && upgradedParam !== "1") return

    if (raw) {
      try {
        const parsed = JSON.parse(raw) as CelebrationPayload
        if (parsed?.plan?.name) {
          setPayload(parsed)
          setOpen(true)
          fireCelebrationConfetti()
          refreshSubscription(true)
        }
      } catch {}
    }
  }, [searchParams, fireCelebrationConfetti, refreshSubscription])

  const handleClose = () => {
    setOpen(false)
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("smarterp_plan_celebration")
    }
    if (searchParams?.get("upgraded") === "1") {
      router.replace("/owner")
    }
  }

  if (!open || !payload) return null

  const unlockedFeatures = Object.entries(payload.plan.features || {})
    .filter(([, enabled]) => enabled === true)
    .map(([key]) => FEATURE_LABELS[key] || key.replace(/_/g, " "))

  const inv = payload.invoice

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) handleClose() }}>
      <DialogContent className="sm:max-w-2xl p-0 overflow-hidden border-0 shadow-2xl bg-white dark:bg-zinc-950">
        <div className="sr-only">
          <DialogTitle>Welcome to SmartERP {payload.plan.name}</DialogTitle>
          <DialogDescription>Your paid subscription is active with unlocked plan benefits and invoice.</DialogDescription>
        </div>

        {/* Hero Banner */}
        <div className="relative px-6 py-7 sm:px-8 bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white overflow-hidden">
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <Badge className="bg-white/20 text-white border-white/30 backdrop-blur-sm text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5">
                <Crown className="h-3.5 w-3.5 mr-1.5 inline" />
                {payload.plan.name} Plan Unlocked
              </Badge>
              <motion.h2
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-2xl sm:text-3xl font-extrabold tracking-tight"
              >
                Welcome to SmartERP {payload.plan.name}!
              </motion.h2>
              <p className="text-xs sm:text-sm text-indigo-100 max-w-lg">
                Your payment has been confirmed and your workspace is immediately upgraded with full access to your new capabilities.
              </p>
            </div>
            <motion.div
              initial={{ scale: 0.7, rotate: -10 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 18 }}
              className="h-14 w-14 rounded-2xl bg-white/20 border border-white/30 backdrop-blur-md flex items-center justify-center shrink-0 shadow-xl"
            >
              <Sparkles className="h-7 w-7 text-amber-200" />
            </motion.div>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6 max-h-[68vh] overflow-y-auto">
          {/* Unlocked Benefits */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Benefits Now Active For Your Team
              </h3>
              <span className="text-[11px] font-semibold text-indigo-600">
                {payload.plan.employee_limit == null ? "Unlimited employee seats" : `Up to ${payload.plan.employee_limit} employee seats`}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {unlockedFeatures.map((label, idx) => (
                <motion.div
                  key={label}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 * Math.min(idx, 8) }}
                  className="flex items-center gap-2 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50 px-3 py-2 text-xs font-medium"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  <span className="truncate">{label}</span>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Subscription Invoice Summary */}
          {inv && (
            <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/60 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-zinc-800 pb-3">
                <div className="flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-indigo-600" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Subscription Invoice
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-indigo-600">{inv.invoiceNumber}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-[10px] uppercase text-slate-400 font-semibold">Plan & Cycle</p>
                  <p className="font-bold capitalize text-slate-900 dark:text-white">{inv.planName} · {inv.billingCycle}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-slate-400 font-semibold">Amount Paid</p>
                  <p className="font-bold text-emerald-600">₹{Number(inv.amountPaid || 0).toLocaleString("en-IN")}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-slate-400 font-semibold">Payment ID</p>
                  <p className="font-mono text-[11px] truncate text-slate-700 dark:text-slate-300">{inv.paymentId || "Verified"}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-slate-400 font-semibold">Valid Until</p>
                  <p className="font-semibold text-slate-700 dark:text-slate-300">
                    {inv.expiryDate ? new Date(inv.expiryDate).toLocaleDateString("en-IN") : "Active"}
                  </p>
                </div>
              </div>

              {inv.couponCode && Number(inv.discountAmount || 0) > 0 && (
                <div className="flex items-center gap-2 text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                  <Ticket className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Coupon <strong>{inv.couponCode}</strong> applied — saved <strong>₹{Number(inv.discountAmount).toLocaleString("en-IN")}</strong> off ₹{Number(inv.originalAmount).toLocaleString("en-IN")}.
                  </span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => printSubscriptionInvoice(inv)}
                  className="sm:w-1/2 h-10 rounded-xl text-xs font-semibold gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download / Print Invoice
                </Button>
                <Button
                  type="button"
                  onClick={handleClose}
                  className="sm:w-1/2 h-10 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5"
                >
                  Explore Dashboard
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function PlanWelcomeCelebration() {
  return (
    <Suspense fallback={null}>
      <PlanWelcomeCelebrationInner />
    </Suspense>
  )
}
