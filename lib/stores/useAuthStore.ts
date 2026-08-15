import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

export interface AuthUser {
    id?: string
    username: string
    role?: string
}

interface AuthState {
    user: AuthUser | null
    isAuthenticated: boolean
    isLoading: boolean

    setUser: (user: AuthUser | null) => void
    setIsAuthenticated: (status: boolean) => void
    setIsLoading: (loading: boolean) => void
    logout: () => void
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set) => ({
            user: null,
            isAuthenticated: false,
            isLoading: true,

            setUser: (user) => set({ user, isAuthenticated: !!user, isLoading: false }),
            setIsAuthenticated: (isAuthenticated) => set({ isAuthenticated }),
            setIsLoading: (isLoading) => set({ isLoading }),
            logout: () => set({ user: null, isAuthenticated: false, isLoading: false }),
        }),
        {
            name: 'skc_auth_storage',
            storage: createJSONStorage(() => localStorage),
            partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
        }
    )
)
