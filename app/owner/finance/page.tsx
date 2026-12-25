"use client"

import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { OwnerLayout } from "@/components/owner-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { apiClient } from "@/lib/apiClient"
import {
  DollarSign, FileText, CreditCard, Clock, TrendingUp, AlertCircle, CheckCircle2,
  ShieldCheck, ArrowRight, Loader2, RefreshCw
} from "lucide-react"

export default function FinanceDashboardPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [summary, setSummary] = useState<any | null>(null)
  const [summaryError,setSummaryError] = useState("")
  const amount=(value:number|undefined)=>value==null?"Unavailable":"₹"+Number(value).toLocaleString("en-IN")
  const count=(value:number|undefined)=>value==null?"Unavailable":String(value)

  useEffect(() => {
    fetchSummary()
  }, [])

  const fetchSummary = async () => {
    try {
      setLoading(true)
      setSummaryError("")
      const res = await apiClient<{ success: boolean; summary: any }>("/api/finance/summary")
      if (res && res.success) {
        setSummary(res.summary)
      }else throw new Error("Finance summary unavailable")
    } catch (err: any) {
      setSummary(null)
      setSummaryError("Finance summary could not be loaded. Refresh to retry.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <OwnerLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center border-b border-border/60 pb-4">
          <div>
            <h1 className="text-2xl font-black text-foreground flex items-center gap-2">
              <DollarSign className="h-6 w-6 text-indigo-600 dark:text-indigo-400" /> Executive Finance Command Center
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Consolidated enterprise financial architecture: Invoices, Billing, Accounts Receivable, and GST Compliance.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchSummary} className="h-9 text-xs font-bold rounded-xl">
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Refresh Financials
          </Button>
        </div>

        <Card className="rounded-xl border-border/70 p-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold flex gap-2 items-center"><TrendingUp className="h-4 w-4 text-primary"/> Job profitability</h2><p className="text-xs text-muted-foreground mt-1">Review actual job costs and recorded contribution without confusing invoice totals with profit.</p></div>
          <Button variant="outline" size="sm" onClick={()=>router.push("/owner/finance/job-profitability")}>Open job cost register <ArrowRight className="h-4 w-4 ml-1"/></Button>
        </Card>
        {summaryError&&<p role="alert" className="text-sm text-destructive">{summaryError}</p>}
        {loading&&<p className="text-xs text-muted-foreground">Refreshing financial summary...</p>}
        {/* KPI Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="rounded-2xl border-l-4 border-l-indigo-600 border-border/70 p-4 bg-card shadow-xs">
            <div className="flex justify-between items-center text-muted-foreground text-[10px] font-extrabold uppercase">
              <span>Total Invoiced</span>
              <FileText className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-black text-foreground mt-2">
              {amount(summary?.total_invoiced)}
            </div>
            <div className="text-[10px] text-muted-foreground mt-1">Latest issued invoices, including direct and disputed invoices</div>
          </Card>

          <Card className="rounded-2xl border-l-4 border-l-emerald-600 border-border/70 p-4 bg-card shadow-xs">
            <div className="flex justify-between items-center text-muted-foreground text-[10px] font-extrabold uppercase">
              <span>Collected Payments</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-2">
              {amount(summary?.total_paid)}
            </div>
            <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1">{count(summary?.paid_count)} invoices paid in full</div>
          </Card>

          <Card className="rounded-2xl border-l-4 border-l-amber-500 border-border/70 p-4 bg-card shadow-xs">
            <div className="flex justify-between items-center text-muted-foreground text-[10px] font-extrabold uppercase">
              <span>Outstanding AR</span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <div className="text-2xl font-black text-foreground mt-2">
              {amount(summary?.total_outstanding)}
            </div>
            <div className="text-[10px] text-amber-600 dark:text-amber-400 mt-1">{count(summary?.pending_count)} pending invoices</div>
          </Card>

          <Card className="rounded-2xl border-l-4 border-l-purple-600 border-border/70 p-4 bg-card shadow-xs">
            <div className="flex justify-between items-center text-muted-foreground text-[10px] font-extrabold uppercase">
              <span>GST Invoiced</span>
              <ShieldCheck className="h-4 w-4 text-purple-600" />
            </div>
            <div className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-2">
              {amount(summary?.total_tax_collected)}
            </div>
            <div className="text-[10px] text-purple-600 dark:text-purple-400 mt-1">Billed CGST / SGST / IGST; not tax remitted</div>
          </Card>
        </div>

        {/* Unified 4-Module Navigation Grid */}
        <div className="space-y-3 pt-2">
          <h2 className="text-base font-black text-foreground">Core Financial Modules</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Card
              className="rounded-2xl border border-border/70 hover:border-indigo-400 hover:shadow-md transition-all cursor-pointer bg-card"
              onClick={() => router.push("/owner/finance/invoices")}
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-indigo-600" /> Invoices & Billing
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </CardTitle>
                <CardDescription className="text-xs">Dispatch, track, and process customer invoices and billing disputes.</CardDescription>
              </CardHeader>
              <CardContent className="pt-2">
                <div className="text-xs text-muted-foreground space-y-1">
                  <div className="flex justify-between"><span>Unpaid, non-disputed:</span> <strong className="text-foreground">{count(summary?.pending_count)}</strong></div>
                  <div className="flex justify-between"><span>Disputed Issues:</span> <strong className="text-amber-600">{count(summary?.disputed_count)}</strong></div>
                </div>
              </CardContent>
            </Card>

            <Card
              className="rounded-2xl border border-border/70 hover:border-amber-400 hover:shadow-md transition-all cursor-pointer bg-card"
              onClick={() => router.push("/owner/finance/payments")}
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-amber-600" /> Payments & Accounts Receivable
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </CardTitle>
                <CardDescription className="text-xs">Collection ledger, payment receipts, and AR aging schedules.</CardDescription>
              </CardHeader>
              <CardContent className="pt-2">
                <div className="text-xs text-muted-foreground space-y-1">
                  <div className="flex justify-between"><span>Overdue Invoices:</span> <strong className="text-rose-600">{count(summary?.overdue_count)}</strong></div>
                  <div className="flex justify-between"><span>Overdue Amount:</span> <strong className="text-rose-600">{amount(summary?.overdue_amount)}</strong></div>
                </div>
              </CardContent>
            </Card>

            <Card
              className="rounded-2xl border border-border/70 hover:border-purple-400 hover:shadow-md transition-all cursor-pointer bg-card"
              onClick={() => router.push("/owner/finance/gst")}
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-purple-600" /> GST & Tax Compliance
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </CardTitle>
                <CardDescription className="text-xs">Single source of truth for GSTR-1, GSTR-2B reconciliation, and statutory filing.</CardDescription>
              </CardHeader>
              <CardContent className="pt-2">
                <div className="text-xs text-muted-foreground space-y-1">
                  <div className="flex justify-between"><span>GST Filing Status:</span> <strong className="text-muted-foreground">Not verified</strong></div>
                  <div className="flex justify-between"><span>GST Invoiced:</span> <strong className="text-purple-600">{amount(summary?.total_tax_collected)}</strong></div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </OwnerLayout>
  )
}
