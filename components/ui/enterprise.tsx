"use client"

import React from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"

type IconComponent = React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>

/* ── PageHeader ───────────────────────────────────────────────────────────── */
export interface PageHeaderProps {
  title: string
  description?: string
  eyebrow?: string
  actions?: React.ReactNode
  className?: string
}

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "erp-page-heading flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        {eyebrow && (
          <p data-slot="page-eyebrow" className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-semibold tracking-tight text-foreground break-words">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-muted-foreground max-w-2xl">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </header>
  )
}

/* ── StatusBadge ──────────────────────────────────────────────────────────── */
export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral"

const TONE_CLASSES: Record<StatusTone, string> = {
  success: "bg-success-soft text-success border-success/20",
  warning: "bg-warning-soft text-warning border-warning/20",
  danger: "bg-destructive-soft text-destructive border-destructive/20",
  info: "bg-info-soft text-info border-info/20",
  neutral: "bg-muted text-muted-foreground border-border",
}

const DOT_CLASSES: Record<StatusTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
  info: "bg-info",
  neutral: "bg-muted-foreground/60",
}

export interface StatusBadgeProps {
  label: string
  tone?: StatusTone
  dot?: boolean
  className?: string
}

export function StatusBadge({
  label,
  tone = "neutral",
  dot = true,
  className,
}: StatusBadgeProps) {
  return (
    <span data-status-tone={tone}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        TONE_CLASSES[tone],
        className
      )}
    >
      {dot && (
        <span data-status-dot
          aria-hidden="true"
          className={cn("h-1.5 w-1.5 rounded-full shrink-0", DOT_CLASSES[tone])}
        />
      )}
      {label}
    </span>
  )
}

/* ── KpiCard ──────────────────────────────────────────────────────────────── */
export interface KpiCardProps {
  label: string
  value: string | number
  delta?: string
  deltaTone?: StatusTone
  hint?: string
  icon?: IconComponent
  href?: string
  onClick?: () => void
  className?: string
}

export function KpiCard({
  label,
  value,
  delta,
  deltaTone = "neutral",
  hint,
  icon: Icon,
  href,
  onClick,
  className,
}: KpiCardProps) {
  const interactive = Boolean(href || onClick)
  const content = (
    <div
      className={cn(
        "erp-metric h-full rounded-xl border border-border bg-card p-3.5 sm:p-5 shadow-[var(--shadow-card)] transition-colors",
        interactive && "hover:border-primary/40 cursor-pointer",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted-foreground break-words">
          {label}
        </p>
        {Icon && (
          <div data-slot="metric-icon" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
        <span data-slot="metric-value" className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground tabular-nums">
          {value}
        </span>
        {delta && <StatusBadge label={delta} tone={deltaTone} dot={false} />}
      </div>
      {hint && (
        <p className="mt-1.5 text-xs text-muted-foreground break-words">{hint}</p>
      )}
    </div>
  )

  if (href) {
    return (
      <Link href={href} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl">
        {content}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl">
        {content}
      </button>
    )
  }
  return content
}

/* ── EmptyState ───────────────────────────────────────────────────────────── */
export interface EmptyStateProps {
  icon?: IconComponent
  title: string
  description: string
  action?: React.ReactNode
  className?: string
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/60 px-6 py-12 text-center",
        className
      )}
    >
      {Icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
