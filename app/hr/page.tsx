"use client"

import { PortalHeroArt } from "@/components/portal-hero-art"
import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { HRLayout } from "@/components/hr-layout"
import { apiClient } from "@/lib/apiClient"
import { logger } from "@/lib/logger"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  PageHeader,
  KpiCard,
  StatusBadge,
  EmptyState,
} from "@/components/ui/enterprise"
import { UserAvatar } from "@/components/ui/user-avatar"
import { SkeletonKpiStrip, SkeletonCard } from "@/components/skeleton-components"
import {
  Users,
  Clock,
  CheckCircle2,
  UserPlus,
  Inbox,
  Laptop,
  ArrowRight,
  Check,
  X,
  RefreshCw,
} from "lucide-react"
import { useToast } from "@/hooks/use-toast"

function formatRequestSummary(details: unknown): string {
  if (!details) return "Submitted via Employee Self-Service"
  if (typeof details === "string") return details
  if (typeof details === "object") {
    const obj = details as Record<string, unknown>
    const summary = obj.reason || obj.note || obj.notes || obj.description || obj.message
    if (typeof summary === "string" && summary.trim()) return summary
    const dateRange = obj.start_date && obj.end_date ? `${obj.start_date} – ${obj.end_date}` : obj.date
    if (typeof dateRange === "string" && dateRange.trim()) return dateRange
  }
  return "Open request details to review"
}

export default function HRDashboard() {
  const { toast } = useToast()
  const [analytics, setAnalytics] = useState({
    totalHeadcount: 0,
    presentToday: 0,
    lateToday: 0,
    pendingRequests: 0,
    activeRecruitment: 0,
    assignedAssets: 0,
  })
  const [requests, setRequests] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const fetchHrData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true)
      else setLoading(true)
      const [analyticsRes, requestsRes] = await Promise.all([
        apiClient("/api/hr/analytics").catch(() => ({ analytics: {} })),
        apiClient("/api/hr/requests?status=pending").catch(() => ({ requests: [] })),
      ])

      if (analyticsRes?.analytics) {
        setAnalytics((prev) => ({ ...prev, ...analyticsRes.analytics }))
      }
      if (Array.isArray(requestsRes?.requests)) setRequests(requestsRes.requests)
    } catch (error) {
      logger.error("Failed to fetch HR dashboard data:", error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    fetchHrData()
  }, [fetchHrData])

  const handleReviewRequest = async (id: number, status: "approved" | "rejected") => {
    try {
      await apiClient(`/api/hr/requests/${id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ status, hr_comments: "Processed by HR Manager" }),
      })
      toast({
        title: `Request ${status === "approved" ? "Approved" : "Rejected"}`,
        description: `Employee request #${id} has been updated.`,
      })
      fetchHrData(true)
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to process request",
        variant: "destructive",
      })
    }
  }

  return (
    <HRLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        <section className="erp-hero">
          <div className="erp-hero-inner">
            <div className="erp-hero-copy">
              <PageHeader className="erp-dashboard-heading"
          eyebrow="HR Workspace"
          title="People Operations"
          description="Monitor attendance, manage employee lifecycle requests, and review hiring activity."
          actions={
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchHrData(true)}
                disabled={refreshing}
              >
                <RefreshCw className={`h-4 w-4 mr-1.5 ${refreshing ? "animate-spin" : ""}`} />
                Refresh
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href="/hr/recruitment">
                  <UserPlus className="h-4 w-4 mr-1.5" /> Add Candidate
                </Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/hr/requests">
                  <Inbox className="h-4 w-4 mr-1.5" />
                  Request Inbox ({analytics.pendingRequests})
                </Link>
              </Button>
            </>
          }
              />
            </div>
            <PortalHeroArt portal="hr" />
          </div>
        </section>

        {loading ? (
          <div className="space-y-6">
            <SkeletonKpiStrip count={4} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          </div>
        ) : (
          <>
            {/* Primary KPI Row */}
            <div className="erp-dashboard-grid grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <KpiCard
                label="Active Employees"
                value={analytics.totalHeadcount}
                hint="Total company headcount"
                icon={Users}
                href="/hr/employees"
              />
              <KpiCard
                label="Present Today"
                value={analytics.presentToday}
                delta={analytics.lateToday > 0 ? `${analytics.lateToday} late` : "On time"}
                deltaTone={analytics.lateToday > 0 ? "warning" : "success"}
                hint="Clocked in for today's shift"
                icon={CheckCircle2}
                href="/hr/attendance"
              />
              <KpiCard
                label="Pending Requests"
                value={analytics.pendingRequests}
                delta={analytics.pendingRequests > 0 ? "Needs review" : "All clear"}
                deltaTone={analytics.pendingRequests > 0 ? "warning" : "success"}
                hint="Leaves & ESS approvals"
                icon={Inbox}
                href="/hr/requests"
              />
              <KpiCard
                label="Active Candidates"
                value={analytics.activeRecruitment}
                hint={`${analytics.assignedAssets} assets assigned`}
                icon={UserPlus}
                href="/hr/recruitment"
              />
            </div>

            {/* Secondary Metrics Strip */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <KpiCard
                label="Late Marks Today"
                value={analytics.lateToday}
                deltaTone={analytics.lateToday > 0 ? "warning" : "neutral"}
                hint="Employees arriving after grace period"
                icon={Clock}
                href="/hr/attendance"
              />
              <KpiCard
                label="Assigned Assets"
                value={analytics.assignedAssets}
                hint="Equipment tracked in HR register"
                icon={Laptop}
                href="/hr/assets"
              />
            </div>

            {/* Pending Requests Inbox */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-foreground">
                    Pending Employee Requests
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Quickly approve or reject leave applications, attendance corrections, and advances.
                  </p>
                </div>
                <Button variant="ghost" size="sm" className="text-xs font-medium text-primary" asChild>
                  <Link href="/hr/requests">
                    View all requests <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Link>
                </Button>
              </div>

              {requests.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="All caught up"
                  description="There are no pending employee self-service requests awaiting your review."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {requests.slice(0, 6).map((req) => (
                    <Card
                      key={req.id}
                      className="rounded-xl border border-border bg-card shadow-[var(--shadow-card)] transition-colors hover:border-primary/40"
                    >
                      <CardContent className="p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <UserAvatar name={req.employee_name} size="md" />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-foreground truncate">
                                {req.employee_name}
                              </span>
                              <StatusBadge
                                label={String(req.request_type || "request").replace(/_/g, " ")}
                                tone="info"
                                dot={false}
                              />
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                              {formatRequestSummary(req.details)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            size="icon"
                            variant="outline"
                            aria-label={`Approve request from ${req.employee_name}`}
                            className="h-8 w-8 rounded-lg border-success/30 text-success bg-success-soft hover:bg-success/15"
                            onClick={() => handleReviewRequest(req.id, "approved")}
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            aria-label={`Reject request from ${req.employee_name}`}
                            className="h-8 w-8 rounded-lg border-destructive/30 text-destructive bg-destructive-soft hover:bg-destructive/15"
                            onClick={() => handleReviewRequest(req.id, "rejected")}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </HRLayout>
  )
}
