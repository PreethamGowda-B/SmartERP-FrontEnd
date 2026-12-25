import { getApiOrigin } from "@/lib/api-environment.mjs";
import { isSuperAdminPortalContext } from "@/lib/superadmin-routing.mjs"
import { setTokens, clearTokens } from "@/lib/apiClient"
import { logger } from "./logger"
import { safeLocalStorage } from "./storage"
export interface User {
  id: string
  email: string
  name: string
  role: "owner" | "employee" | "super_admin" | "hr"
  avatar?: string
  avatar_url?: string | null
  phone?: string
  position?: string
  department?: string
  accessToken?: string
  refreshToken?: string
  company_id?: string | number
  companyId?: string | number
  company_code?: string
  company_name?: string
}


export interface SignUpData {
  email: string
  password: string
  name: string
  role: "owner" | "employee" | "hr"
  phone?: string
  position?: string
  department?: string
  company_code?: string
}

export interface AuthState {
  user: User | null
  isLoading: boolean
}

export const signUp = async (userData: SignUpData): Promise<User | null> => {
  const apiUrl = getApiOrigin()
  logger.log("[v0] Attempting signup with backend:", apiUrl)

  const response = await fetch(`${apiUrl}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    mode: "cors",
    body: JSON.stringify(userData),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: "Signup failed" }))
    logger.error("[v0] Backend signup error:", error)
    throw new Error(error.message || "Signup failed")
  }

  const data = await response.json()
  const { user, company_code } = data
  logger.log("[v0] Backend signup successful:", user.email)

  const userWithMeta = { ...user, company_code: company_code || user.company_code }
  safeLocalStorage.setJSON("smarterp_user", userWithMeta)
  if (company_code) safeLocalStorage.setItem("company_code", company_code)

  return userWithMeta
}

export const signIn = async (email: string, password: string): Promise<User | null> => {
  try {
    const apiUrl = getApiOrigin()
    logger.log("[v0] Attempting login with backend:", apiUrl)

    const response = await fetch(`${apiUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      mode: "cors",
      body: JSON.stringify({ email, password }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: "Login failed" }))
      logger.error("[v0] Backend login error:", errorData)
      
      // 🚀 Handle account suspension with direct redirect
      if (errorData.error === "company_suspended") {
        if (typeof window !== "undefined") {
          window.location.href = "/suspended"
          return null
        }
      }
      
      // Throw with details if available (for suspension message)
      throw new Error(errorData.details || errorData.message || "Login failed")
    }

    const data = await response.json()
    const userDetails = data.user || data
    const isSuperAdmin = userDetails.role === 'super_admin'

    if (isSuperAdmin && typeof window !== "undefined" && !isSuperAdminPortalContext(window.location.hostname, window.location.pathname)) {
      throw new Error("Super Admin sign-in is available only at superadmin.prozync.in.")
    }

    // ✅ Store tokens in memory for Authorization header (cross-domain safe)
    if (data.accessToken && data.refreshToken) {
      setTokens(data.accessToken, data.refreshToken, isSuperAdmin)
    }

    // ✅ Store non-secret user profile only (never persist JWTs in localStorage)
    const userKey = isSuperAdmin ? "smarterp_admin_user" : "smarterp_user"
    const { accessToken: _at, refreshToken: _rt, ...safeUserDetails } = userDetails
    const userObj = {
      ...safeUserDetails,
    }
    safeLocalStorage.setJSON(userKey, userObj)
    if (typeof window !== "undefined") {
      try { sessionStorage.removeItem("smarterp_dismiss_sub_card"); } catch {}
    }

    return userObj
  } catch (error) {
    if (error instanceof Error) {
      logger.error("[v0] Authentication failed:", error.message)
    }
    throw error
  }
}


export const signOut = async (): Promise<void> => {
  if(typeof window!=="undefined"){
    const previousUser=getCurrentUser()
    // Stop old browser tabs from restoring an opted-in device while sign-out
    // revokes it. Memory credentials stay available for the scoped DELETE.
    safeLocalStorage.removeItem("smarterp_user")
    safeLocalStorage.removeItem("smarterp_admin_user")
    try{
      const {pushPrincipal,revokeBrowserPush}=await import("@/lib/browser-push")
      await Promise.race([revokeBrowserPush(pushPrincipal(previousUser)),new Promise<void>(resolve=>setTimeout(resolve,4000))])
    }catch{}
  }
  clearTokens()
  safeLocalStorage.removeItem("smarterp_user")
  safeLocalStorage.removeItem("smarterp_admin_user")
  if (typeof window !== "undefined") {
    try { sessionStorage.removeItem("smarterp_dismiss_sub_card"); } catch {}
    try { sessionStorage.removeItem("smarterp_admin_verified_uid"); } catch {}
    try {
      const keysToRemove: string[] = []
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)
        if (k && k.startsWith("smarterp:owner:metrics")) {
          keysToRemove.push(k)
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k))
    } catch {}

    // ✅ Notify Android bridge to clear native session immediately
    if ((window as any).Android?.logout) {
      (window as any).Android.logout()
    }
  }

  try {
    const apiUrl = getApiOrigin()
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null
    const timeoutId = controller ? setTimeout(() => controller.abort(), 3000) : null
    try {
      await fetch(`${apiUrl}/api/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        mode: "cors",
        signal: controller?.signal,
      }).catch(() => {
        // Ignore errors/timeouts during logout
      })
    } finally {
      if (timeoutId) clearTimeout(timeoutId)
    }
  } catch (error) {
    logger.error("Logout error:", error)
  }
}

export const getCurrentUser = (): User | null => {
  if (typeof window === "undefined") return null

  // Use the platform-admin session only on its dedicated host (or local
  // /superadmin development route). A configurable path slug must never turn
  // /owner or another company portal into an admin session.
  const pathname = window.location.pathname
  const hostname = window.location.hostname
  const isAdminPath = isSuperAdminPortalContext(hostname, pathname)

  if (isAdminPath) {
    const adminUser = safeLocalStorage.getJSON<User>("smarterp_admin_user")
    if (adminUser) return adminUser
  }

  return safeLocalStorage.getJSON<User>("smarterp_user")
}
