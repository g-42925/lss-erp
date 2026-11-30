"use client"

import { useEffect } from 'react'

export function PWAInstaller() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
    let cancelled = false

    const register = async () => {
      try {
        // next-pwa sudah mendaftarkan SW saat build; daftarkan ulang hanya bila
        // belum ada, supaya registrasi tidak terlewat ketika event load sudah lewat.
        const existing = await navigator.serviceWorker.getRegistration()
        if (cancelled || existing) return
        const registration = await navigator.serviceWorker.register('/sw.js')
        console.log('Service Worker registered with scope:', registration?.scope)
      } catch (err) {
        console.error('Service Worker registration failed:', err)
      }
    }

    if (document.readyState === 'complete') {
      void register()
    } else {
      window.addEventListener('load', register, { once: true })
    }

    return () => {
      cancelled = true
      window.removeEventListener('load', register)
    }
  }, [])

  return null
}
