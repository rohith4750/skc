import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { toast } from 'sonner'

export interface StoreEntry {
    id: string
    description: string
    amount: number
    recipient: string | null
    notes: string | null
    paymentDate: string
    paymentStatus: string
    paidAmount: number
    createdAt: string
}

export interface RoughBill {
    id: string
    date: string
    name: string
    plates: number
    rate: number
}

export interface StoreFormData {
    description: string
    amount: string
    recipient: string
    notes: string
    paymentDate: string
    paidAmount: string
    paymentStatus: 'pending' | 'partial' | 'paid'
}

export interface StoreCalculatorState {
    // Data state
    entries: StoreEntry[]
    loading: boolean
    saving: boolean

    // Filters
    searchTerm: string
    dateRange: { start: string; end: string }
    specificDate: string
    showFilters: boolean
    statusFilter: 'all' | 'paid' | 'pending'

    // Form state
    showForm: boolean
    editingId: string | null
    formData: StoreFormData

    // Calculator modal
    showCalc: boolean
    calcExpr: string

    // Delete confirmation
    deleteConfirm: { isOpen: boolean; id: string | null }

    // Rough bills manual estimator state (persisted)
    roughBills: RoughBill[]
    showRoughForm: boolean
    roughName: string
    roughPlates: string
    roughRate: string

    // Actions
    setEntries: (entries: StoreEntry[]) => void
    setLoading: (loading: boolean) => void
    setSaving: (saving: boolean) => void
    setSearchTerm: (term: string) => void
    setDateRange: (range: { start: string; end: string }) => void
    setSpecificDate: (date: string) => void
    setShowFilters: (show: boolean) => void
    setStatusFilter: (status: 'all' | 'paid' | 'pending') => void
    setShowForm: (show: boolean) => void
    setEditingId: (id: string | null) => void
    setFormData: (data: Partial<StoreFormData> | ((prev: StoreFormData) => StoreFormData)) => void
    resetForm: () => void
    setShowCalc: (show: boolean) => void
    setCalcExpr: (expr: string | ((prev: string) => string)) => void
    setDeleteConfirm: (confirm: { isOpen: boolean; id: string | null }) => void

    // Rough bills actions
    setRoughBills: (bills: RoughBill[]) => void
    setShowRoughForm: (show: boolean) => void
    setRoughName: (name: string) => void
    setRoughPlates: (plates: string) => void
    setRoughRate: (rate: string) => void
    addRoughBill: (bill: Omit<RoughBill, 'id'>) => void
    deleteRoughBill: (id: string) => void

    // Async Operations
    loadEntries: () => Promise<void>
    handleSubmit: (e: React.FormEvent) => Promise<void>
    confirmDelete: () => Promise<void>
    handleMarkAsPaid: (entry: StoreEntry) => Promise<void>
    clearFilters: () => void
    handleEdit: (entry: StoreEntry) => void
}

const initialFormData: StoreFormData = {
    description: '',
    amount: '',
    recipient: '',
    notes: '',
    paymentDate: new Date().toISOString().split('T')[0],
    paidAmount: '',
    paymentStatus: 'paid',
}

export const useStoreCalculatorStore = create<StoreCalculatorState>()(
    persist(
        (set, get) => ({
            entries: [],
            loading: false,
            saving: false,

            searchTerm: '',
            dateRange: { start: '', end: '' },
            specificDate: '',
            showFilters: false,
            statusFilter: 'all',

            showForm: false,
            editingId: null,
            formData: initialFormData,

            showCalc: false,
            calcExpr: '',

            deleteConfirm: { isOpen: false, id: null },

            roughBills: [],
            showRoughForm: false,
            roughName: '',
            roughPlates: '',
            roughRate: '',

            setEntries: (entries) => set({ entries }),
            setLoading: (loading) => set({ loading }),
            setSaving: (saving) => set({ saving }),
            setSearchTerm: (searchTerm) => set({ searchTerm }),
            setDateRange: (dateRange) => set({ dateRange }),
            setSpecificDate: (specificDate) => set({ specificDate }),
            setShowFilters: (showFilters) => set({ showFilters }),
            setStatusFilter: (statusFilter) => set({ statusFilter }),
            setShowForm: (showForm) => set({ showForm }),
            setEditingId: (editingId) => set({ editingId }),
            setFormData: (updater) =>
                set((state) => ({
                    formData: typeof updater === 'function' ? updater(state.formData) : { ...state.formData, ...updater },
                })),
            resetForm: () => set({ formData: { ...initialFormData, paymentDate: new Date().toISOString().split('T')[0] }, editingId: null, showForm: false }),
            setShowCalc: (showCalc) => set({ showCalc }),
            setCalcExpr: (updater) =>
                set((state) => ({
                    calcExpr: typeof updater === 'function' ? updater(state.calcExpr) : updater,
                })),
            setDeleteConfirm: (deleteConfirm) => set({ deleteConfirm }),

            setRoughBills: (roughBills) => set({ roughBills }),
            setShowRoughForm: (showRoughForm) => set({ showRoughForm }),
            setRoughName: (roughName) => set({ roughName }),
            setRoughPlates: (roughPlates) => set({ roughPlates }),
            setRoughRate: (roughRate) => set({ roughRate }),

            addRoughBill: (billData) => {
                const newBill: RoughBill = {
                    ...billData,
                    id: Math.random().toString(36).substring(2, 9),
                }
                set((state) => ({
                    roughBills: [...state.roughBills, newBill],
                    roughName: '',
                    roughPlates: '',
                    roughRate: '',
                    showRoughForm: false,
                }))
                toast.success('Rough bill added!')
            },

            deleteRoughBill: (id) => {
                set((state) => ({
                    roughBills: state.roughBills.filter((b) => b.id !== id),
                }))
                toast.success('Rough bill removed!')
            },

            loadEntries: async () => {
                try {
                    set({ loading: true })
                    const res = await fetch('/api/expenses')
                    if (!res.ok) throw new Error('Failed to fetch')
                    const allExpenses = await res.json()
                    const storeExpenses: StoreEntry[] = allExpenses
                        .filter((e: any) => e.category === 'store')
                        .map((e: any) => ({
                            id: e.id,
                            description: e.description || 'Store Expense',
                            amount: typeof e.amount === 'string' ? parseFloat(e.amount) : Number(e.amount || 0),
                            recipient: e.recipient,
                            notes: e.notes,
                            paymentDate: e.paymentDate,
                            paymentStatus: (e.paymentStatus || 'pending').toLowerCase(),
                            paidAmount: typeof e.paidAmount === 'string' ? parseFloat(e.paidAmount) : Number(e.paidAmount || 0),
                            createdAt: e.createdAt,
                        }))
                        .sort((a: StoreEntry, b: StoreEntry) => new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime())

                    set({ entries: storeExpenses })
                } catch (error) {
                    console.error('Failed to load store entries:', error)
                    toast.error('Failed to load store entries')
                } finally {
                    set({ loading: false })
                }
            },

            handleSubmit: async (e) => {
                e.preventDefault()
                const { formData, editingId, loadEntries, resetForm } = get()
                const amount = parseFloat(formData.amount)
                if (!formData.description.trim() || !amount || amount <= 0) {
                    toast.error('Please enter description and a valid amount')
                    return
                }

                set({ saving: true })
                try {
                    let finalPaidAmount = 0
                    if (formData.paymentStatus === 'pending') {
                        finalPaidAmount = 0
                    } else if (formData.paymentStatus === 'paid') {
                        finalPaidAmount = amount
                    } else {
                        finalPaidAmount = formData.paidAmount ? parseFloat(formData.paidAmount) : 0
                    }

                    const expenseData = {
                        orderId: null,
                        category: 'store',
                        amount: amount,
                        paidAmount: finalPaidAmount,
                        paymentStatus: formData.paymentStatus,
                        description: formData.description.trim(),
                        recipient: formData.recipient.trim() || null,
                        paymentDate: formData.paymentDate,
                        eventDate: null,
                        notes: formData.notes.trim() || null,
                        calculationDetails: null,
                        isBulkExpense: false,
                        bulkAllocations: null,
                        allocationMethod: null,
                    }

                    const url = editingId ? `/api/expenses/${editingId}` : '/api/expenses'
                    const method = editingId ? 'PUT' : 'POST'

                    const res = await fetch(url, {
                        method,
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(expenseData),
                    })

                    if (!res.ok) {
                        const err = await res.json()
                        throw new Error(err.error || 'Failed to save')
                    }

                    toast.success(editingId ? 'Entry updated!' : 'Entry added!')
                    resetForm()
                    await loadEntries()
                } catch (error: any) {
                    console.error('Failed to save:', error)
                    toast.error(error.message || 'Failed to save entry')
                } finally {
                    set({ saving: false })
                }
            },

            handleEdit: (entry) => {
                set({
                    formData: {
                        description: entry.description,
                        amount: entry.amount.toString(),
                        recipient: entry.recipient || '',
                        notes: entry.notes || '',
                        paymentDate: entry.paymentDate?.split('T')[0] || new Date().toISOString().split('T')[0],
                        paidAmount: entry.paidAmount?.toString() || '0',
                        paymentStatus: entry.paymentStatus as 'pending' | 'partial' | 'paid',
                    },
                    editingId: entry.id,
                    showForm: true,
                })
                if (typeof window !== 'undefined') {
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                }
            },

            confirmDelete: async () => {
                const { deleteConfirm, loadEntries } = get()
                if (!deleteConfirm.id) return
                try {
                    const res = await fetch(`/api/expenses/${deleteConfirm.id}`, { method: 'DELETE' })
                    if (!res.ok) throw new Error('Failed to delete')
                    toast.success('Entry deleted!')
                    set({ deleteConfirm: { isOpen: false, id: null } })
                    await loadEntries()
                } catch (error) {
                    console.error('Failed to delete:', error)
                    toast.error('Failed to delete entry')
                    set({ deleteConfirm: { isOpen: false, id: null } })
                }
            },

            handleMarkAsPaid: async (entry) => {
                const { loadEntries } = get()
                try {
                    const res = await fetch(`/api/expenses/${entry.id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            orderId: null,
                            category: 'store',
                            amount: entry.amount,
                            paidAmount: entry.amount,
                            paymentStatus: 'paid',
                            description: entry.description,
                            recipient: entry.recipient,
                            paymentDate: entry.paymentDate,
                            eventDate: null,
                            notes: entry.notes,
                            calculationDetails: null,
                        }),
                    })
                    if (!res.ok) throw new Error('Failed to update')
                    toast.success('Marked as paid!')
                    await loadEntries()
                } catch (error) {
                    console.error('Failed to mark as paid:', error)
                    toast.error('Failed to mark as paid')
                }
            },

            clearFilters: () =>
                set({
                    searchTerm: '',
                    dateRange: { start: '', end: '' },
                    specificDate: '',
                    statusFilter: 'all',
                }),
        }),
        {
            name: 'skc_store_calculator_storage',
            storage: createJSONStorage(() => localStorage),
            partialize: (state) => ({ roughBills: state.roughBills }),
        }
    )
)
