import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

/**
 * App-shell UI state shared by Sidebar + Header.
 * - mobileOpen: off-canvas sidebar on phones/tablets (not persisted)
 * - collapsed: desktop icon-rail mode (persisted per browser)
 */
interface LayoutState {
  mobileOpen: boolean
  collapsed: boolean
  setMobileOpen: (open: boolean) => void
  toggleMobile: () => void
  toggleCollapsed: () => void
}

export const useLayoutStore = create<LayoutState>()(
  persist(
    (set) => ({
      mobileOpen: false,
      collapsed: false,
      setMobileOpen: (mobileOpen) => set({ mobileOpen }),
      toggleMobile: () => set((s) => ({ mobileOpen: !s.mobileOpen })),
      toggleCollapsed: () => set((s) => ({ collapsed: !s.collapsed })),
    }),
    {
      name: 'skc-layout',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ collapsed: s.collapsed }),
    }
  )
)
