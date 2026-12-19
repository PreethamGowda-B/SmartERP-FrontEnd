"use client"

import React, { useState } from "react"
import { cn } from "@/lib/utils"

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || "").trim()
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    }
    return parts[0].slice(0, 2).toUpperCase()
  }
  const mail = (email || "").trim()
  if (mail) return mail.slice(0, 2).toUpperCase()
  return "U"
}

export interface UserAvatarProps {
  name?: string | null
  email?: string | null
  src?: string | null
  size?: "xs" | "sm" | "md" | "lg" | "xl"
  className?: string
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps["size"]>, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-9 w-9 text-xs",
  lg: "h-12 w-12 text-sm",
  xl: "h-16 w-16 text-lg",
}

/**
 * Shared avatar component used across sidebars, headers, dashboards, and profiles.
 * Automatically falls back to user initials if no image URL is set or loading fails.
 */
export function UserAvatar({
  name,
  email,
  src,
  size = "md",
  className,
}: UserAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const showImage = Boolean(src && src.trim() && failedSrc !== src)
  const initials = getInitials(name, email)

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-accent font-semibold text-accent-foreground select-none",
        SIZE_CLASSES[size],
        className
      )}
      aria-label={name || email || "User avatar"}
    >
      {showImage ? (
        <img
          src={src as string}
          alt={name || email || "Profile photo"}
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(src || null)}
        />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </div>
  )
}
