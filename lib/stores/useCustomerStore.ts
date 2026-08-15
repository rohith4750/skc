import { create } from 'zustand'
import { Customer } from '@/types'
import { Storage } from '@/lib/storage-api'
import { toast } from 'sonner'

interface CustomerState {
    customers: Customer[]
    loading: boolean
    backgroundLoading: boolean
    isInitialized: boolean
    searchTerm: string

    setSearchTerm: (term: string) => void
    fetchCustomers: (options?: { force?: boolean }) => Promise<void>
    deleteCustomer: (id: string) => Promise<boolean>
}

export const useCustomerStore = create<CustomerState>((set, get) => ({
    customers: [],
    loading: false,
    backgroundLoading: false,
    isInitialized: false,
    searchTerm: '',

    setSearchTerm: (searchTerm) => set({ searchTerm }),

    fetchCustomers: async (options) => {
        const { isInitialized } = get()
        const force = options?.force ?? false

        if (isInitialized && !force) {
            set({ backgroundLoading: true })
        } else {
            set({ loading: true })
        }

        try {
            const data = await Storage.getCustomers()
            set({
                customers: data,
                isInitialized: true,
            })
        } catch (error) {
            console.error('Failed to load customers:', error)
            if (!isInitialized) {
                toast.error('Failed to load customers')
            }
        } finally {
            set({ loading: false, backgroundLoading: false })
        }
    },

    deleteCustomer: async (id: string) => {
        const previousCustomers = get().customers
        set((state) => ({
            customers: state.customers.filter((c) => c.id !== id),
        }))

        try {
            const response = await fetch(`/api/customers/${id}`, { method: 'DELETE' })
            if (!response.ok) {
                const errorData = await response.json()
                throw new Error(errorData.details || errorData.error || 'Failed to delete customer')
            }
            toast.success('Customer deleted successfully!')
            return true
        } catch (error: any) {
            set({ customers: previousCustomers })
            console.error('Failed to delete customer:', error)
            toast.error(error.message || 'Failed to delete customer')
            return false
        }
    },
}))
