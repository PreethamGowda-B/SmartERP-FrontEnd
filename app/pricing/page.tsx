"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { PricingSection } from "@/components/pricing-section"
import { Building2, UserCheck } from "lucide-react"

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-background/80 backdrop-blur-xl border-b border-border/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 cursor-pointer">
            <div className="p-2 bg-blue-600 rounded-xl shadow-md">
              <Building2 className="h-6 w-6 text-white" />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-foreground">
              SmartERP<span className="text-blue-500">.</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" size="sm">
              <Link href="/auth/login?mode=login">Sign In</Link>
            </Button>
            <Button asChild size="sm" className="bg-blue-600 hover:bg-blue-500 text-white">
              <Link href="/auth/login?mode=signup">Get Started</Link>
            </Button>
          </div>
        </div>
      </header>

      <PricingSection
        id="pricing"
        headingAs="h1"
        className="py-20 px-4 sm:px-6 lg:px-8 pb-24"
      />

      {/* Customer Portal Banner */}
      <section className="bg-card border-t border-border py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="text-2xl font-bold text-foreground mb-2">Looking for the Customer Portal?</h3>
            <p className="text-muted-foreground text-sm">Access your service request status and live technician tracking.</p>
          </div>
          <Button asChild size="lg" variant="outline" className="border-border text-foreground hover:bg-muted font-semibold">
            <Link href="/customer/landing">
              <UserCheck className="mr-2 h-5 w-5 text-primary" />
              Access Customer Portal
            </Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
