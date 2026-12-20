import useAuth from "@/store/auth"
import { ComponentType, useEffect } from "react"
import { usePathname } from 'next/navigation'
import { useRouter } from 'next/navigation';
import { findFeatureLink } from "@/lib/features/match";

function withAuth<T extends object>(Compt: ComponentType<T>) {
  return function WrappedComponent(props: T) {
    const loggedIn = useAuth((state) => state.loggedIn)
    const isSuperAdmin = useAuth((state) => state.isSuperAdmin)
    const pages = useAuth((state) => state.pages)
    const featureLinks = useAuth((state) => state.featureLinks)
    const hasHydrated = useAuth((s) => s._hasHydrated)
    const pathname = usePathname()
    const router = useRouter()

    const normalizedPath = pathname.endsWith('/') && pathname.length > 1 ? pathname.slice(0, -1) : pathname
    const matchedLink = findFeatureLink(featureLinks || [], normalizedPath)
    const pageDenied =
      loggedIn &&
      !isSuperAdmin &&
      normalizedPath !== '/dashboard' &&
      matchedLink !== null &&
      !(pages[matchedLink] && pages[matchedLink].includes('view'))

    useEffect(() => {
      if (hasHydrated) {
        if (!loggedIn && pathname !== '/login') {
          router.replace('/login')
        }
        else if (pageDenied) {
          router.replace('/dashboard')
        }
      }
    }, [hasHydrated, loggedIn, pathname, pageDenied, router])

    if (!hasHydrated) return null
    if (!loggedIn && pathname !== '/login') return null
    if (pageDenied) return null

    return <Compt {...props} />
  }
}

export default withAuth
