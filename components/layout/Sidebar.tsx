'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { FaAngleDoubleLeft, FaTimes } from 'react-icons/fa'
import type { UserRole } from '@/lib/auth-storage'
import { getPermissions, getUserRole } from '@/lib/auth'
import { getSidebarSections, matchesRoute } from '@/constants/menu'
import { MENU_ICON_MAP } from '@/constants/menu-icons'
import { useLayoutStore } from '@/lib/stores/useLayoutStore'

export default function Sidebar() {
  const pathname = usePathname()
  const { mobileOpen, setMobileOpen, collapsed, toggleCollapsed } = useLayoutStore()
  const [userRole, setUserRole] = useState<UserRole | null>(null)
  const [permissions, setPermissions] = useState<string[]>([])

  useEffect(() => {
    setUserRole(getUserRole())
    setPermissions(getPermissions())
  }, [])

  const sidebarSections = useMemo(
    () => getSidebarSections(userRole, permissions),
    [userRole, permissions]
  )

  // Close the off-canvas menu whenever the route changes
  useEffect(() => {
    setMobileOpen(false)
  }, [pathname, setMobileOpen])

  // Lock page scroll + allow Esc to close while the mobile menu is open
  useEffect(() => {
    if (!mobileOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMobileOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [mobileOpen, setMobileOpen])

  // The rail is a desktop-only mode; the mobile drawer always shows labels
  const rail = collapsed
  let itemIndex = 0

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className={`lg:hidden fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-sm transition-opacity duration-300 ${
          mobileOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={`sidebar-surface fixed lg:relative inset-y-0 left-0 z-[61] lg:z-30 flex flex-col h-[100dvh] lg:h-full flex-shrink-0
          w-72 ${rail ? 'lg:w-[4.75rem]' : 'lg:w-64 xl:w-72'}
          transition-[transform,width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]
          ${mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'}`}
        aria-label="Main navigation"
      >
        {/* ── Brand ─────────────────────────────── */}
        <div className={`relative flex items-center h-16 flex-shrink-0 border-b border-white/[0.06] ${rail ? 'lg:justify-center px-4 lg:px-0' : 'px-4'}`}>
          <Link href="/" className="flex items-center gap-3 min-w-0 group" title="SKC Caterers – Dashboard">
            <span className="brand-mark relative flex-shrink-0 w-11 h-11 rounded-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo-mark.webp"
                alt="SKC Caterers"
                width={44}
                height={44}
                decoding="async"
                className="relative z-10 w-11 h-11 rounded-full object-contain"
              />
            </span>
            <span className={`min-w-0 leading-tight transition-opacity duration-300 ${rail ? 'lg:hidden' : ''}`}>
              <span className="block text-[15px] font-semibold text-white tracking-tight truncate">SKC Caterers</span>
              <span className="block text-[10px] uppercase tracking-[0.18em] text-amber-300/70 truncate">Pure Veg · Est. 1989</span>
            </span>
          </Link>

          {/* Close (mobile) */}
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden ml-auto p-2 -mr-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
            aria-label="Close menu"
          >
            <FaTimes className="w-4 h-4" />
          </button>
        </div>

        {/* ── Navigation ────────────────────────── */}
        <nav className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 py-3 dark-scrollbar">
          {sidebarSections.map((section, sIdx) => (
            <div key={section.key} className={sIdx === 0 ? '' : 'mt-4'}>
              {rail ? (
                sIdx > 0 && <div className="hidden lg:block mx-3 mb-3 h-px bg-white/[0.06]" />
              ) : null}
              <div className={`px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500 ${rail ? 'lg:hidden' : ''}`}>
                {section.title}
              </div>

              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = MENU_ICON_MAP[item.icon!]
                  const isActive = matchesRoute(pathname, item.route)
                  const delay = Math.min(itemIndex++ * 22, 440)

                  return (
                    <li key={item.route} className="nav-item-enter" style={{ animationDelay: `${delay}ms` }}>
                      <Link
                        href={item.route}
                        title={rail ? item.name : undefined}
                        aria-current={isActive ? 'page' : undefined}
                        className={`nav-link group relative flex items-center gap-3 h-9 rounded-lg text-[13px] transition-colors duration-200
                          ${rail ? 'px-3 lg:justify-center lg:px-0' : 'px-3'}
                          ${isActive ? 'nav-link-active text-white' : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'}`}
                      >
                        <Icon
                          className={`w-4 h-4 flex-shrink-0 transition-all duration-300 ${
                            isActive ? 'text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.55)]' : 'group-hover:text-amber-300/90'
                          }`}
                        />
                        <span className={`truncate ${isActive ? 'font-medium' : ''} ${rail ? 'lg:hidden' : ''}`}>{item.name}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* ── Collapse toggle (desktop) ─────────── */}
        <div className="hidden lg:flex flex-shrink-0 border-t border-white/[0.06] p-3">
          <button
            onClick={toggleCollapsed}
            className={`flex items-center gap-3 h-9 w-full rounded-lg text-[12px] text-slate-500 hover:text-slate-200 hover:bg-white/[0.04] transition-colors ${
              rail ? 'justify-center' : 'px-3'
            }`}
            aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'}
            title={rail ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <FaAngleDoubleLeft className={`w-3.5 h-3.5 transition-transform duration-500 ${rail ? 'rotate-180' : ''}`} />
            {!rail && <span>Collapse</span>}
          </button>
        </div>
      </aside>
    </>
  )
}
