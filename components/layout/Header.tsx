"use client";
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { FaSignOutAlt, FaChevronLeft, FaBars } from 'react-icons/fa'
import { clearAuth, getUserRole } from '@/lib/auth'
import { getStoredUser } from '@/lib/auth-storage'
import NotificationCenter from '@/components/notifications/NotificationCenter'
import { getRouteConfig, getRouteTitle, MENU_SECTION_TITLES } from '@/constants/menu'
import { useLayoutStore } from '@/lib/stores/useLayoutStore'

const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  transport_admin: 'Transport Admin',
  transport: 'Transport',
  chef: 'Chef',
  supervisor: 'Supervisor',
}

export default function Header() {
  const pathname = usePathname()
  const router = useRouter()
  const toggleMobile = useLayoutStore((s) => s.toggleMobile)
  const [userRole, setUserRole] = useState<string | null>(null)
  const [username, setUsername] = useState<string>('')
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setUserRole(getUserRole())
    setUsername(getStoredUser()?.username || '')
    setNow(new Date())
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])

  const handleLogout = async () => {
    // Clear the httpOnly cookies on the server too, not just local state
    fetch('/api/auth/logout', { method: 'POST' }).catch(() => {})
    clearAuth()
    router.push('/login')
  }

  const route = getRouteConfig(pathname)
  const sectionTitle = route?.section ? MENU_SECTION_TITLES[route.section] : null
  const initials = (username || ROLE_LABELS[userRole || ''] || 'U').slice(0, 2).toUpperCase()

  return (
    <header className="app-header relative z-40 h-14 flex-shrink-0">
      <div className="h-full flex items-center gap-3 px-4 lg:px-6">
        {/* Mobile menu */}
        <button
          onClick={toggleMobile}
          className="lg:hidden -ml-1 p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          aria-label="Open menu"
        >
          <FaBars className="w-4 h-4" />
        </button>

        {pathname !== '/' && (
          <button
            onClick={() => router.back()}
            className="hidden sm:flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-slate-200/80 transition-all group"
            title="Go back"
            aria-label="Go back"
          >
            <FaChevronLeft className="w-3 h-3 group-hover:-translate-x-0.5 transition-transform" />
          </button>
        )}

        {/* Title — re-keyed per route so it animates in */}
        <div key={pathname} className="min-w-0 header-title-enter">
          {sectionTitle && (
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-600/80 leading-none mb-1 hidden sm:block">
              {sectionTitle}
            </div>
          )}
          <h1 className="text-[15px] font-semibold text-slate-900 leading-none truncate">
            {getRouteTitle(pathname)}
          </h1>
        </div>

        {/* Right */}
        <div className="ml-auto flex items-center gap-2">
          {now && (
            <div className="hidden md:flex items-center gap-2 h-8 px-3 rounded-lg bg-slate-100/70 text-[11px] text-slate-500 tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.15)]" />
              {now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
              <span className="text-slate-300">·</span>
              {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
            </div>
          )}

          <NotificationCenter compact />

          <Link
            href="/profile"
            className="flex items-center gap-2 h-9 pl-1 pr-1 sm:pr-3 rounded-lg hover:bg-slate-100 transition-colors group"
            title="Profile settings"
          >
            <span className="w-7 h-7 rounded-md bg-gradient-to-br from-amber-500 to-red-700 text-white flex items-center justify-center text-[11px] font-semibold shadow-sm ring-1 ring-black/5">
              {initials}
            </span>
            <span className="hidden sm:flex flex-col text-left leading-tight">
              <span className="text-[12px] font-medium text-slate-800 group-hover:text-slate-950 max-w-[9rem] truncate">
                {username || 'My profile'}
              </span>
              <span className="text-[10px] text-slate-400">{ROLE_LABELS[userRole || ''] || 'User'}</span>
            </span>
          </Link>

          <button
            onClick={handleLogout}
            className="flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
            title="Sign out"
            aria-label="Sign out"
          >
            <FaSignOutAlt className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  )
}
