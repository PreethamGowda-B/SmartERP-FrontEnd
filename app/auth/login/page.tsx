"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { LoginForm } from "@/components/login-form"
import { Loader2 } from "lucide-react"
import { isSuperAdminPortalContext } from "@/lib/superadmin-routing.mjs"

export default function LoginPage() {
  const { user, isLoading } = useAuth()
  const router = useRouter()
  const [isSignupMode, setIsSignupMode] = useState(false)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const mode = new URLSearchParams(window.location.search).get("mode")
      setIsSignupMode(mode === "signup")
    }
  }, [])

  useEffect(() => {
    if (isSignupMode) return
    if (user && !isLoading) {
      if (user.role === "super_admin") {
        router.replace(isSuperAdminPortalContext(window.location.hostname, window.location.pathname) ? "/superadmin" : "/not-found")
      } else if (user.role === "owner") {
        router.push("/owner")
      } else if (user.role === "hr") {
        router.push("/hr")
      } else if (user.role === "employee") {
        router.push("/employee")
      }
    }
  }, [user, isLoading, isSignupMode, router])

  if (isLoading && !isSignupMode && user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  return <LoginForm />
}
