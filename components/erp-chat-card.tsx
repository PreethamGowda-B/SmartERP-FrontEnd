"use client"

import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/ui/enterprise"
import { Briefcase, FileText, Calendar, ExternalLink } from "lucide-react"

interface ErpChatCardProps {
  recordType?: "job" | "invoice" | "leave" | "payslip" | "asset" | string
  recordId?: string
  content?: string
}

export function ErpChatCard({ recordType, recordId, content }: ErpChatCardProps) {
  if (recordType === "job") {
    return (
      <Card className="rounded-xl border border-border bg-card shadow-[var(--shadow-card)] my-1 max-w-sm">
        <CardContent className="p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-1.5 bg-accent rounded-lg text-accent-foreground shrink-0">
                <Briefcase className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="text-xs font-semibold text-foreground truncate">
                Job Record
              </span>
            </div>
            <StatusBadge label="Active" tone="info" />
          </div>
          <p className="text-xs text-foreground leading-relaxed">
            {content || (recordId ? `Job #${recordId}` : "Linked job record")}
          </p>
          <Button size="sm" variant="outline" className="w-full h-9 text-xs font-medium rounded-lg" asChild>
            <Link href={recordId ? `/customer/job/${encodeURIComponent(recordId)}` : "/customer/jobs"}>
              View Job Details <ExternalLink className="h-3.5 w-3.5 ml-1.5" aria-hidden="true" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (recordType === "invoice") {
    const invoiceHref = recordId
      ? `/customer/invoices/${encodeURIComponent(recordId)}`
      : "/customer/documents"
    return (
      <Card className="rounded-xl border border-border bg-card shadow-[var(--shadow-card)] my-1 max-w-sm">
        <CardContent className="p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-1.5 bg-success-soft rounded-lg text-success shrink-0">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="text-xs font-semibold text-foreground truncate">
                Invoice Record
              </span>
            </div>
            <StatusBadge label="Issued" tone="success" />
          </div>
          <p className="text-xs text-foreground leading-relaxed">
            {content || (recordId ? `Invoice #${recordId}` : "Linked invoice record")}
          </p>
          <Button size="sm" className="w-full h-9 text-xs font-medium rounded-lg" asChild>
            <Link href={invoiceHref}>
              {recordId ? "View & Pay Invoice" : "Open Documents"}
              <ExternalLink className="h-3.5 w-3.5 ml-1.5" aria-hidden="true" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (recordType === "leave") {
    return (
      <Card className="rounded-xl border border-border bg-card shadow-[var(--shadow-card)] my-1 max-w-sm">
        <CardContent className="p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-1.5 bg-warning-soft rounded-lg text-warning shrink-0">
                <Calendar className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="text-xs font-semibold text-foreground truncate">
                Leave Request
              </span>
            </div>
            <StatusBadge label="Pending" tone="warning" />
          </div>
          <p className="text-xs text-foreground leading-relaxed">
            {content || (recordId ? `Leave Request #${recordId}` : "Linked leave request")}
          </p>
          <Button size="sm" variant="outline" className="w-full h-9 text-xs font-medium rounded-lg" asChild>
            <Link href="/hr/requests">
              Review in HR Inbox <ExternalLink className="h-3.5 w-3.5 ml-1.5" aria-hidden="true" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="rounded-xl border border-border bg-card my-1 max-w-sm">
      <CardContent className="p-3 space-y-1">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-primary">
          Linked Record
        </span>
        <p className="text-xs text-foreground">{content}</p>
      </CardContent>
    </Card>
  )
}
