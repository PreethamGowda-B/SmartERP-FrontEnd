"use client"

import React, { useEffect, useState, useCallback } from "react"
import {
  Ticket,
  Plus,
  Trash2,
  Copy,
  Check,
  Sparkles,
  RefreshCw,
  Power,
} from "lucide-react"
import { AdminLayout } from "@/components/admin-layout"
import { apiClient } from "@/lib/apiClient"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"

interface Coupon {
  code: string
  discountType: "percent" | "fixed"
  discountValue: number
  applicablePlanId: number | null
  maxUses: number | null
  usedCount: number
  expiresAt: string | null
  isActive: boolean
  description?: string
  createdAt?: string
}

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const [code, setCode] = useState("")
  const [discountType, setDiscountType] = useState<"percent" | "fixed">("percent")
  const [discountValue, setDiscountValue] = useState("25")
  const [applicablePlanId, setApplicablePlanId] = useState<string>("")
  const [maxUses, setMaxUses] = useState("")
  const [expiresAt, setExpiresAt] = useState("")
  const [description, setDescription] = useState("")

  const fetchCoupons = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiClient<{ success?: boolean; coupons?: Coupon[] }>("/api/admin/coupons")
      setCoupons(res?.coupons || [])
    } catch (err: any) {
      toast.error(err?.message || "Failed to load coupons")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchCoupons()
  }, [fetchCoupons])

  const generateRandomCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    let suffix = ""
    for (let i = 0; i < 6; i++) suffix += chars[Math.floor(Math.random() * chars.length)]
    setCode(`SMR-${suffix}`)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)
    try {
      const res = await apiClient<{ success?: boolean; coupon?: Coupon }>("/api/admin/coupons", {
        method: "POST",
        body: JSON.stringify({
          code: code.trim() || undefined,
          discountType,
          discountValue: Number(discountValue),
          applicablePlanId: applicablePlanId ? Number(applicablePlanId) : null,
          maxUses: maxUses ? Number(maxUses) : null,
          expiresAt: expiresAt || null,
          description: description.trim(),
        }),
      })
      if (res?.coupon) {
        setCoupons((prev) => [res.coupon!, ...prev])
        toast.success(`Coupon ${res.coupon.code} created`)
        setCode("")
        setDescription("")
        setMaxUses("")
        setExpiresAt("")
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to create coupon")
    } finally {
      setCreating(false)
    }
  }

  const handleToggle = async (c: Coupon) => {
    try {
      const res = await apiClient<{ coupon?: Coupon }>(`/api/admin/coupons/${encodeURIComponent(c.code)}/toggle`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !c.isActive }),
      })
      if (res?.coupon) {
        setCoupons((prev) => prev.map((x) => (x.code === c.code ? res.coupon! : x)))
        toast.success(`${c.code} ${res.coupon.isActive ? "activated" : "paused"}`)
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to update coupon")
    }
  }

  const handleDelete = async (couponCode: string) => {
    try {
      await apiClient(`/api/admin/coupons/${encodeURIComponent(couponCode)}`, { method: "DELETE" })
      setCoupons((prev) => prev.filter((x) => x.code !== couponCode))
      toast.success(`Coupon ${couponCode} deleted`)
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete coupon")
    }
  }

  const copyCode = (val: string) => {
    navigator.clipboard.writeText(val)
    setCopiedCode(val)
    setTimeout(() => setCopiedCode(null), 1500)
    toast.success(`Copied ${val}`)
  }

  return (
    <AdminLayout>
      <div className="space-y-6 font-sans pb-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Promo Coupon Generator
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
              Create and manage discount coupon codes for Professional and Enterprise plan purchases.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchCoupons} disabled={loading} className="h-9 rounded-xl text-xs gap-1.5 self-start">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {/* Create Coupon Card */}
        <form onSubmit={handleCreate} className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Ticket className="h-4 w-4 text-indigo-600" />
              Generate New Coupon Code
            </h2>
            <Button type="button" variant="outline" size="sm" onClick={generateRandomCode} className="h-8 text-xs gap-1.5 rounded-lg">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              Auto-Generate Code
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Coupon Code (leave blank to auto-generate)</Label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. PILOT50"
                className="h-9 rounded-xl text-xs font-mono uppercase"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Discount Type</Label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as "percent" | "fixed")}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
              >
                <option value="percent">Percentage (% off)</option>
                <option value="fixed">Fixed Amount (₹ off)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Discount Value ({discountType === "percent" ? "%" : "₹"})</Label>
              <Input
                type="number"
                min={1}
                max={discountType === "percent" ? 99 : 100000}
                required
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="h-9 rounded-xl text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Applicable Plan</Label>
              <select
                value={applicablePlanId}
                onChange={(e) => setApplicablePlanId(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
              >
                <option value="">All Paid Plans (Pro &amp; Enterprise)</option>
                <option value="2">Professional Only</option>
                <option value="3">Enterprise Only</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Max Redemptions (optional)</Label>
              <Input
                type="number"
                min={1}
                placeholder="Unlimited"
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                className="h-9 rounded-xl text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Expiry Date (optional)</Label>
              <Input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="h-9 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1 space-y-1.5">
              <Label className="text-xs font-semibold">Description / Note (optional)</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Early pilot customer discount"
                className="h-9 rounded-xl text-xs"
              />
            </div>
            <Button type="submit" disabled={creating} className="h-9 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold gap-1.5">
              <Plus className="h-4 w-4" />
              {creating ? "Creating..." : "Create Coupon"}
            </Button>
          </div>
        </form>

        {/* Coupons Table */}
        <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 pl-6">Code</th>
                  <th className="py-3.5">Discount</th>
                  <th className="py-3.5">Plan Scope</th>
                  <th className="py-3.5">Usage</th>
                  <th className="py-3.5">Expiry</th>
                  <th className="py-3.5">Status</th>
                  <th className="py-3.5 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={7} className="py-8 text-center text-slate-400">Loading coupons...</td></tr>
                ) : coupons.length === 0 ? (
                  <tr><td colSpan={7} className="py-10 text-center text-slate-400">No coupons generated yet. Create one above to share with pilot companies.</td></tr>
                ) : (
                  coupons.map((c) => (
                    <tr key={c.code} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pl-6">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                            {c.code}
                          </span>
                          <button type="button" onClick={() => copyCode(c.code)} className="text-slate-400 hover:text-slate-700" title="Copy code">
                            {copiedCode === c.code ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                        {c.description && <p className="text-[11px] text-slate-400 mt-0.5">{c.description}</p>}
                      </td>
                      <td className="py-3.5 font-bold text-slate-800">
                        {c.discountType === "percent" ? `${c.discountValue}% OFF` : `₹${Number(c.discountValue).toLocaleString("en-IN")} OFF`}
                      </td>
                      <td className="py-3.5 text-slate-600">
                        {c.applicablePlanId === 2 ? "Professional" : c.applicablePlanId === 3 ? "Enterprise" : "All Paid Plans"}
                      </td>
                      <td className="py-3.5 font-mono">
                        {c.usedCount || 0} / {c.maxUses ?? "∞"}
                      </td>
                      <td className="py-3.5 text-slate-500">
                        {c.expiresAt ? new Date(c.expiresAt).toLocaleDateString("en-IN") : "No expiry"}
                      </td>
                      <td className="py-3.5">
                        <Badge className={c.isActive ? "bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]" : "bg-slate-100 text-slate-600 border-slate-200 text-[10px]"}>
                          {c.isActive ? "Active" : "Paused"}
                        </Badge>
                      </td>
                      <td className="py-3.5 pr-6 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => handleToggle(c)} className="h-8 px-2 text-xs gap-1">
                            <Power className="h-3.5 w-3.5" />
                            {c.isActive ? "Pause" : "Activate"}
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(c.code)} className="h-8 w-8 text-rose-600 hover:bg-rose-50" title="Delete coupon">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}
