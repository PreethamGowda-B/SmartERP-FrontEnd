"use client"
import { useNavLoading } from "./nav-loading-context"

export default function PageTransition() {
  const { loadingId } = useNavLoading()

  if (!loadingId) return null

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-[9999] h-0.5 bg-primary/15 overflow-hidden pointer-events-none"
    >
      <div className="h-full w-full bg-primary origin-left erp-progress-bar" />
    </div>
  )
}
