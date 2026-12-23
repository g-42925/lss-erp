"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import useAuth from "@/store/auth"

export function useAccessSync() {
  const hasHydrated = useAuth((s) => s._hasHydrated)
  const loggedIn = useAuth((s) => s.loggedIn)
  const setAccess = useAuth((s) => s.setAccess)
  const pathname = usePathname()

  useEffect(() => {
    if (!hasHydrated || !loggedIn) return

    let cancelled = false
    const sync = async () => {
      try {
        const res = await fetch("/api/web/access", { cache: "no-store" })
        if (!res.ok) return
        const json = await res.json()
        if (cancelled || json?.error || !json?.result) return
        setAccess({
          pages: json.result.pages || {},
          featureLinks: json.result.featureLinks || [],
          isSuperAdmin: json.result.isSuperAdmin,
        })
      } catch (e) {
        console.error("Gagal menyinkronkan akses:", e)
      }
    }

    sync()
    const onFocus = () => {
      sync()
    }
    window.addEventListener("focus", onFocus)

    return () => {
      cancelled = true
      window.removeEventListener("focus", onFocus)
    }
  }, [hasHydrated, loggedIn, setAccess, pathname])
}
