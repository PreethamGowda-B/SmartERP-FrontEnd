"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { ArrowRight, CheckCircle, Sparkles } from "lucide-react"
import { apiClient } from "@/lib/apiClient"

export type PricingPlan = {
  id: number
  plan_key: string
  name: string
  price_monthly: number
  price_yearly: number
  employee_limit: number | null
  max_active_jobs: number | null
  max_inventory_items: number | null
  max_storage_bytes: number | null
  features: Record<string, boolean>
  support_policy?: { channels?: string[]; firstResponseBusinessHours?: number }
}

const FEATURE_LABELS: Record<string, string> = {
  messages: "Messaging",
  basic_reports: "Basic reports",
  export_reports: "Report exports",
  payroll: "Payroll",
  ai_assistant: "AI assistant",
  advanced_reports: "Advanced reports and analytics",
  inventory_images: "Inventory image uploads",
  location_tracking: "Location tracking",
  ar_collections: "Accounts receivable collections",
  inventory_forecasts: "Inventory forecasting",
}

function formatStorage(bytes: number | null) {
  if (bytes == null) return "Unlimited file storage"
  if (bytes >= 1024 ** 3) return `${Math.round(bytes / 1024 ** 3)} GB file storage`
  return `${Math.round(bytes / 1024 ** 2)} MB file storage`
}

function formatSupportTarget(hours?: number) {
  if (!hours || hours <= 0) return ""
  if (hours % 9 === 0) {
    const days = hours / 9
    return `first response within ${days} business day${days === 1 ? "" : "s"}`
  }
  return `first response within ${hours} business hours`
}

type PricingSectionProps = {
  id?: string
  headingAs?: "h1" | "h2"
  className?: string
}

export function PricingSection({
  id = "pricing",
  headingAs = "h2",
  className = "py-20 px-4 sm:px-6 lg:px-8",
}: PricingSectionProps) {
  const [plans, setPlans] = useState<PricingPlan[]>([])
  const [annual, setAnnual] = useState(false)
  const [catalogError, setCatalogError] = useState(false)

  useEffect(() => {
    let active = true
    apiClient("/api/subscription/plans")
      .then((rows) => {
        if (active && Array.isArray(rows)) setPlans(rows)
      })
      .catch(() => {
        if (active) setCatalogError(true)
      })
    return () => {
      active = false
    }
  }, [])

  const Heading = headingAs

  return (
    <section id={id} className={`scroll-mt-20 ${className}`}>
      <div className="max-w-5xl mx-auto text-center mb-12">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 text-xs font-semibold mb-6">
          <Sparkles className="h-3.5 w-3.5" />
          SmartERP Subscription Plans
        </div>
        <Heading
          className={
            headingAs === "h1"
              ? "text-4xl sm:text-6xl font-extrabold text-foreground mb-6 tracking-tight"
              : "text-3xl sm:text-5xl font-bold text-foreground mb-4 tracking-tight"
          }
        >
          Plans for <span className="text-blue-600">Every Business</span>
        </Heading>
        <p className="text-muted-foreground text-sm sm:text-lg max-w-2xl mx-auto leading-relaxed">
          Compare current plan prices and employee capacity. Feature access also depends on the user&apos;s role and the server-verified company subscription.
        </p>
      </div>

      <div className="max-w-7xl mx-auto">
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="inline-flex rounded-full border bg-card p-1">
            <button
              type="button"
              onClick={() => setAnnual(false)}
              className={`rounded-full px-4 py-2 text-sm transition-colors ${
                !annual ? "bg-blue-600 text-white" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setAnnual(true)}
              className={`rounded-full px-4 py-2 text-sm transition-colors ${
                annual ? "bg-blue-600 text-white" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Annual
            </button>
          </div>
          <p className="max-w-2xl text-center text-xs text-muted-foreground">
            New eligible companies can activate an Enterprise trial with a one-time ₹1 payment for 30 days. It does not auto-renew. Refund terms are not configured in the current billing setup; contact SmartERP before paying if you need that information.
          </p>
        </div>

        {catalogError && (
          <p role="alert" className="mb-6 text-center text-sm text-red-600">
            Live plan pricing is temporarily unavailable. Please retry later.
          </p>
        )}
        {!plans.length && !catalogError && (
          <p className="mb-6 text-center text-sm text-muted-foreground">
            Loading current plans…
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`rounded-2xl p-8 border flex flex-col justify-between transition-all duration-300 ${
                plan.id === 2
                  ? "bg-card border-blue-500 shadow-2xl ring-2 ring-blue-500/50 relative"
                  : "bg-card/60 border-border hover:border-blue-500/30"
              }`}
            >
              {plan.id === 2 && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-xs font-bold px-4 py-1 rounded-full shadow-md">
                  Most Popular
                </div>
              )}
              <div>
                <h3 className="text-xl font-bold text-foreground mb-2">{plan.name}</h3>
                <p className="text-xs text-muted-foreground mb-6">
                  {plan.id === 1
                    ? "For a small team getting started."
                    : plan.id === 2
                    ? "For businesses scaling daily ERP operations."
                    : "For organizations requiring the highest standard plan."}
                </p>
                <div className="mb-6">
                  <span className="text-4xl font-extrabold text-foreground">
                    {new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: "INR",
                      maximumFractionDigits: 0,
                    }).format(annual ? plan.price_yearly : plan.price_monthly)}
                  </span>
                  {(annual ? plan.price_yearly : plan.price_monthly) > 0 && (
                    <span className="text-sm text-muted-foreground">
                      /{annual ? "year" : "month"}
                    </span>
                  )}
                </div>
                <div className="space-y-3 mb-8">
                  <div className="flex items-start gap-2.5 text-xs text-foreground font-medium">
                    <CheckCircle className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                    <span>
                      {plan.employee_limit === null
                        ? "Unlimited employees"
                        : `Up to ${plan.employee_limit} employees`}
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5 text-xs text-foreground font-medium">
                    <CheckCircle className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                    <span>
                      {plan.max_active_jobs === null
                        ? "Unlimited active jobs"
                        : `Up to ${plan.max_active_jobs} active jobs`}
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5 text-xs text-foreground font-medium">
                    <CheckCircle className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                    <span>
                      {plan.max_inventory_items === null
                        ? "Unlimited inventory items"
                        : `Up to ${plan.max_inventory_items} inventory items`}
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5 text-xs text-foreground font-medium">
                    <CheckCircle className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                    <span>{formatStorage(plan.max_storage_bytes)}</span>
                  </div>
                  {Object.entries(FEATURE_LABELS)
                    .filter(([key]) => plan.features?.[key] === true)
                    .map(([key, label]) => (
                      <div
                        key={key}
                        className="flex items-start gap-2.5 text-xs text-foreground font-medium"
                      >
                        <CheckCircle className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                        <span>{label}</span>
                      </div>
                    ))}
                  {(plan.support_policy?.channels || ["email"]).map((channel) => (
                    <div
                      key={`support-${channel}`}
                      className="flex items-start gap-2.5 text-xs text-foreground font-medium"
                    >
                      <CheckCircle className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>
                        {channel === "whatsapp" ? "WhatsApp support" : "Email support"}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-start gap-2.5 text-xs text-foreground font-medium">
                    <CheckCircle className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                    <span>
                      {formatSupportTarget(plan.support_policy?.firstResponseBusinessHours ?? 18)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Module access depends on the active subscription and each user&apos;s role.
                  </p>
                </div>
              </div>

              <Button
                asChild
                size="lg"
                className={`w-full font-bold text-sm ${
                  plan.id === 2
                    ? "bg-blue-600 hover:bg-blue-500 text-white shadow-lg"
                    : "bg-primary text-primary-foreground hover:bg-primary/90"
                }`}
              >
                <Link href="/auth/login?mode=signup">
                  {plan.id === 1 ? "Create Starter account" : "Create account and view billing"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
