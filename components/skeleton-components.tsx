"use client"

import React from "react"
import { cn } from "@/lib/utils"

/**
 * Pure GPU-accelerated CSS shimmer skeleton primitive.
 * Replaces JS-driven framer-motion infinite animations and respects
 * prefers-reduced-motion via styles/globals.css.
 */
export function SkeletonBase({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative overflow-hidden rounded-md bg-muted/70 erp-shimmer",
        className
      )}
    />
  )
}

export function SkeletonKpiStrip({ count = 4 }: { count?: number }) {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)] space-y-3"
        >
          <div className="flex items-center justify-between">
            <SkeletonBase className="h-3.5 w-24" />
            <SkeletonBase className="h-8 w-8 rounded-lg" />
          </div>
          <SkeletonBase className="h-7 w-28" />
          <SkeletonBase className="h-3 w-36" />
        </div>
      ))}
    </div>
  )
}

export function SkeletonChart({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)] space-y-4",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <div className="space-y-1.5">
          <SkeletonBase className="h-4 w-36" />
          <SkeletonBase className="h-3 w-52" />
        </div>
        <SkeletonBase className="h-8 w-24 rounded-lg" />
      </div>
      <SkeletonBase className="h-56 w-full rounded-lg" />
    </div>
  )
}

export function SkeletonTable({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div
      aria-hidden="true"
      className="w-full space-y-3 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]"
    >
      <div className="flex gap-4 pb-3 border-b border-border/60">
        {Array.from({ length: cols }).map((_, i) => (
          <SkeletonBase key={i} className="h-3.5 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-4 py-2">
          {Array.from({ length: cols }).map((_, j) => (
            <SkeletonBase
              key={j}
              className={cn("h-5 flex-1", j === 0 && "max-w-[180px]")}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

export function SkeletonCard() {
  return (
    <div
      aria-hidden="true"
      className="p-5 space-y-4 rounded-xl border border-border bg-card shadow-[var(--shadow-card)]"
    >
      <div className="flex items-center gap-3">
        <SkeletonBase className="h-10 w-10 rounded-full" />
        <div className="space-y-2 flex-1">
          <SkeletonBase className="h-4 w-36" />
          <SkeletonBase className="h-3 w-24" />
        </div>
      </div>
      <SkeletonBase className="h-28 w-full rounded-lg" />
      <div className="flex justify-between gap-3">
        <SkeletonBase className="h-9 w-24 rounded-lg" />
        <SkeletonBase className="h-9 w-24 rounded-lg" />
      </div>
    </div>
  )
}

export function SkeletonPage({ showChart = true }: { showChart?: boolean }) {
  return (
    <div className="space-y-6 p-4 sm:p-6" role="status" aria-label="Loading page content">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <SkeletonBase className="h-7 w-48" />
          <SkeletonBase className="h-4 w-72 max-w-full" />
        </div>
        <SkeletonBase className="h-9 w-32 rounded-lg" />
      </div>
      <SkeletonKpiStrip />
      {showChart && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <SkeletonChart className="lg:col-span-2" />
          <SkeletonCard />
        </div>
      )}
      <SkeletonTable rows={5} cols={4} />
    </div>
  )
}
