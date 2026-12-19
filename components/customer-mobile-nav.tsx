"use client"

import { usePathname } from "next/navigation"
import { MobileBottomNav } from "@/components/mobile-bottom-nav"

const HIDDEN_PREFIXES = [
  "/customer/landing",
  "/customer/login",
  "/customer/signup",
  "/customer/verify-otp",
  "/customer/onboarding",
  "/customer/onboarding-wizard",
]

export function CustomerMobileNav() {
  const pathname = usePathname() || ""
  if (pathname === "/customer" || HIDDEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return null
  }
  return <MobileBottomNav portal="customer" />
}
