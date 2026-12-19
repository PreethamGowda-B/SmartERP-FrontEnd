"use client"

import React, { useRef, useState } from "react"
import { Camera, Loader2, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { apiClient } from "@/lib/apiClient"
import customerApi from "@/lib/customerApi"
import { Button } from "@/components/ui/button"
import { UserAvatar } from "@/components/ui/user-avatar"

export interface AvatarUploadControlProps {
  name?: string | null
  email?: string | null
  avatarUrl?: string | null
  onChange?: (nextUrl: string | null) => void
  mode?: "staff" | "customer"
  subtitle?: string
}

/**
 * Reusable, backend-backed profile photo uploader/remover with initials fallback.
 * Uses /api/settings/avatar for staff (Owner/HR/Employee/Super Admin) and
 * /api/customer/profile/avatar for Customer Portal accounts.
 */
export function AvatarUploadControl({
  name,
  email,
  avatarUrl,
  onChange,
  mode = "staff",
  subtitle = "JPG, PNG, or WebP · Max 2 MB",
}: AvatarUploadControlProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [busy, setBusy] = useState(false)

  const handleSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Please choose a JPG, PNG, or WebP image.")
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Profile photo must be 2 MB or smaller.")
      return
    }

    const formData = new FormData()
    formData.append("avatar", file)
    setBusy(true)
    try {
      let nextUrl: string | null = null
      if (mode === "customer") {
        const res = await customerApi.post("/api/customer/profile/avatar", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        })
        nextUrl = res?.data?.avatar_url || null
      } else {
        const res = await apiClient("/api/settings/avatar", {
          method: "POST",
          body: formData,
        })
        nextUrl = res?.avatar_url || null
      }
      if (nextUrl) {
        onChange?.(nextUrl)
        toast.success("Profile photo updated.")
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Could not upload profile photo.")
    } finally {
      setBusy(false)
    }
  }

  const handleRemove = async () => {
    setBusy(true)
    try {
      if (mode === "customer") {
        await customerApi.delete("/api/customer/profile/avatar")
      } else {
        await apiClient("/api/settings/avatar", { method: "DELETE" })
      }
      onChange?.(null)
      toast.success("Profile photo removed.")
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Could not remove profile photo.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3.5 min-w-0">
        <UserAvatar name={name} email={email} src={avatarUrl} size="lg" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground truncate">
            Profile Photo
          </p>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleSelect}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {busy ? (
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
          ) : (
            <Camera className="mr-1.5 h-3.5 w-3.5" />
          )}
          {avatarUrl ? "Change Photo" : "Upload Photo"}
        </Button>
        {avatarUrl && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={handleRemove}
          >
            <Trash2 className="mr-1.5 h-3.5 w-3.5 text-destructive" />
            Remove
          </Button>
        )}
      </div>
    </div>
  )
}
