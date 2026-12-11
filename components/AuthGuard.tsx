'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { isLoggedIn, clearAuth } from '@/lib/auth-storage'
import { isPublicPath } from '@/lib/constants'
import {
  initSessionTimeout,
  clearSessionTimeout,
  setupSessionListeners,
} from '@/lib/session-manager'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import { canAccessRoute, menuData } from '@/constants/menu'

/** Current in-app location, used to come back here after (re-)login */
const currentLocation = () =>
  typeof window === 'undefined' ? '/' : window.location.pathname + window.location.search

const loginUrl = (reason?: string) => {
  const params = new URLSearchParams()
  const here = currentLocation()
  if (here && here !== '/' && !here.startsWith('/login')) params.set('redirect', here)
  if (reason) params.set('reason', reason)
  const qs = params.toString()
  return qs ? `/login?${qs}` : '/login'
}

/**
 * Validate the httpOnly session cookie. If the 1-hour access token has expired but the
 * refresh token (7/30 days) is still good, refresh silently and validate again — so a
 * reload never throws the user out (and back to the dashboard) just because an hour passed.
 */
async function validateSession(): Promise<any | null> {
  const validate = () => fetch('/api/auth/validate', { cache: 'no-store', credentials: 'same-origin' })
  let res = await validate()
  if (res.status === 401) {
    const refreshed = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
    if (!refreshed.ok) return null
    res = await validate()
  }
  if (!res.ok) return null
  const data = await res.json()
  return data?.isAuthenticated && data.user ? data : null
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [isLoading, setIsLoading] = useState(true)
  const [authenticated, setAuthenticated] = useState(false)
  const validatedRef = useRef(false)
  const mainRef = useRef<HTMLElement | null>(null)
  const pageRef = useRef<HTMLDivElement | null>(null)

  const handleTimeout = useCallback(() => {
    clearAuth()
    clearSessionTimeout()
    validatedRef.current = false
    router.push(loginUrl('timeout'))
  }, [router])

  // ── Auth / route guard ─────────────────────────────────────
  useEffect(() => {
    let cancelled = false

    const checkRouteAccess = () => {
      const userRole = localStorage.getItem('userRole')
      let permissions: string[] = []
      try {
        permissions = JSON.parse(localStorage.getItem('permissions') || '[]')
      } catch {}
      const currentRoute = menuData.find(
        (m) => m.route === pathname || (m.route !== '/' && pathname.startsWith(m.route))
      )
      return !currentRoute || canAccessRoute(currentRoute, userRole as any, permissions)
    }

    const run = async () => {
      if (isPublicPath(pathname)) {
        // The login page itself sends already-signed-in users to ?redirect (or the dashboard)
        validatedRef.current = false
        setAuthenticated(false)
        setIsLoading(false)
        return
      }

      if (!isLoggedIn()) {
        router.replace(loginUrl())
        return
      }

      // Validate once per page load; later in-app navigations only re-check permissions
      if (!validatedRef.current) {
        try {
          const data = await validateSession()
          if (cancelled) return
          if (!data) {
            clearAuth()
            router.replace(loginUrl('session_expired'))
            return
          }
          localStorage.setItem('userRole', data.user.role)
          localStorage.setItem('user', JSON.stringify(data.user))
          localStorage.setItem('permissions', JSON.stringify(data.permissions || []))
          validatedRef.current = true
        } catch {
          if (cancelled) return
          // Network hiccup: keep the user where they are instead of logging them out
          validatedRef.current = true
        }
      }

      if (!checkRouteAccess()) {
        router.replace('/profile?error=unauthorized')
        return
      }

      setAuthenticated(true)
      setIsLoading(false)
    }

    run()
    return () => {
      cancelled = true
    }
  }, [pathname, router])

  // ── Idle session timeout (set up once while signed in) ─────
  useEffect(() => {
    if (!authenticated) return
    initSessionTimeout(handleTimeout)
    const cleanup = setupSessionListeners(handleTimeout)
    return () => {
      cleanup()
      clearSessionTimeout()
    }
  }, [authenticated, handleTimeout])

  // ── Cinematic page transition + scroll reset on navigation ─
  useEffect(() => {
    if (!authenticated) return
    mainRef.current?.scrollTo({ top: 0 })
    const el = pageRef.current
    if (!el || prefersReducedMotion() || typeof el.animate !== 'function') return
    // Opacity only: any transform/filter here would turn the wrapper into the containing
    // block for `position: fixed` children (modals, sticky action bars) and make them jump.
    const anim = el.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 380,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    })
    return () => anim.cancel()
  }, [pathname, authenticated])

  if (isLoading) {
    return <SplashScreen />
  }

  if (isPublicPath(pathname)) {
    return <>{children}</>
  }

  if (!authenticated) {
    return <SplashScreen />
  }

  return (
    <div className="app-shell flex h-[100dvh] overflow-hidden">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <Header />
        <main ref={mainRef} id="app-main" className="app-canvas flex-1 overflow-y-auto overflow-x-hidden">
          <div ref={pageRef} className="min-h-full">
            {children}
          </div>
        </main>
        <Footer />
      </div>
    </div>
  )
}

function SplashScreen() {
  return (
    <div className="splash fixed inset-0 z-[200] flex items-center justify-center overflow-hidden" role="status" aria-live="polite">
      <div className="relative flex flex-col items-center">
        <div className="splash-ring relative w-28 h-28 rounded-full p-[3px]">
          <div className="w-full h-full rounded-full bg-[#0b0f17] flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-mark.webp"
              alt="SKC Caterers"
              width={96}
              height={96}
              className="splash-logo w-24 h-24 rounded-full object-contain"
            />
          </div>
        </div>
        <div className="mt-6 text-center">
          <div className="splash-title text-white text-lg font-semibold tracking-tight">SKC Caterers</div>
          <div className="mt-1 text-[10px] uppercase tracking-[0.3em] text-amber-300/60">Pure Vegetarian · Est. 1989</div>
        </div>
        <div className="mt-6 h-[2px] w-40 overflow-hidden rounded-full bg-white/10">
          <div className="splash-bar h-full w-1/3 rounded-full bg-gradient-to-r from-transparent via-amber-400 to-transparent" />
        </div>
        <span className="sr-only">Loading…</span>
      </div>
    </div>
  )
}
