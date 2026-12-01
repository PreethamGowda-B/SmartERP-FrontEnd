"use client"
import { getApiOrigin } from "@/lib/api-environment.mjs";

import { useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Loader2 } from "lucide-react"
import { setTokens, logger } from "@/lib/apiClient"
import { isSuperAdminPortalContext } from "@/lib/superadmin-routing.mjs"

const API_BASE = getApiOrigin()

// ✅ SECURE OAuth callback — exchanges a short-lived one-time code for session cookies
// Tokens are NEVER passed through the URL (no browser history / Referer leak)
async function exchangeOAuthCode(code: string): Promise<{ user: any; accessToken?: string; refreshToken?: string } | null> {
    try {
        const res = await fetch(`${API_BASE}/api/auth/exchange-code`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ code }),
        })
        if (!res.ok) return null
        return await res.json()
    } catch (err) {
        logger.error("OAuth code exchange failed:", err)
        return null
    }
}

function CallbackContent() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const { setUser } = useAuth()

    useEffect(() => {
        const onSuperAdminHost = window.location.hostname.toLowerCase() === "superadmin.prozync.in"
        // `/login` is a legacy catch-all route that is reserved for the Super
        // Admin console. Staff OAuth failures must return to the staff portal.
        const loginPath = onSuperAdminHost ? "/superadmin/login" : "/auth/login"
        const code = searchParams.get("code")
        const errorParam = searchParams.get("error")

        if (errorParam) {
            router.replace(`${loginPath}?error=${encodeURIComponent(errorParam)}`)
            return
        }

        if (!code) {
            router.replace(`${loginPath}?error=missing_code`)
            return
        }

        // Fallback: handle legacy user param (non-Redis fallback path from backend)
        const userParam = searchParams.get("user")
        if (code === "fallback" && userParam) {
            try {
                const user = JSON.parse(decodeURIComponent(userParam))
                const isSuperAdmin = user.role === "super_admin"
                if (isSuperAdmin && !isSuperAdminPortalContext(window.location.hostname, window.location.pathname)) {
                    router.replace("/not-found")
                    return
                }
                if (onSuperAdminHost && !isSuperAdmin) {
                    router.replace("/superadmin/login?error=unauthorized")
                    return
                }
                const userKey = isSuperAdmin ? "smarterp_admin_user" : "smarterp_user"
                localStorage.setItem(userKey, JSON.stringify(user))
                setUser(user)
                // Note: no tokens available in fallback path — user will need to refresh on next load
                if (isSuperAdmin) {
                    router.replace("/superadmin")
                } else if (user.role === "owner") {
                    router.push("/owner")
                } else if (user.role === "hr") {
                    router.push("/hr")
                } else {
                    router.push("/employee")
                }
            } catch {
                router.replace(`${loginPath}?error=auth_failed`)
            }
            return
        }

        // Primary path: exchange the one-time code
        exchangeOAuthCode(code).then((result) => {
            if (!result || !result.user) {
                router.replace(`${loginPath}?error=auth_failed`)
                return
            }

            const user = result.user
            const isSuperAdmin = user.role === "super_admin"
            if (isSuperAdmin && !isSuperAdminPortalContext(window.location.hostname, window.location.pathname)) {
                router.replace("/not-found")
                return
            }
            if (onSuperAdminHost && !isSuperAdmin) {
                router.replace("/superadmin/login?error=unauthorized")
                return
            }

            // Store tokens in sessionStorage — same as regular email/password login
            // Without this, the auth context background refresh fires with no token and logs the user out
            if (result.accessToken && result.refreshToken) {
                setTokens(result.accessToken, result.refreshToken, isSuperAdmin)
            }

            // Store user profile for UI rendering only (no tokens in storage)
            const userKey = isSuperAdmin ? "smarterp_admin_user" : "smarterp_user"
            localStorage.setItem(userKey, JSON.stringify(user))

            setUser(user)

            // Use client-side navigation so in-memory access/refresh tokens (setTokens)
            // are preserved across the transition (window.location.href wipes memoryTokens).
            let target = "/owner"
            if (isSuperAdmin) {
                target = "/superadmin"
            } else if (user.role === "hr") {
                target = "/hr"
            } else if (user.role === "employee") {
                target = (user.company_id || user.companyId) ? "/employee" : "/employee/onboarding"
            }
            router.replace(target)
        })
    }, [router, searchParams, setUser])

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
            <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
            <h2 className="text-xl font-semibold mb-2">Authenticating...</h2>
            <p className="text-muted-foreground">Please wait while we log you in.</p>
        </div>
    )
}

export default function AuthCallbackPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin" />
            </div>
        }>
            <CallbackContent />
        </Suspense>
    )
}
