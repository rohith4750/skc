import { create } from 'zustand'
import { Order } from '@/types'
import { toast } from 'sonner'

interface OrderState {
    orders: Order[]
    selectedOrderIds: string[]
    loading: boolean
    backgroundLoading: boolean
    isInitialized: boolean
    lastFetched: number | null
    searchTerm: string

    setOrders: (orders: Order[]) => void
    setSelectedOrderIds: (ids: string[] | ((prev: string[]) => string[])) => void
    toggleOrderSelection: (id: string) => void
    clearSelectedOrders: () => void
    setSearchTerm: (term: string) => void

    fetchOrders: (options?: { force?: boolean }) => Promise<void>
    deleteOrder: (id: string) => Promise<boolean>
    updateOrderStatus: (id: string, status: string) => Promise<boolean>
}

export const useOrderStore = create<OrderState>((set, get) => ({
    orders: [],
    selectedOrderIds: [],
    loading: false,
    backgroundLoading: false,
    isInitialized: false,
    lastFetched: null,
    searchTerm: '',

    setOrders: (orders) => set({ orders }),
    setSelectedOrderIds: (updater) =>
        set((state) => ({
            selectedOrderIds: typeof updater === 'function' ? updater(state.selectedOrderIds) : updater,
        })),

    toggleOrderSelection: (id) =>
        set((state) => {
            const exists = state.selectedOrderIds.includes(id)
            return {
                selectedOrderIds: exists
                    ? state.selectedOrderIds.filter((orderId) => orderId !== id)
                    : [...state.selectedOrderIds, id],
            }
        }),

    clearSelectedOrders: () => set({ selectedOrderIds: [] }),
    setSearchTerm: (searchTerm) => set({ searchTerm }),

    fetchOrders: async (options) => {
        const { isInitialized } = get()
        const force = options?.force ?? false

        // If we already have data and not forcing, render immediately and fetch quietly in background
        if (isInitialized && !force) {
            set({ backgroundLoading: true })
        } else {
            set({ loading: true })
        }

        try {
            const res = await fetch('/api/orders')
            if (!res.ok) throw new Error('Failed to fetch orders')
            const data = await res.json()
            set({
                orders: data,
                isInitialized: true,
                lastFetched: Date.now(),
            })
        } catch (error) {
            console.error('Failed to fetch orders:', error)
            if (!isInitialized) {
                toast.error('Failed to load orders')
            }
        } finally {
            set({ loading: false, backgroundLoading: false })
        }
    },

    deleteOrder: async (id: string) => {
        const previousOrders = get().orders
        // Optimistic UI update
        set((state) => ({
            orders: state.orders.filter((o) => o.id !== id),
            selectedOrderIds: state.selectedOrderIds.filter((selectedId) => selectedId !== id),
        }))

        try {
            const res = await fetch(`/api/orders/${id}`, { method: 'DELETE' })
            if (!res.ok) throw new Error('Failed to delete order')
            toast.success('Order deleted')
            return true
        } catch (error: any) {
            // Rollback state on error
            set({ orders: previousOrders })
            console.error('Delete order failed:', error)
            toast.error(error.message || 'Failed to delete order')
            return false
        }
    },

    updateOrderStatus: async (id: string, status: string) => {
        const previousOrders = get().orders
        // Optimistic UI update
        set((state) => ({
            orders: state.orders.map((o) => (o.id === id ? { ...o, status: status as any } : o)),
        }))

        try {
            const res = await fetch(`/api/orders/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status }),
            })
            if (!res.ok) throw new Error('Failed to update status')
            toast.success('Order status updated')
            return true
        } catch (error: any) {
            // Rollback on failure
            set({ orders: previousOrders })
            console.error('Update status failed:', error)
            toast.error(error.message || 'Failed to update order status')
            return false
        }
    },
}))
