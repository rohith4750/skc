import { create } from 'zustand'
import { Expense, Order, BulkAllocation } from '@/types'
import { toast } from 'sonner'

export interface WorkforceMember {
    id: string
    name: string
    role: string
    isActive: boolean
}

interface ExpenseState {
    expenses: Expense[]
    orders: Order[]
    workforce: WorkforceMember[]
    loading: boolean
    backgroundLoading: boolean
    isInitialized: boolean
    saving: boolean

    // Filters
    selectedOrder: string
    selectedCategory: string
    searchTerm: string
    selectedMonth: number
    selectedYear: number
    filterDate: string
    viewMode: 'events' | 'items'

    // Actions
    setExpenses: (expenses: Expense[]) => void
    setOrders: (orders: Order[]) => void
    setWorkforce: (workforce: WorkforceMember[]) => void
    setLoading: (loading: boolean) => void
    setSaving: (saving: boolean) => void

    setSelectedOrder: (orderId: string) => void
    setSelectedCategory: (category: string) => void
    setSearchTerm: (term: string) => void
    setSelectedMonth: (month: number) => void
    setSelectedYear: (year: number) => void
    setFilterDate: (date: string) => void
    setViewMode: (mode: 'events' | 'items') => void

    // Async data operations
    fetchExpensesData: (options?: { force?: boolean }) => Promise<void>
    deleteExpense: (id: string) => Promise<boolean>
    clearAllFilters: () => void
}

export const useExpenseStore = create<ExpenseState>((set, get) => ({
    expenses: [],
    orders: [],
    workforce: [],
    loading: false,
    backgroundLoading: false,
    isInitialized: false,
    saving: false,

    selectedOrder: 'all',
    selectedCategory: 'all',
    searchTerm: '',
    selectedMonth: new Date().getMonth() + 1,
    selectedYear: new Date().getFullYear(),
    filterDate: '',
    viewMode: 'events',

    setExpenses: (expenses) => set({ expenses }),
    setOrders: (orders) => set({ orders }),
    setWorkforce: (workforce) => set({ workforce }),
    setLoading: (loading) => set({ loading }),
    setSaving: (saving) => set({ saving }),

    setSelectedOrder: (selectedOrder) => set({ selectedOrder }),
    setSelectedCategory: (selectedCategory) => set({ selectedCategory }),
    setSearchTerm: (searchTerm) => set({ searchTerm }),
    setSelectedMonth: (selectedMonth) => set({ selectedMonth }),
    setSelectedYear: (selectedYear) => set({ selectedYear }),
    setFilterDate: (filterDate) => set({ filterDate }),
    setViewMode: (viewMode) => set({ viewMode }),

    fetchExpensesData: async (options) => {
        const { isInitialized } = get()
        const force = options?.force ?? false

        if (isInitialized && !force) {
            set({ backgroundLoading: true })
        } else {
            set({ loading: true })
        }

        try {
            const [expensesRes, ordersRes, workforceRes] = await Promise.allSettled([
                fetch('/api/expenses'),
                fetch('/api/orders'),
                fetch('/api/workforce'),
            ])

            if (expensesRes.status === 'fulfilled' && expensesRes.value.ok) {
                const expensesData = await expensesRes.value.json()
                set({ expenses: expensesData })
            }

            if (ordersRes.status === 'fulfilled' && ordersRes.value.ok) {
                const ordersData = await ordersRes.value.json()
                set({ orders: ordersData })
            }

            if (workforceRes.status === 'fulfilled' && workforceRes.value.ok) {
                const wfData = await workforceRes.value.json()
                const activeWf = (wfData.workforce || []).filter((m: any) => m.isActive)
                set({ workforce: activeWf })
            }

            set({ isInitialized: true })
        } catch (error) {
            console.error('Failed to load expenses data:', error)
            if (!isInitialized) {
                toast.error('Failed to load data')
            }
        } finally {
            set({ loading: false, backgroundLoading: false })
        }
    },

    deleteExpense: async (id: string) => {
        try {
            const res = await fetch(`/api/expenses/${id}`, { method: 'DELETE' })
            if (!res.ok) throw new Error('Failed to delete expense')
            toast.success('Expense deleted!')
            set((state) => ({
                expenses: state.expenses.filter((e) => e.id !== id),
            }))
            return true
        } catch (error: any) {
            console.error('Delete expense failed:', error)
            toast.error(error.message || 'Failed to delete expense')
            return false
        }
    },

    clearAllFilters: () =>
        set({
            selectedOrder: 'all',
            selectedCategory: 'all',
            searchTerm: '',
            filterDate: '',
            selectedMonth: new Date().getMonth() + 1,
            selectedYear: new Date().getFullYear(),
        }),
}))
