"use client"

import { useState, useEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { useNotifications } from "@/contexts/notification-context"
import { Bell, ShieldCheck, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export function NotificationPermissionPrompt() {
  const pathname = usePathname()
  const {user,isLoading}=useAuth()
  const {browserPushStatus,enableBrowserPush}=useNotifications()
  const [mounted, setMounted] = useState(false)
  const [showPrompt, setShowPrompt] = useState(false)
  const accountKey=user?String(user.id)+":"+String(user.companyId??user.company_id??""):null
  const dismissKey=accountKey?"smarterp:notification-prompt-dismissed:"+accountKey:null
  const dismissed=useRef<string|null>(null)
  const dismiss=()=>{
    dismissed.current=dismissKey
    if(dismissKey)try {sessionStorage.setItem(dismissKey,"1")} catch {}
    setShowPrompt(false)
  }

  useEffect(() => {
    setMounted(true)
    if (isLoading||!user||browserPushStatus!=="permission_required"||!/^(\/owner|\/employee|\/hr)(\/|$)/.test(pathname || "")) {
      setShowPrompt(false)
      return
    }
    if(!dismissKey||dismissed.current===dismissKey)return
    try {if(sessionStorage.getItem(dismissKey)==="1")return} catch {}
    // Check if browser supports notifications
    if (typeof window === "undefined" || !("Notification" in window)) return

    // Show prompt if permission is currently default (not yet asked)
    if (Notification.permission === "default") {
      // Delay prompt by 5 seconds to not annoy user immediately
      const timer = setTimeout(() => {
        setShowPrompt(true)
      }, 5000)
      return () => clearTimeout(timer)
    }
  }, [pathname,user,isLoading,browserPushStatus,dismissKey])

  const handleEnable = async () => {
    dismiss()
    await enableBrowserPush()
  }

  if (!mounted || !showPrompt) return null

  return (
    <Dialog open={showPrompt} onOpenChange={open=>{if(!open)dismiss();else setShowPrompt(true)}}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto bg-primary/10 p-3 rounded-full w-fit mb-4">
            <Bell className="h-6 w-6 text-primary animate-pulse" />
          </div>
          <DialogTitle className="text-center text-xl">Never Miss an Update</DialogTitle>
          <DialogDescription className="text-center pt-2">
            Allow Chrome notifications for job updates, attendance reminders, and payroll notices. In-app notifications remain available even if you decline.
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
          <div className="flex items-start gap-4">
            <div className="bg-blue-100 p-2 rounded-lg">
              <Zap className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="font-medium">Instant Jobs</p>
              <p className="text-sm text-muted-foreground">See new job assignments and task reminders.</p>
            </div>
          </div>
          
          <div className="flex items-start gap-4">
            <div className="bg-green-100 p-2 rounded-lg">
              <ShieldCheck className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="font-medium">Attendance and payroll updates</p>
              <p className="text-sm text-muted-foreground">Get reminders before your company’s late clock-in cutoff and alerts when payroll is available.</p>
            </div>
          </div>
        </div>

        <DialogFooter className="sm:justify-center gap-2">
          <Button variant="outline" onClick={dismiss}>
            Maybe Later
          </Button>
          <Button onClick={handleEnable}>
            Enable Notifications
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
