"use client"
import { getApiOrigin } from "@/lib/api-environment.mjs";

import type React from "react"

import { createContext, useContext, useEffect, useState } from "react"
import { type User, type AuthState, getCurrentUser, signOut } from "@/lib/auth"
import { setTokens, getRefreshToken, getAccessToken, isTokenExpired, refreshAccessToken, getLastRefreshOutcome } from "@/lib/apiClient"
import { isPublicRoute } from "@/lib/route-utils"
import { logger } from "@/lib/logger"
import * as Sentry from "@sentry/nextjs"

interface AuthContextType extends AuthState {
  signOut: () => Promise<void>
  setUser: (user: User | null) => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      try {
        const currentUser = getCurrentUser()
        const pathname = typeof window !== "undefined" ? window.location.pathname : ""
        const search = typeof window !== "undefined" ? window.location.search : ""
        const isPublic = isPublicRoute(pathname)
        const isExplicitSignup = pathname.startsWith("/auth") && new URLSearchParams(search).get("mode") === "signup"
        const at = getAccessToken()
        const rt = getRefreshToken()

        // 0. If user explicitly opened the signup flow, render the form immediately
        // without blocking on background session/token checks.
        if (isExplicitSignup) {
          if (isMounted) {
            setUser(null)
            setIsLoading(false)
          }
          return
        }

        // 1. If no user or tokens exist in storage, resolve loading immediately
        if (!currentUser && !at && !rt) {
          if (isMounted) {
            setUser(null)
            setIsLoading(false)
          }
          return
        }

        // 2. If on a public page (e.g. landing page `/`) and tokens are missing or already expired,
        // silently clear stale cached user state without calling signOut() / Android.logout()
        // or triggering unnecessary /api/auth/refresh 401 errors.
        if (isPublic && (!at || isTokenExpired(at)) && !rt) {
          if (currentUser) {
            try {
              localStorage.removeItem("smarterp_user")
              localStorage.removeItem("smarterp_admin_user")
            } catch {}
          }
          if (isMounted) {
            setUser(null)
            setIsLoading(false)
          }
          return
        }

        const apiUrl = getApiOrigin()

        // 3. If access token is still fresh, sync profile directly without prematurely rotating refresh token
        if (at && !isTokenExpired(at)) {
          if (currentUser && isMounted) {
            setUser(currentUser)
          }
          try {
            const meController = new AbortController()
            const meTimeoutId = setTimeout(() => meController.abort(), 3500)

            const meRes = await fetch(`${apiUrl}/api/auth/me`, {
              headers: { "Authorization": `Bearer ${at}` },
              credentials: "include",
              signal: meController.signal,
            })
            clearTimeout(meTimeoutId)

            if (meRes.ok && isMounted) {
              const rawFresh = await meRes.json()
              const freshUser = {
                ...rawFresh,
                ...(!("avatar_url" in rawFresh) && currentUser?.avatar_url ? { avatar_url: currentUser.avatar_url } : {}),
              }
              setUser(freshUser)
              const profileKey = freshUser.role === "super_admin" ? "smarterp_admin_user" : "smarterp_user"
              localStorage.setItem(profileKey, JSON.stringify(freshUser))
              if (freshUser.company_code) {
                localStorage.setItem("company_code", freshUser.company_code)
              }
              // Backfill avatar_url from /api/settings/profile if /api/auth/me did not include it
              if (!freshUser.avatar_url && freshUser.role !== "super_admin") {
                fetch(`${apiUrl}/api/settings/profile`, {
                  headers: { Authorization: `Bearer ${at}` },
                  credentials: "include",
                })
                  .then((r) => (r.ok ? r.json() : null))
                  .then((prof) => {
                    const p = prof?.user || prof?.profile || prof
                    if (isMounted && p?.avatar_url) {
                      setUser((prev) => {
                        const base = prev || freshUser
                        const enriched = { ...base, avatar_url: p.avatar_url }
                        try { localStorage.setItem(profileKey, JSON.stringify(enriched)) } catch {}
                        return enriched
                      })
                    }
                  })
                  .catch(() => {})
              }
              logger.log("[v0] ✅ Profile synced with latest DB state")
              if (isMounted) setIsLoading(false)
              return
            } else if (meRes.status === 401 || meRes.status === 403) {
              // Access token was rejected by server — fall through to refresh
              logger.log("[v0] Access token rejected by server, falling back to refresh")
            } else {
              // Non-auth error (e.g. 500, network offline) — preserve active session
              if (isMounted) setIsLoading(false)
              return
            }
          } catch {
            // Profile fetch timeout/failure — keep active cached user session
            if (isMounted) setIsLoading(false)
            return
          }
        }

        // 4. Token missing/expired or rejected — attempt refresh (using in-memory token or HttpOnly cookie).
        // Do NOT sign out just because in-memory `rt` is null after a hard page reload.
        try {
          const freshToken = await refreshAccessToken()

          if (!freshToken) {
            const refreshOutcome = getLastRefreshOutcome()
            if (refreshOutcome === "invalid" || refreshOutcome === "expired_inactivity") {
              if (isMounted) {
                setUser(null)
                setIsLoading(false)
              }
              return
            }

            // A network/server failure cannot establish that a refresh token
            // was revoked. Keep the cached portal session and let the user retry.
            if (refreshOutcome === "unavailable" || refreshOutcome === "pending") {
              if (currentUser && isMounted) setUser(currentUser)
              if (isMounted) setIsLoading(false)
              return
            }

            // If no usable credentials remain, this portal session is expired.
            const currentAt = getAccessToken()
            if (!currentAt || isTokenExpired(currentAt)) {
              logger.warn("[v0] Stored session has no usable refresh credential")
              await signOut()
              if (isMounted) {
                setUser(null)
                setIsLoading(false)
              }
            }
            return
          }

          if (isMounted) {
            // Fetch fresh profile with 3000ms timeout
            try {
              const meController = new AbortController()
              const meTimeoutId = setTimeout(() => meController.abort(), 3000)

              const meRes = await fetch(`${apiUrl}/api/auth/me`, {
                headers: { "Authorization": `Bearer ${freshToken}` },
                credentials: "include",
                signal: meController.signal,
              })
              clearTimeout(meTimeoutId)

              if (meRes.ok && isMounted) {
                const rawFresh = await meRes.json()
                const freshUser = {
                  ...rawFresh,
                  ...(!("avatar_url" in rawFresh) && currentUser?.avatar_url ? { avatar_url: currentUser.avatar_url } : {}),
                }
                setUser(freshUser)
                const profileKey = freshUser.role === "super_admin" ? "smarterp_admin_user" : "smarterp_user"
                localStorage.setItem(profileKey, JSON.stringify(freshUser))
                if (freshUser.company_code) {
                  localStorage.setItem("company_code", freshUser.company_code)
                }
                if (!freshUser.avatar_url && freshUser.role !== "super_admin") {
                  fetch(`${apiUrl}/api/settings/profile`, {
                    headers: { Authorization: `Bearer ${freshToken}` },
                    credentials: "include",
                  })
                    .then((r) => (r.ok ? r.json() : null))
                    .then((prof) => {
                      const p = prof?.user || prof?.profile || prof
                      if (isMounted && p?.avatar_url) {
                        setUser((prev) => {
                          const base = prev || freshUser
                          const enriched = { ...base, avatar_url: p.avatar_url }
                          try { localStorage.setItem(profileKey, JSON.stringify(enriched)) } catch {}
                          return enriched
                        })
                      }
                    })
                    .catch(() => {})
                }
                logger.log("[v0] ✅ Profile synced with latest DB state")
              } else if (currentUser && isMounted) {
                setUser(currentUser)
              }
            } catch {
              if (currentUser && isMounted) setUser(currentUser)
            }
          }
        } catch (fetchErr: any) {
          logger.warn("[v0] Token refresh timeout or network error — keeping cached user session:", fetchErr)
          if (currentUser && isMounted) setUser(currentUser)
        }
      } catch (err) {
        logger.error("[v0] Auth initialization error:", err)
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    initAuth()

    const handleProfileUpdated = (event: Event) => {
      const detail = (event as CustomEvent<Partial<User>>).detail
      if (!detail || !isMounted) return
      setUser((prev) => {
        if (!prev) return prev
        const next = { ...prev, ...detail }
        try {
          const profileKey = next.role === "super_admin" ? "smarterp_admin_user" : "smarterp_user"
          localStorage.setItem(profileKey, JSON.stringify(next))
        } catch {}
        return next
      })
    }
    window.addEventListener("smarterp:profile-updated", handleProfileUpdated)

    return () => {
      isMounted = false
      window.removeEventListener("smarterp:profile-updated", handleProfileUpdated)
    }
  }, [])

  // Sync with Sentry
  useEffect(() => {
    if (user) {
      Sentry.setUser({
        id: String(user.id),
        email: user.email,
        role: user.role,
        company_id: user.company_id
      })
    } else {
      Sentry.setUser(null)
    }
  }, [user])

  const handleSignOut = async () => {
    await signOut()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, signOut: handleSignOut, setUser }}>{children}</AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
