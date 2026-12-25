"use client"
import { getApiOrigin } from "@/lib/api-environment.mjs";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react"
import { useAuth } from "./auth-context"
import { toast } from "sonner"
import { usePathname, useRouter } from "next/navigation"
import { apiClient, getAuthToken, getValidAccessToken } from "@/lib/apiClient"
import { logger } from "@/lib/logger"
import { playEnterpriseChime } from "@/lib/sound-chime"
import { browserPushStatus as getBrowserPushStatus, pushPrincipal, registerBrowserPush, revokeBrowserPush, allowBrowserPush, storedPushPrincipalMatches, type BrowserPushStatus } from "@/lib/browser-push"
import { mergeNotificationsById, notificationIdentity } from "@/lib/notification-dedupe"

export interface Notification {
  id: string
  type: "job" | "material_request" | "payroll" | "message" | "chat_message" | string
  title: string
  message: string
  created_at: string
  read: boolean
  priority: "low" | "medium" | "high" | "urgent" | string
  data?: any // Additional data for the notification
}

// Callback type for MessagingContext to receive SSE events
export type MessagingSSEHandler = (event: { type: string; data: unknown }) => void

interface NotificationContextType {
  notifications: Notification[]
  addNotification: (notification: Omit<Notification, "id" | "created_at" | "read">) => void
  markAsRead: (id: string) => Promise<void>
  markAllAsRead: () => Promise<void>
  getUnreadCount: () => number
  refreshNotifications: () => Promise<void>
  isConnected: boolean
  browserPushStatus: BrowserPushStatus
  enableBrowserPush: () => Promise<void>
  disableBrowserPush: () => Promise<void>
  isMuted: boolean
  toggleMute: () => void
  registerMessagingHandler: (handler: MessagingSSEHandler) => void
  unregisterMessagingHandler: () => void
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined)

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [isMuted, setIsMuted] = useState<boolean>(false)

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsMuted(localStorage.getItem("smarterp_sound_muted") === "true")
    }
  }, [])

  const { user, isLoading } = useAuth()
  const pathname = usePathname()
  const isCustomerRoute = pathname?.startsWith("/customer") ?? false
  const router = useRouter()
  const sseConnectionRef = useRef<EventSource | null>(null)
  const sseRetryCountRef = useRef(0)
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [reconnectTrigger, setReconnectTrigger] = useState(0)
  const [isConnected, setIsConnected] = useState(false)
  const messagingHandlerRef = useRef<MessagingSSEHandler | null>(null)
  const seenNotificationIdsRef = useRef<Set<string>>(new Set())
  const isMutedRef = useRef(isMuted)
  const userRef = useRef(user)
  const routerRef = useRef(router)
  useEffect(() => { isMutedRef.current = isMuted }, [isMuted])
  useEffect(() => { userRef.current = user }, [user])
  useEffect(() => { routerRef.current = router }, [router])
  const notificationOwnerKey = user
    ? `${String(user.id)}:${String((user as any).companyId ?? (user as any).company_id ?? "")}`
    : null
  const notificationOwnerKeyRef = useRef<string | null>(notificationOwnerKey)

  useEffect(() => {
    if (notificationOwnerKeyRef.current === notificationOwnerKey) return
    notificationOwnerKeyRef.current = notificationOwnerKey
    seenNotificationIdsRef.current.clear()
    setNotifications([])
  }, [notificationOwnerKey])

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev
      if (typeof window !== "undefined") {
        localStorage.setItem("smarterp_sound_muted", String(next))
      }
      return next
    })
  }, [])

  const registerMessagingHandler = useCallback((handler: MessagingSSEHandler) => {
    messagingHandlerRef.current = handler
  }, [])

  const unregisterMessagingHandler = useCallback(() => {
    messagingHandlerRef.current = null
  }, [])

  // Fetch notifications from backend
  const fetchNotifications = useCallback(async () => {
    if (isCustomerRoute) {
      setNotifications([])
      return
    }
    if (isLoading || !user || !getAuthToken()) return
    if (user.role !== "super_admin" && !user.company_id && !user.companyId) return
    try {
      const data = await apiClient("/api/notifications")
      if (notificationOwnerKeyRef.current !== notificationOwnerKey) return
      const parsed = Array.isArray(data) ? data.map((n: any) => {
        let parsedData = n.data
        if (typeof parsedData === "string") {
          try { parsedData = JSON.parse(parsedData) } catch {}
        }
        return { ...n, data: parsedData }
      }) : []
      for (const notification of parsed) {
        const id = notificationIdentity(notification)
        if (id !== null) seenNotificationIdsRef.current.add(id)
      }
      setNotifications((current) => mergeNotificationsById(parsed, current))
      logger.log(`✅ Fetched ${parsed.length} notifications`)
    } catch (error: any) {
      const isAuthErr = error?.status === 401 || error?.status === '401' || error?.message === "Authentication required"
      const isAbortErr = error?.name === "AbortError" || error?.message?.toLowerCase()?.includes("cancelled") || error?.message?.toLowerCase()?.includes("aborted")
      if (!isAuthErr && !isAbortErr) {
        logger.warn("⚠️ Notifications temporarily unavailable:", error?.message || error)
      }
    }
  }, [user, isLoading, isCustomerRoute, notificationOwnerKey])

  const fetchNotificationsRef = useRef(fetchNotifications)
  useEffect(() => { fetchNotificationsRef.current = fetchNotifications }, [fetchNotifications])
  const [browserPushStatus,setBrowserPushStatus]=useState<BrowserPushStatus>("unsupported")
  const principal=pushPrincipal(user)
  const currentPrincipalRef=useRef(principal)
  currentPrincipalRef.current=principal
  const refreshBrowserPush=useCallback(async()=>{
    const active=pushPrincipal(userRef.current)
    if(isCustomerRoute||isLoading||!active||!storedPushPrincipalMatches(active)){setBrowserPushStatus("unsupported");return}
    const current=()=>{const p=currentPrincipalRef.current;return p?.id===active.id&&p?.companyId===active.companyId&&p?.role===active.role}
    const status=getBrowserPushStatus(active)
    setBrowserPushStatus(status)
    if(status==="connecting"){
      const result=await registerBrowserPush(active,current)
      if(current())setBrowserPushStatus(result)
    }
  },[isCustomerRoute,isLoading,notificationOwnerKey])

  useEffect(()=>{
    if(isLoading)return
    void refreshBrowserPush()
    const whenVisible=()=>{if(document.visibilityState==="visible")void refreshBrowserPush()}
    document.addEventListener("visibilitychange",whenVisible)
    window.addEventListener("online",whenVisible)
    const onStorage=(event:StorageEvent)=>{if(event.key==="smarterp_user"||event.key===null)void refreshBrowserPush()}
    window.addEventListener("storage",onStorage)
    return()=>{document.removeEventListener("visibilitychange",whenVisible);window.removeEventListener("online",whenVisible);window.removeEventListener("storage",onStorage)}
  },[refreshBrowserPush,isLoading])

  const enableBrowserPush=useCallback(async()=>{
    const active=pushPrincipal(userRef.current)
    if(!active||isCustomerRoute)return
    allowBrowserPush(active)
    if(typeof window!=="undefined"&&"Notification" in window&&Notification.permission==="default"){
      try{await Notification.requestPermission()}catch{}
    }
    await refreshBrowserPush()
  },[isCustomerRoute,refreshBrowserPush])

  const disableBrowserPush=useCallback(async()=>{
    const active=pushPrincipal(userRef.current)
    if(!active)return
    setBrowserPushStatus("connecting")
    await revokeBrowserPush(active,true)
    setBrowserPushStatus("disabled")
  },[])

  // Establish SSE connection for real-time notifications
  useEffect(() => {
    let isCancelled = false
    let activeEventSource: EventSource | null = null

    async function initSSE() {
      if (isCustomerRoute) {
        sseConnectionRef.current?.close()
        sseConnectionRef.current = null
        setNotifications([])
        setIsConnected(false)
        return
      }
      const activeUser = userRef.current
      if (!activeUser || (activeUser.role !== "super_admin" && !activeUser.company_id && !activeUser.companyId)) {
        if (sseConnectionRef.current) {
          sseConnectionRef.current.close()
          sseConnectionRef.current = null
        }
        setIsConnected(false)
        return
      }

      // Proactively ensure fresh, non-expired token before connecting
      const hasValidSession = Boolean(await getValidAccessToken())
      if (!hasValidSession || isCancelled) {
        setIsConnected(false)
        return
      }

      fetchNotificationsRef.current()

      const BACKEND_URL = getApiOrigin()
      const sseUrl = `${BACKEND_URL}/api/notifications/sse`
      const eventSource = new EventSource(sseUrl, {
        withCredentials: true,
      })
      activeEventSource = eventSource

      eventSource.onopen = () => {
        logger.log("📡 SSE connection established")
        sseRetryCountRef.current = 0
        setIsConnected(true)
      }

      eventSource.onmessage = (event) => {
        if(isCancelled||notificationOwnerKeyRef.current!==notificationOwnerKey)return
        try {
          const data = JSON.parse(event.data)

          if (data.type === "connected") {
            logger.log("✅ SSE connected:", data.message)
          } else if (data.type === "new_message" || data.type === "status_change" || data.type === "typing_indicator" || data.type === "receipt_update") {
            if (messagingHandlerRef.current) {
              messagingHandlerRef.current({ type: data.type, data: data.data })
            }
          } else if (data.type === "notification") {
            let notification = data.data
            const active=userRef.current
            const currentCompany=String(active?.companyId??active?.company_id??"")
            if(!active||!notification||String(notification.user_id??"")!==String(active.id)||String(notification.company_id??"")!==currentCompany)return
            if (notification && typeof notification.data === "string") {
              try { notification.data = JSON.parse(notification.data) } catch {}
            }
            logger.log("🔔 New notification received:", notification)

            // SSE may replay after reconnect or deliver an event already
            // included in the initial/polled API response. Use the persisted
            // notification ID only; identical text from distinct events stays
            // distinct.
            const notificationId = notificationIdentity(notification)
            const isDuplicateDelivery = notificationId !== null && seenNotificationIdsRef.current.has(notificationId)
            if (notificationId !== null) seenNotificationIdsRef.current.add(notificationId)

            if (!isDuplicateDelivery && typeof window !== "undefined") {
              window.dispatchEvent(new CustomEvent("smarterp:notification", { detail: notification }))
            }

            // 1. Update Notification Center state
            setNotifications((prev) => mergeNotificationsById([notification], prev))

            if (isDuplicateDelivery) return

            // 2. Play Crisp Web Audio Chime Sound (if not muted)
            if (!isMutedRef.current) {
              playEnterpriseChime()
            }

            // 3. Clean White Sonner Toast with Direct Action Link for all notification types
            const actionData = notification.data || {}
            const jobId = actionData.job_id || actionData.jobId || notification.job_id || (notification.type === "job" ? notification.id : null)
            const resolveDestination = () => {
              const role = String(userRef.current?.role || "").toLowerCase()
              if (actionData.url && typeof actionData.url === "string") return actionData.url
              const type = String(notification.type || "").toLowerCase()
              const title = String(notification.title || "").toLowerCase()
              if (type === "chat_message" || type === "message") {
                if (role === "employee") return jobId ? `/employee/messages?tab=jobs&jobId=${encodeURIComponent(jobId)}` : "/employee/messages"
                if (role === "customer") return jobId ? `/customer/job/${encodeURIComponent(jobId)}` : "/customer/messages"
                return jobId ? `/owner/messages?tab=jobs&jobId=${encodeURIComponent(jobId)}` : "/owner/messages"
              }
              if (type === "job" || jobId) {
                if (role === "employee") return "/employee/jobs"
                if (role === "customer") return `/customer/job/${encodeURIComponent(jobId)}`
                return jobId ? `/owner/jobs/${encodeURIComponent(jobId)}` : "/owner/jobs"
              }
              if (type.includes("material") || title.includes("material")) {
                return role === "employee" ? "/employee/materials" : "/owner/inventory"
              }
              if (type.includes("inventory") || type.includes("stock") || title.includes("stock")) {
                return role === "employee" ? "/employee/materials" : "/owner/inventory"
              }
              if (type.includes("payroll") || type.includes("salary") || title.includes("payroll")) {
                return role === "employee" ? "/employee/payroll" : "/owner/payroll"
              }
              if (type.includes("leave") || type.includes("hr") || title.includes("leave")) {
                return role === "employee" ? "/employee/hr-hub" : role === "hr" ? "/hr" : "/owner/hr"
              }
              if (type.includes("attendance") || type.includes("clock") || title.includes("attendance")) {
                return role === "employee" ? "/employee/time-tracking" : "/owner/attendance"
              }
              if (type.includes("invoice") || type.includes("payment") || title.includes("invoice") || title.includes("payment")) {
                return role === "customer" ? "/customer/invoices" : "/owner/invoices"
              }
              if (type.includes("warranty") || title.includes("warranty")) {
                return role === "employee" ? "/employee/machines" : "/owner/warranty"
              }
              if (type.includes("machine") || title.includes("machine")) {
                return role === "employee" ? "/employee/machines" : "/owner/machines"
              }
              if (type.includes("production") || type.includes("dispatch") || title.includes("production")) {
                return role === "employee" ? "/employee/production" : "/owner/production"
              }
              if (type.includes("employee") || title.includes("employee")) {
                return role === "employee" ? "/employee" : "/owner/employees"
              }
              if (type.includes("support") || type.includes("ticket")) {
                return role === "employee" ? "/employee/settings" : "/owner/settings?tab=support"
              }
              return role === "employee" ? "/employee" : role === "hr" ? "/hr" : role === "customer" ? "/customer/dashboard" : "/owner"
            }

            toast(notification.title || "New Notification", {
              description: notification.message || "",
              duration: 6000,
              action: {
                label: "View",
                onClick: () => {
                  routerRef.current.push(resolveDestination())
                },
              },
            })
          }
        } catch (error) {
          logger.error("❌ Error parsing SSE message:", error)
        }
      }

      eventSource.onerror = async () => {
        setIsConnected(false)
        eventSource.close()
        
        if (userRef.current && !isCancelled) {
          // If tab is in background or device is offline, do not spin in reconnect loop.
          // reconnectWhenActive will cleanly reconnect when the tab becomes active or internet returns.
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
          if (typeof navigator !== 'undefined' && !navigator.onLine) return

          // Re-validate token before scheduling reconnect
          await getValidAccessToken()
          if (isCancelled) return
          const delay = Math.min(1000 * (2 ** sseRetryCountRef.current), 30_000)
          sseRetryCountRef.current = Math.min(sseRetryCountRef.current + 1, 5)
          reconnectTimerRef.current = setTimeout(() => {
            if (!isCancelled) setReconnectTrigger(prev => prev + 1)
          }, delay)
        }
      }

      sseConnectionRef.current = eventSource
    }

    initSSE()

    // Listen for cross-app token refresh so SSE automatically reconnects with fresh token
    const handleTokenRefreshed = () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current)
      setReconnectTrigger(prev => prev + 1)
    }
    window.addEventListener("auth-token-refreshed", handleTokenRefreshed)
    const reconnectWhenActive = () => {
      if (!navigator.onLine || document.visibilityState !== "visible" || isCancelled || !userRef.current) return
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current)
      if (activeEventSource?.readyState !== EventSource.OPEN) setReconnectTrigger(prev => prev + 1)
    }
    window.addEventListener("online", reconnectWhenActive)
    document.addEventListener("visibilitychange", reconnectWhenActive)

    const pollInterval = setInterval(() => {
      if (userRef.current && typeof document !== 'undefined' && document.visibilityState === 'visible' && navigator.onLine) {
        fetchNotificationsRef.current()
      }
    }, 60000)

    return () => {
      isCancelled = true
      window.removeEventListener("auth-token-refreshed", handleTokenRefreshed)
      window.removeEventListener("online", reconnectWhenActive)
      document.removeEventListener("visibilitychange", reconnectWhenActive)
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current)
      if (activeEventSource) {
        activeEventSource.close()
      }
      if (sseConnectionRef.current) {
        sseConnectionRef.current.close()
        sseConnectionRef.current = null
      }
      clearInterval(pollInterval)
      setIsConnected(false)
      logger.log("📡 SSE connection closed")
    }
  }, [notificationOwnerKey, isLoading, isCustomerRoute, reconnectTrigger])

  const addNotification = (notificationData: Omit<Notification, "id" | "created_at" | "read">) => {
    const newNotification: Notification = {
      ...notificationData,
      id: Date.now().toString(),
      created_at: new Date().toISOString(),
      read: false,
    }
    setNotifications((prev) => mergeNotificationsById([newNotification], prev))
  }

  const markAsRead = async (id: string) => {
    try {
      await apiClient(`/api/notifications/${id}/read`, {
        method: "PATCH",
      })

      setNotifications((prev) =>
        prev.map((notification) => (notification.id === id ? { ...notification, read: true } : notification)),
      )
      toast.success("Notification marked as read.")
      logger.log(`✅ Notification ${id} marked as read`)
    } catch (error) {
      logger.error("❌ Error marking notification as read:", error)
      toast.error("Could not mark the notification as read. Please retry.")
    }
  }

  const markAllAsRead = async () => {
    try {
      await apiClient("/api/notifications/mark-all-read", {
        method: "PATCH",
      })

      setNotifications((prev) => prev.map((notification) => ({ ...notification, read: true })))
      toast.success("All notifications marked as read.")
      logger.log("✅ All notifications marked as read")
    } catch (error) {
      logger.error("❌ Error marking all as read:", error)
      toast.error("Could not mark notifications as read. Please retry.")
    }
  }

  const getUnreadCount = () => {
    return notifications.filter((n) => !n.read).length
  }

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        addNotification,
        markAsRead,
        markAllAsRead,
        getUnreadCount,
        refreshNotifications: fetchNotifications,
        isConnected,
        browserPushStatus,
        enableBrowserPush,
        disableBrowserPush,
        isMuted,
        toggleMute,
        registerMessagingHandler,
        unregisterMessagingHandler,
      }}
    >
      {children}
    </NotificationContext.Provider>
  )
}

export function useNotifications() {
  const context = useContext(NotificationContext)
  if (context === undefined) {
    throw new Error("useNotifications must be used within a NotificationProvider")
  }
  return context
}
