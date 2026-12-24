"use client"

import React, { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { OwnerLayout } from "@/components/owner-layout"
import {
  FileText, Download, Send, Eye, MessageSquare, Mail, CheckCircle2, Clock,
  AlertTriangle, Search, Filter, Loader2, Plus, Zap, Printer, CreditCard,
  Banknote, Receipt, ArrowRight, UserPlus, Sparkles, IndianRupee, ChevronDown
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { apiClient } from "@/lib/apiClient"
import { useToast } from "@/hooks/use-toast"
import { DirectInvoiceModal } from "@/components/direct-invoice-modal"
import { RecordPaymentModal } from "@/components/record-payment-modal"
import { InvoiceViewModal } from "@/components/invoice-view-modal"
import { PaymentsView } from "@/components/payments-view"
import { cn } from "@/lib/utils"

function InvoicesContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get("tab")
  const invoiceParam = searchParams.get("invoice")
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState<string>("invoices")
  const [loading, setLoading] = useState(true)
  const [invoices, setInvoices] = useState<any[]>([])
  const [statusFilter, setStatusFilter] = useState("all")
  const [searchQuery, setSearchQuery] = useState("")

  // Modals state
  const [isDirectModalOpen, setIsDirectModalOpen] = useState(false)
  const [paymentInvoice, setPaymentInvoice] = useState<any | null>(null)
  const [viewingInvoiceId, setViewingInvoiceId] = useState<string | null>(null)

  useEffect(() => {
    if (invoiceParam) setViewingInvoiceId(invoiceParam)
  }, [invoiceParam])

  useEffect(() => {
    if (tabParam === "payments" || tabParam === "ar") {
      setActiveTab("payments")
    } else if (tabParam === "invoices") {
      setActiveTab("invoices")
    }
  }, [tabParam])

  const handleTabChange = (val: string) => {
    setActiveTab(val)
    router.replace(`/owner/finance/invoices?tab=${val}`, { scroll: false })
  }

  const fetchInvoices = React.useCallback(async () => {
    try {
      setLoading(true)
      const url = statusFilter === "all" ? "/api/invoices" : `/api/invoices?status=${statusFilter}`
      const res = await apiClient<{ success: boolean; invoices: any[] }>(url, { skipCache: true } as any)
      if (res && res.success) {
        setInvoices(res.invoices || [])
      }
    } catch (err: any) {
      toast({
        title: "Error loading invoices",
        description: err.message || "Could not fetch invoices list",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }, [statusFilter, toast])

  useEffect(() => {
    fetchInvoices()
  }, [fetchInvoices])

  const [dispatchPrompt, setDispatchPrompt] = useState<{ type: "whatsapp" | "email"; inv: any } | null>(null)
  const [dispatchContact, setDispatchContact] = useState("")

  const dispatchWhatsApp = async (inv: any, phone: string) => {
    try {
      await apiClient(`/api/invoices/${inv.id}/send-whatsapp`, {
        method: "POST",
        body: JSON.stringify({ phone: phone.trim() }),
      })
      toast({ title: "WhatsApp Dispatched", description: `Invoice link sent via WhatsApp to ${phone}.` })
    } catch (err: any) {
      if (err?.status === 404) {
        await fetchInvoices()
        toast({
          title: "Invoice no longer available",
          description: "The invoice list was refreshed. Please select the current invoice and try again.",
          variant: "destructive",
        })
        return
      }
      const cleanPhone = phone.replace(/[^0-9]/g, "")
      const invoiceNumber = inv.invoice_number || "Invoice"
      const total = inv.total_amount || 0
      const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
        `Hello ${inv.customer_name || 'Customer'},\nHere is your invoice #${invoiceNumber} for ₹${Number(total).toLocaleString('en-IN')}.\nThank you for choosing us!`
      )}`
      window.open(waUrl, "_blank")
      toast({ title: "Direct WhatsApp", description: "Opened WhatsApp chat directly with invoice details." })
    }
  }

  const handleSendWhatsApp = async (inv: any) => {
    const phone = inv.customer_phone
    if (!phone || !phone.trim()) {
      setDispatchContact("")
      setDispatchPrompt({ type: "whatsapp", inv })
      return
    }
    await dispatchWhatsApp(inv, phone)
  }

  const dispatchEmail = async (inv: any, email: string) => {
    try {
      await apiClient(`/api/invoices/${inv.id}/send-email`, {
        method: "POST",
        body: JSON.stringify({ email: email.trim() }),
      })
      toast({ title: "Email Dispatched", description: `Invoice PDF emailed to ${email}.` })
    } catch (err: any) {
      if (err?.status === 404) {
        await fetchInvoices()
        toast({
          title: "Invoice no longer available",
          description: "The invoice list was refreshed. Please select the current invoice and try again.",
          variant: "destructive",
        })
        return
      }
      toast({ title: "Email Failed", description: err.message || "Email dispatch failed. Verify email settings.", variant: "destructive" })
    }
  }

  const handleSendEmail = async (inv: any) => {
    const email = inv.customer_email
    if (!email || !email.trim()) {
      setDispatchContact("")
      setDispatchPrompt({ type: "email", inv })
      return
    }
    await dispatchEmail(inv, email)
  }

  const handleDirectPrint = (invId: string) => {
    setViewingInvoiceId(invId)
  }

  const handleInvoiceMissing = React.useCallback(() => {
    void fetchInvoices()
  }, [fetchInvoices])

  const filteredInvoices = invoices.filter((inv) => {
    const query = searchQuery.toLowerCase()
    return (
      (inv.invoice_number || "").toLowerCase().includes(query) ||
      (inv.customer_name || "").toLowerCase().includes(query) ||
      (inv.job_title || "").toLowerCase().includes(query)
    )
  })

  return (
    <OwnerLayout>
      <div className="p-4 md:p-6 space-y-6">
        {/* Main In-Page Navigation Tabs */}
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight bg-linear-to-r from-primary to-primary/70 bg-clip-text text-transparent">
                Invoices & Payments
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                Manage billing invoices, track receivables, record customer payments, and review collections.
              </p>
            </div>

            <TabsList className="grid grid-cols-2 w-full sm:w-auto h-10 p-1 bg-muted/70">
              <TabsTrigger value="invoices" className="flex items-center gap-1.5 text-xs font-medium">
                <FileText className="h-3.5 w-3.5" />
                <span>Invoices & Billing</span>
              </TabsTrigger>
              <TabsTrigger value="payments" className="flex items-center gap-1.5 text-xs font-medium">
                <CreditCard className="h-3.5 w-3.5" />
                <span>Payments & AR</span>
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Sub-Tab 1: Invoices */}
          <TabsContent value="invoices" className="space-y-6 mt-0">
            {/* Action Bar */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-lg font-bold text-foreground">Invoices Directory</h2>
                <p className="text-xs text-muted-foreground">Direct counter walk-ins and service jobs billing</p>
              </div>

              {/* Action CTAs */}
              <div className="flex items-center gap-1.5">
                <Button
                  onClick={() => setIsDirectModalOpen(true)}
                  className="rounded-xl text-xs font-bold gap-2 shadow-sm bg-primary hover:bg-primary/90 text-primary-foreground"
                >
                  <Plus className="h-4 w-4" /> Create Invoice
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      className="rounded-xl h-9 w-9 shadow-sm border-border"
                      title="More invoice options"
                    >
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 rounded-2xl p-1.5 shadow-xl">
                    <DropdownMenuItem
                      onClick={() => setIsDirectModalOpen(true)}
                      className="rounded-xl py-2.5 px-3 cursor-pointer text-xs font-bold flex items-center gap-2.5 text-foreground hover:bg-primary/10 hover:text-primary transition-colors"
                    >
                      <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                        <Zap className="h-3.5 w-3.5" />
                      </div>
                      <div>
                        <div className="font-extrabold">Direct / Walk-in</div>
                        <div className="text-[10px] text-muted-foreground font-normal">Counter sales & walk-in clients</div>
                      </div>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      onClick={() => router.push("/owner/jobs")}
                      className="rounded-xl py-2.5 px-3 cursor-pointer text-xs font-bold flex items-center gap-2.5 text-foreground hover:bg-primary/10 hover:text-primary transition-colors mt-1"
                    >
                      <div className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
                        <FileText className="h-3.5 w-3.5" />
                      </div>
                      <div>
                        <div className="font-extrabold">From Service Job</div>
                        <div className="text-[10px] text-muted-foreground font-normal">Bill completed engineer job</div>
                      </div>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {/* Search & Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between w-full">
              <div className="relative flex-1 max-w-md w-full min-w-0">
                <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Search invoice #, customer, or job..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9 text-xs rounded-xl"
                />
              </div>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-48 h-9 text-xs rounded-xl">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Invoices</SelectItem>
                  <SelectItem value="issued">Issued / Unpaid</SelectItem>
                  <SelectItem value="paid">Paid in Full</SelectItem>
                  <SelectItem value="partially_paid">Partially Paid</SelectItem>
                  <SelectItem value="disputed">Disputed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Invoices List Table */}
            <Card className="rounded-2xl border border-border/70 overflow-hidden shadow-xs">
              <CardContent className="p-0">
                {loading ? (
                  <div className="flex h-64 items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                ) : filteredInvoices.length === 0 ? (
                  <div className="py-16 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center mx-auto text-muted-foreground">
                      <FileText className="w-6 h-6" />
                    </div>
                    <div className="text-sm font-bold text-foreground">No invoices found</div>
                    <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                      Create your first invoice for a walk-in counter customer or select a completed service job.
                    </p>
                    <Button
                      onClick={() => setIsDirectModalOpen(true)}
                      size="sm"
                      className="rounded-xl text-xs font-bold gap-1.5 mt-2"
                    >
                      <Plus className="w-3.5 h-3.5" /> New Walk-in Invoice
                    </Button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-xs text-left">
                      <thead className="bg-muted/50 text-muted-foreground border-b uppercase font-extrabold">
                        <tr>
                          <th className="p-3.5">Invoice #</th>
                          <th className="p-3.5">Type</th>
                          <th className="p-3.5">Customer</th>
                          <th className="p-3.5 text-right">Subtotal</th>
                          <th className="p-3.5 text-right">GST</th>
                          <th className="p-3.5 text-right">Total Amount</th>
                          <th className="p-3.5 text-center">Payment Status</th>
                          <th className="p-3.5 text-right">Actions & Dispatch</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/40">
                        {filteredInvoices.map((inv) => {
                          const isPaid = inv.status === "paid"
                          const isWalkIn = inv.invoice_type === "walk_in" || !inv.job_id
                          const amountDue = Number(inv.amount_due ?? (Number(inv.total_amount || 0) - Number(inv.amount_paid || 0)))

                          return (
                            <tr key={inv.id} className="hover:bg-muted/30 transition-colors">
                              <td className="p-3.5">
                                <span className="font-mono font-bold text-foreground block">{inv.invoice_number}</span>
                                <span className="text-[10px] text-muted-foreground">
                                  {new Date(inv.created_at).toLocaleDateString("en-IN")}
                                </span>
                              </td>

                              <td className="p-3.5">
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "text-[9px] font-bold uppercase px-2 py-0.5",
                                    isWalkIn
                                      ? "border-emerald-500/40 text-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20"
                                      : "border-indigo-500/40 text-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/20"
                                  )}
                                >
                                  {isWalkIn ? "Walk-in" : "Job"}
                                </Badge>
                              </td>

                              <td className="p-3.5">
                                <div className="font-semibold text-foreground">{inv.customer_name || "Client"}</div>
                                {inv.customer_phone && (
                                  <div className="text-[10px] text-muted-foreground">{inv.customer_phone}</div>
                                )}
                              </td>

                              <td className="p-3.5 text-right text-muted-foreground">
                                ₹{Number(inv.subtotal || 0).toLocaleString("en-IN")}
                              </td>

                              <td className="p-3.5 text-right text-muted-foreground">
                                ₹{Number(inv.total_tax || (Number(inv.cgst || 0) + Number(inv.sgst || 0) + Number(inv.igst || 0))).toLocaleString("en-IN")}
                              </td>

                              <td className="p-3.5 text-right font-black text-foreground">
                                ₹{Number(inv.total_amount || 0).toLocaleString("en-IN")}
                              </td>

                              <td className="p-3.5 text-center">
                                <Badge
                                  className={cn(
                                    "text-[10px] font-bold uppercase px-2 py-0.5",
                                    isPaid
                                      ? "bg-emerald-600 text-white"
                                      : inv.status === "partially_paid"
                                      ? "bg-amber-600 text-white"
                                      : inv.status === "disputed"
                                      ? "bg-rose-600 text-white"
                                      : "bg-slate-700 text-white"
                                  )}
                                >
                                  {inv.status}
                                </Badge>
                                {!isPaid && amountDue > 0 && (
                                  <div className="text-[10px] text-rose-500 font-semibold mt-0.5">
                                    Due: ₹{amountDue.toLocaleString("en-IN")}
                                  </div>
                                )}
                              </td>

                              <td className="p-3.5 text-right space-x-1 whitespace-nowrap">
                                {!isPaid && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-[11px] font-bold rounded-lg border-emerald-500/40 text-emerald-600 hover:bg-emerald-50 mr-1"
                                    onClick={() => setPaymentInvoice(inv)}
                                  >
                                    <IndianRupee className="w-3 h-3 mr-0.5" /> Record Pay
                                  </Button>
                                )}

                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 w-7 p-0"
                                  title="Print Invoice"
                                  onClick={() => handleDirectPrint(inv.id)}
                                >
                                  <Printer className="h-3.5 w-3.5 text-foreground" />
                                </Button>

                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 w-7 p-0"
                                  title="View Invoice"
                                  onClick={() => setViewingInvoiceId(inv.id)}
                                >
                                  <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                                </Button>

                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 w-7 p-0"
                                  title="Send WhatsApp"
                                  onClick={() => handleSendWhatsApp(inv)}
                                >
                                  <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
                                </Button>

                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 w-7 p-0"
                                  title="Send Email"
                                  onClick={() => handleSendEmail(inv)}
                                >
                                  <Mail className="h-3.5 w-3.5 text-indigo-600" />
                                </Button>

                                {String(inv.status || '').toLowerCase() === 'draft' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-[11px] font-bold rounded-lg ml-1"
                                    onClick={() => router.push(`/owner/jobs/${inv.job_id || inv.id}/invoice-editor`)}
                                  >
                                    Review & Issue
                                  </Button>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Sub-Tab 2: Payments & AR */}
          <TabsContent value="payments" className="mt-0">
            <PaymentsView />
          </TabsContent>
        </Tabs>
      </div>

      {/* Direct / Walk-in Invoice Generator Modal */}
      <DirectInvoiceModal
        isOpen={isDirectModalOpen}
        onClose={() => setIsDirectModalOpen(false)}
        onInvoiceCreated={() => fetchInvoices()}
      />

      {/* Record Counter Payment Modal */}
      <RecordPaymentModal
        isOpen={Boolean(paymentInvoice)}
        invoice={paymentInvoice}
        onClose={() => setPaymentInvoice(null)}
        onPaymentRecorded={() => fetchInvoices()}
      />

      {/* In-Tab Official Invoice View & Print Modal */}
      <InvoiceViewModal
        isOpen={Boolean(viewingInvoiceId)}
        invoiceId={viewingInvoiceId}
        onClose={() => { setViewingInvoiceId(null); if (invoiceParam) router.replace("/owner/finance/invoices?tab=invoices", { scroll: false }) }}
        onInvoiceMissing={handleInvoiceMissing}
        onPaymentRecorded={() => fetchInvoices()}
        onOpenPayment={(inv) => setPaymentInvoice(inv)}
      />

      <Dialog open={Boolean(dispatchPrompt)} onOpenChange={(open) => !open && setDispatchPrompt(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {dispatchPrompt?.type === "whatsapp" ? "Send Invoice via WhatsApp" : "Send Invoice via Email"}
            </DialogTitle>
            <DialogDescription>
              {dispatchPrompt?.type === "whatsapp"
                ? "Enter customer WhatsApp phone number (with country code, e.g. 919876543210)."
                : "Enter customer email address to dispatch the invoice PDF."}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (!dispatchPrompt || !dispatchContact.trim()) return
              const current = dispatchPrompt
              const contact = dispatchContact.trim()
              setDispatchPrompt(null)
              if (current.type === "whatsapp") await dispatchWhatsApp(current.inv, contact)
              else await dispatchEmail(current.inv, contact)
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="dispatch-contact">
                {dispatchPrompt?.type === "whatsapp" ? "WhatsApp Number" : "Email Address"}
              </Label>
              <Input
                id="dispatch-contact"
                type={dispatchPrompt?.type === "whatsapp" ? "tel" : "email"}
                value={dispatchContact}
                onChange={(e) => setDispatchContact(e.target.value)}
                placeholder={dispatchPrompt?.type === "whatsapp" ? "919876543210" : "customer@company.com"}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDispatchPrompt(null)}>
                Cancel
              </Button>
              <Button type="submit">Send</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </OwnerLayout>
  )
}

export default function OwnerInvoicesListPage() {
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
      <InvoicesContent />
    </Suspense>
  )
}
