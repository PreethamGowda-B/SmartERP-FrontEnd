"use client"

import React, { useState, useEffect, useCallback } from "react"
import { HRLayout } from "@/components/hr-layout"
import {
  FileText, Eye, Search, Loader2, Plus, CreditCard, RefreshCw, IndianRupee,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { apiClient } from "@/lib/apiClient"
import { useToast } from "@/hooks/use-toast"
import { DirectInvoiceModal } from "@/components/direct-invoice-modal"
import { RecordPaymentModal } from "@/components/record-payment-modal"
import { InvoiceViewModal } from "@/components/invoice-view-modal"
import { PaymentsView } from "@/components/payments-view"

export default function HRInvoicesPage() {
  const { toast } = useToast()
  const [activeTab, setActiveTab] = useState("invoices")
  const [loading, setLoading] = useState(true)
  const [invoices, setInvoices] = useState<any[]>([])
  const [statusFilter, setStatusFilter] = useState("all")
  const [searchQuery, setSearchQuery] = useState("")

  const [directModalOpen, setDirectModalOpen] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [viewModalOpen, setViewModalOpen] = useState(false)
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null)

  const fetchInvoices = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiClient<any>("/api/invoices")
      setInvoices(Array.isArray(res) ? res : res?.invoices || [])
    } catch (err: any) {
      toast({ title: "Error", description: err?.message || "Failed to load invoices", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    fetchInvoices()
  }, [fetchInvoices])

  const filtered = invoices.filter((inv) => {
    const q = searchQuery.trim().toLowerCase()
    const matchesSearch = !q || [inv.invoice_number, inv.customer_name, inv.job_title].some((v) => String(v || "").toLowerCase().includes(q))
    const matchesStatus = statusFilter === "all" || String(inv.status || "").toLowerCase() === statusFilter
    return matchesSearch && matchesStatus
  })

  return (
    <HRLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
              <FileText className="h-7 w-7 text-primary" />
              Invoices &amp; Billing
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Issue customer invoices, view invoice PDFs, and record payments.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchInvoices} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setDirectModalOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Create Direct Invoice
            </Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList>
            <TabsTrigger value="invoices" className="gap-1.5">
              <FileText className="h-4 w-4" /> Invoices ({invoices.length})
            </TabsTrigger>
            <TabsTrigger value="payments" className="gap-1.5">
              <CreditCard className="h-4 w-4" /> Payments &amp; AR
            </TabsTrigger>
          </TabsList>

          <TabsContent value="invoices" className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search invoice number, customer, or job..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-44">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="issued">Issued</SelectItem>
                  <SelectItem value="partially_paid">Partially Paid</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Card>
              <CardContent className="p-0">
                {loading ? (
                  <div className="flex items-center justify-center py-12 gap-2 text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin" /> Loading invoices...
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground text-sm">
                    No invoices match your filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                          <th className="py-3 px-4">Invoice #</th>
                          <th className="py-3 px-4">Customer</th>
                          <th className="py-3 px-4">Amount</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {filtered.map((inv) => {
                          const total = Number(inv.total_amount || inv.grand_total || 0)
                          const paid = Number(inv.amount_paid || 0)
                          return (
                            <tr key={inv.id} className="hover:bg-muted/20">
                              <td className="py-3 px-4 font-mono font-semibold">{inv.invoice_number || inv.id?.slice(0, 8)}</td>
                              <td className="py-3 px-4">{inv.customer_name || "Customer"}</td>
                              <td className="py-3 px-4 font-mono">
                                ₹{total.toLocaleString("en-IN")}
                                {paid > 0 && paid < total && (
                                  <span className="block text-[11px] text-muted-foreground">
                                    Paid: ₹{paid.toLocaleString("en-IN")}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                <Badge variant={inv.status === "paid" ? "default" : "secondary"} className="capitalize">
                                  {String(inv.status || "issued").replace("_", " ")}
                                </Badge>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => { setSelectedInvoice(inv); setViewModalOpen(true) }}
                                    className="gap-1"
                                  >
                                    <Eye className="h-3.5 w-3.5" /> View
                                  </Button>
                                  {inv.status !== "paid" && (
                                    <Button
                                      size="sm"
                                      onClick={() => { setSelectedInvoice(inv); setPaymentModalOpen(true) }}
                                      className="gap-1"
                                    >
                                      <IndianRupee className="h-3.5 w-3.5" /> Record Pay
                                    </Button>
                                  )}
                                </div>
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

          <TabsContent value="payments">
            <PaymentsView />
          </TabsContent>
        </Tabs>

        <DirectInvoiceModal
          isOpen={directModalOpen}
          onClose={() => setDirectModalOpen(false)}
          onInvoiceCreated={() => { setDirectModalOpen(false); fetchInvoices() }}
        />

        {selectedInvoice && (
          <>
            <RecordPaymentModal
              isOpen={paymentModalOpen}
              onClose={() => { setPaymentModalOpen(false); setSelectedInvoice(null) }}
              invoice={selectedInvoice}
              onPaymentRecorded={() => { setPaymentModalOpen(false); setSelectedInvoice(null); fetchInvoices() }}
            />
            <InvoiceViewModal
              isOpen={viewModalOpen}
              onClose={() => { setViewModalOpen(false); setSelectedInvoice(null) }}
              invoiceId={selectedInvoice.id}
            />
          </>
        )}
      </div>
    </HRLayout>
  )
}
