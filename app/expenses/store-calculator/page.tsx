"use client";
import { useEffect, useState, useMemo } from 'react'
import { formatCurrency, formatDate } from '@/lib/utils'
import {
    FaPlus,
    FaEdit,
    FaTrash,
    FaStore,
    FaSearch,
    FaCalendarAlt,
    FaTimes,
    FaArrowLeft,
    FaCheckCircle,
    FaExclamationCircle,
    FaClock,
    FaChartBar,
    FaFilter,
    FaReceipt,
    FaShoppingBasket
} from 'react-icons/fa'
import { toast } from 'sonner'
import Link from 'next/link'
import ConfirmModal from '@/components/ConfirmModal'
import { FaCalculator } from 'react-icons/fa'

interface StoreEntry {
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

export default function StoreCalculatorPage() {
    const [entries, setEntries] = useState<StoreEntry[]>([])
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)

    // Filters
    const [searchTerm, setSearchTerm] = useState('')
    const [dateRange, setDateRange] = useState({
        start: '',
        end: ''
    })
    const [specificDate, setSpecificDate] = useState('')
    const [showFilters, setShowFilters] = useState(false)
    const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending'>('all')

    // Form state
    const [showForm, setShowForm] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [formData, setFormData] = useState({
        description: '',
        amount: '',
        recipient: '',
        notes: '',
        paymentDate: new Date().toISOString().split('T')[0],
        paidAmount: '',
        paymentStatus: 'paid' as 'pending' | 'partial' | 'paid',
    })

    // Calculator state
    const [showCalc, setShowCalc] = useState(false)
    const [calcExpr, setCalcExpr] = useState('')

    const evaluateCalc = () => {
        try {
            const sanitized = calcExpr.replace(/[^0-9+\-*/().]/g, '')
            if (!sanitized) return
            const result = new Function(`return ${sanitized}`)()
            if (typeof result === 'number' && !isNaN(result)) {
                setCalcExpr(Number(result.toFixed(2)).toString())
            }
        } catch (e) {
            toast.error('Invalid expression')
        }
    }

    // Delete
    const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: string | null }>({
        isOpen: false,
        id: null,
    })

    // Rough bill manual estimator states
    const [roughBills, setRoughBills] = useState<Array<{
        id: string
        date: string
        name: string
        plates: number
        rate: number
    }>>([])
    const [showRoughForm, setShowRoughForm] = useState(false)
    const [roughName, setRoughName] = useState('')
    const [roughPlates, setRoughPlates] = useState('')
    const [roughRate, setRoughRate] = useState('')

    useEffect(() => {
        loadEntries()
        const stored = localStorage.getItem('store_rough_bills')
        if (stored) {
            try {
                setRoughBills(JSON.parse(stored))
            } catch (e) {
                console.error(e)
            }
        }
    }, [])

    const saveRoughBills = (newBills: any[]) => {
        setRoughBills(newBills)
        localStorage.setItem('store_rough_bills', JSON.stringify(newBills))
    }

    const handleAddRoughBill = () => {
        const platesNum = parseFloat(roughPlates) || 0
        const rateNum = parseFloat(roughRate) || 0
        if (!roughName.trim() || platesNum <= 0 || rateNum <= 0) {
            toast.error('Please enter name, plates and rate per plate')
            return
        }

        const targetDate = specificDate || dateRange.start || new Date().toISOString().split('T')[0]

        const newBill = {
            id: Math.random().toString(36).substring(2, 9),
            date: targetDate,
            name: roughName.trim(),
            plates: platesNum,
            rate: rateNum
        }

        saveRoughBills([...roughBills, newBill])
        setRoughName('')
        setRoughPlates('')
        setRoughRate('')
        setShowRoughForm(false)
        toast.success('Rough bill added!')
    }

    const handleDeleteRoughBill = (id: string) => {
        saveRoughBills(roughBills.filter(b => b.id !== id))
        toast.success('Rough bill removed!')
    }

    const loadEntries = async () => {
        try {
            setLoading(true)
            const res = await fetch('/api/expenses')
            if (!res.ok) throw new Error('Failed to fetch')
            const allExpenses = await res.json()
            // Filter only store category expenses
            const storeExpenses = allExpenses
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
            setEntries(storeExpenses)
        } catch (error) {
            console.error('Failed to load store entries:', error)
            toast.error('Failed to load store entries')
        } finally {
            setLoading(false)
        }
    }

    const baseFilteredEntries = useMemo(() => {
        let filtered = entries

        if (searchTerm) {
            const s = searchTerm.toLowerCase()
            filtered = filtered.filter(e =>
                e.description.toLowerCase().includes(s) ||
                e.recipient?.toLowerCase().includes(s) ||
                e.notes?.toLowerCase().includes(s)
            )
        }

        if (specificDate) {
            filtered = filtered.filter(e => {
                if (!e.paymentDate) return false
                const itemDateObj = new Date(e.paymentDate)
                const itemYear = itemDateObj.getFullYear()
                const itemMonth = String(itemDateObj.getMonth() + 1).padStart(2, '0')
                const itemDay = String(itemDateObj.getDate()).padStart(2, '0')
                const itemLocalDateStr = `${itemYear}-${itemMonth}-${itemDay}`
                return itemLocalDateStr === specificDate
            })
        } else if (dateRange.start || dateRange.end) {
            filtered = filtered.filter(e => {
                const d = new Date(e.paymentDate)
                if (dateRange.start && d < new Date(dateRange.start)) return false
                if (dateRange.end) {
                    const end = new Date(dateRange.end)
                    end.setHours(23, 59, 59, 999)
                    if (d > end) return false
                }
                return true
            })
        }
        return filtered
    }, [entries, searchTerm, dateRange, specificDate])

    const filteredEntries = useMemo(() => {
        if (statusFilter === 'all') return baseFilteredEntries

        return baseFilteredEntries.filter(e => {
            if (statusFilter === 'paid') return e.paymentStatus === 'paid'
            if (statusFilter === 'pending') return e.paymentStatus === 'pending' || e.paymentStatus === 'partial'
            return true
        })
    }, [baseFilteredEntries, statusFilter])

    const matchedRoughBills = useMemo(() => {
        return roughBills.filter(bill => {
            if (specificDate) {
                return bill.date === specificDate
            }
            if (dateRange.start || dateRange.end) {
                const d = new Date(bill.date)
                if (dateRange.start && d < new Date(dateRange.start)) return false
                if (dateRange.end) {
                    const end = new Date(dateRange.end)
                    end.setHours(23, 59, 59, 999)
                    if (d > end) return false
                }
                return true
            }
            return false
        })
    }, [roughBills, specificDate, dateRange])

    const totalRoughRevenue = useMemo(() => {
        return matchedRoughBills.reduce((sum, b) => sum + (b.plates * b.rate), 0)
    }, [matchedRoughBills])

    const totalAmount = useMemo(() => baseFilteredEntries.reduce((sum, e) => sum + e.amount, 0), [baseFilteredEntries])
    const totalPaid = useMemo(() => baseFilteredEntries.reduce((sum, e) => {
        const status = (e.paymentStatus || 'pending').toLowerCase()
        if (status === 'pending') return sum
        if (status === 'paid') return sum + e.amount
        return sum + (e.paidAmount || 0)
    }, 0), [baseFilteredEntries])
    const totalPending = totalAmount - totalPaid

    const { visibleTotal, visibleTotalLabel } = useMemo(() => {
        if (statusFilter === 'all') {
            return {
                visibleTotal: totalAmount,
                visibleTotalLabel: 'Grand Total'
            }
        }

        const total = filteredEntries.reduce((sum, e) => {
            if (statusFilter === 'pending') {
                const amount = e.amount || 0
                const paid = e.paidAmount || 0
                const status = (e.paymentStatus || 'pending').toLowerCase()

                if (status === 'paid') return sum
                if (status === 'pending') return sum + amount
                // partial
                return sum + (amount - paid)
            }
            if (statusFilter === 'paid') {
                const amount = e.amount || 0
                const paid = e.paidAmount || 0
                const status = (e.paymentStatus || 'pending').toLowerCase()

                if (status === 'pending') return sum
                if (status === 'paid') return sum + amount
                // partial
                return sum + paid
            }
            return sum + (e.amount || 0)
        }, 0)

        return {
            visibleTotal: total,
            visibleTotalLabel: statusFilter === 'pending' ? 'Total Pending' : 'Total Paid'
        }
    }, [filteredEntries, statusFilter, totalAmount])

    // Monthly breakdown
    const monthlyBreakdown = useMemo(() => {
        const monthly: Record<string, number> = {}
        baseFilteredEntries.forEach(e => {
            const month = new Date(e.paymentDate).toLocaleDateString('en-US', { year: 'numeric', month: 'short' })
            monthly[month] = (monthly[month] || 0) + e.amount
        })
        return Object.entries(monthly).slice(0, 6)
    }, [baseFilteredEntries])

    const resetForm = () => {
        setFormData({
            description: '',
            amount: '',
            recipient: '',
            notes: '',
            paymentDate: new Date().toISOString().split('T')[0],
            paidAmount: '',
            paymentStatus: 'paid',
        })
        setEditingId(null)
        setShowForm(false)
    }

    const handleEdit = (entry: StoreEntry) => {
        setFormData({
            description: entry.description,
            amount: entry.amount.toString(),
            recipient: entry.recipient || '',
            notes: entry.notes || '',
            paymentDate: entry.paymentDate?.split('T')[0] || new Date().toISOString().split('T')[0],
            paidAmount: entry.paidAmount?.toString() || '0',
            paymentStatus: entry.paymentStatus as 'pending' | 'partial' | 'paid',
        })
        setEditingId(entry.id)
        setShowForm(true)
        // Scroll to form
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        const amount = parseFloat(formData.amount)
        if (!formData.description.trim() || !amount || amount <= 0) {
            toast.error('Please enter description and a valid amount')
            return
        }

        setSaving(true)
        try {
            // Logic to determine final paid amount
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
            setSaving(false)
        }
    }

    const handleDelete = (id: string) => {
        setDeleteConfirm({ isOpen: true, id })
    }

    const confirmDelete = async () => {
        if (!deleteConfirm.id) return
        try {
            const res = await fetch(`/api/expenses/${deleteConfirm.id}`, { method: 'DELETE' })
            if (!res.ok) throw new Error('Failed to delete')
            toast.success('Entry deleted!')
            setDeleteConfirm({ isOpen: false, id: null })
            await loadEntries()
        } catch (error) {
            console.error('Failed to delete:', error)
            toast.error('Failed to delete entry')
            setDeleteConfirm({ isOpen: false, id: null })
        }
    }

    const handleMarkAsPaid = async (entry: StoreEntry) => {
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
    }

    const clearFilters = () => {
        setSearchTerm('')
        setDateRange({ start: '', end: '' })
        setSpecificDate('')
    }

    const statusConfig: Record<string, { color: string; icon: any; label: string }> = {
        paid: { color: 'bg-green-100 text-green-800', icon: FaCheckCircle, label: 'Paid' },
        partial: { color: 'bg-yellow-100 text-yellow-800', icon: FaExclamationCircle, label: 'Partial' },
        pending: { color: 'bg-red-100 text-red-800', icon: FaClock, label: 'Pending' },
    }

    if (loading) {
        return (
            <div className="p-4 sm:p-6 lg:p-8 bg-gray-50 min-h-screen flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
                    <p className="text-gray-500 font-medium">Loading store expenses...</p>
                </div>
            </div>
        )
    }

    return (
        <div className="p-3 sm:p-4 md:p-5 lg:p-6 xl:p-8 bg-gray-50 min-h-screen">
            {/* Header */}
            <div className="mb-4 sm:mb-6">
                <Link
                    href="/expenses"
                    className="inline-flex items-center gap-2 text-gray-500 hover:text-gray-900 mb-3 text-sm transition-colors"
                >
                    <FaArrowLeft className="text-xs" />
                    Back to Expenses
                </Link>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div>
                        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900 flex items-center gap-3">
                            <div className="bg-indigo-100 p-2 rounded-lg">
                                <FaStore className="text-indigo-600 w-5 h-5 sm:w-6 sm:h-6" />
                            </div>
                            Store Expenditure
                        </h1>
                        <p className="text-gray-500 mt-1 text-xs sm:text-sm">Track all your store purchases — vegetables, supplies, essentials</p>
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <button
                            onClick={() => setShowFilters(!showFilters)}
                            className="flex items-center gap-2 px-3 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 active:scale-95 transition-all shadow-sm text-sm"
                        >
                            <FaFilter className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Filter</span>
                        </button>
                        <button
                            onClick={() => {
                                resetForm()
                                setShowForm(true)
                            }}
                            className="flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 active:scale-95 transition-all shadow-md text-sm font-medium flex-1 sm:flex-initial"
                        >
                            <FaPlus className="w-3.5 h-3.5" />
                            Add Entry
                        </button>
                    </div>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4 sm:mb-6">
                <div
                    onClick={() => setStatusFilter('all')}
                    className={`bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl shadow-lg p-4 sm:p-5 text-white relative overflow-hidden cursor-pointer transition-all transform hover:scale-[1.02] active:scale-[0.98] ${statusFilter === 'all' ? 'ring-4 ring-indigo-200 ring-offset-2' : ''}`}
                >
                    <div className="bg-white bg-opacity-20 absolute top-0 right-0 p-3 rounded-bl-2xl">
                        <FaStore className="w-5 h-5" />
                    </div>
                    <div className="relative pr-12">
                        <p className="text-indigo-100 text-xs font-medium mb-2">Total Store Expenses</p>
                        <p className="text-lg sm:text-xl lg:text-2xl font-bold break-words leading-tight">{formatCurrency(totalAmount)}</p>
                        <p className="text-indigo-200 text-xs mt-1.5">{baseFilteredEntries.length} entries</p>
                    </div>
                </div>

                <div
                    onClick={() => setStatusFilter('paid')}
                    className={`bg-gradient-to-br from-green-500 to-green-600 rounded-xl shadow-lg p-4 sm:p-5 text-white relative overflow-hidden cursor-pointer transition-all transform hover:scale-[1.02] active:scale-[0.98] ${statusFilter === 'paid' ? 'ring-4 ring-green-200 ring-offset-2' : ''}`}
                >
                    <div className="bg-white bg-opacity-20 absolute top-0 right-0 p-3 rounded-bl-2xl">
                        <FaCheckCircle className="w-5 h-5" />
                    </div>
                    <div className="relative pr-12">
                        <p className="text-green-100 text-xs font-medium mb-2">Total Paid</p>
                        <p className="text-lg sm:text-xl lg:text-2xl font-bold break-words leading-tight">{formatCurrency(totalPaid)}</p>
                    </div>
                </div>

                <div
                    onClick={() => setStatusFilter('pending')}
                    className={`bg-gradient-to-br from-amber-500 to-orange-500 rounded-xl shadow-lg p-4 sm:p-5 text-white relative overflow-hidden cursor-pointer transition-all transform hover:scale-[1.02] active:scale-[0.98] ${statusFilter === 'pending' ? 'ring-4 ring-orange-200 ring-offset-2' : ''}`}
                >
                    <div className="bg-white bg-opacity-20 absolute top-0 right-0 p-3 rounded-bl-2xl">
                        <FaClock className="w-5 h-5" />
                    </div>
                    <div className="relative pr-12">
                        <p className="text-amber-100 text-xs font-medium mb-2">Pending Amount</p>
                        <p className="text-lg sm:text-xl lg:text-2xl font-bold break-words leading-tight">{formatCurrency(totalPending)}</p>
                    </div>
                </div>

                <div className="bg-gradient-to-br from-violet-500 to-purple-600 rounded-xl shadow-lg p-4 sm:p-5 text-white relative overflow-hidden">
                    <div className="bg-white bg-opacity-20 absolute top-0 right-0 p-3 rounded-bl-2xl">
                        <FaChartBar className="w-5 h-5" />
                    </div>
                    <div className="relative pr-12">
                        <p className="text-violet-100 text-xs font-medium mb-2">Monthly Breakdown</p>
                        {monthlyBreakdown.length > 0 ? (
                            <div className="space-y-0.5">
                                {monthlyBreakdown.slice(0, 3).map(([month, amount]) => (
                                    <div key={month} className="flex justify-between text-xs">
                                        <span className="text-violet-200">{month}</span>
                                        <span className="font-semibold">{formatCurrency(amount)}</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-violet-200 text-sm">No entries yet</p>
                        )}
                    </div>
                </div>
            </div>

            {/* Filter Panel */}
            {showFilters && (
                <div className="mb-4 bg-white rounded-xl shadow-md p-4 sm:p-5 border border-gray-200">
                    <div className="flex items-center justify-between mb-3">
                        <h3 className="font-semibold text-gray-900 flex items-center gap-2 text-sm">
                            <FaFilter className="text-indigo-500" />
                            Filters
                        </h3>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => {
                                    const todayStr = new Date().toISOString().split('T')[0]
                                    setSpecificDate(todayStr)
                                    setDateRange({ start: '', end: '' })
                                }}
                                className="px-2 py-1 bg-indigo-50 text-indigo-700 rounded text-[10px] font-bold uppercase hover:bg-indigo-100 transition-colors"
                            >
                                Today
                            </button>
                            <button
                                onClick={() => {
                                    const now = new Date();
                                    const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
                                    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                                    const end = `${lastDay.getFullYear()}-${String(lastDay.getMonth() + 1).padStart(2, '0')}-${String(lastDay.getDate()).padStart(2, '0')}`;
                                    setSpecificDate('')
                                    setDateRange({ start, end });
                                }}
                                className="px-2 py-1 bg-indigo-50 text-indigo-700 rounded text-[10px] font-bold uppercase hover:bg-indigo-100 transition-colors"
                            >
                                This Month
                            </button>
                            <button
                                onClick={() => {
                                    const now = new Date();
                                    const startProv = new Date(now.getFullYear(), now.getMonth() - 1, 1);
                                    const start = `${startProv.getFullYear()}-${String(startProv.getMonth() + 1).padStart(2, '0')}-01`;
                                    const lastDay = new Date(now.getFullYear(), now.getMonth(), 0);
                                    const end = `${lastDay.getFullYear()}-${String(lastDay.getMonth() + 1).padStart(2, '0')}-${String(lastDay.getDate()).padStart(2, '0')}`;
                                    setSpecificDate('')
                                    setDateRange({ start, end });
                                }}
                                className="px-2 py-1 bg-slate-100 text-slate-700 rounded text-[10px] font-bold uppercase hover:bg-slate-200 transition-colors"
                            >
                                Last Month
                            </button>
                            <button
                                onClick={() => {
                                    setSpecificDate('')
                                    setDateRange({ start: '', end: '' })
                                }}
                                className="px-2 py-1 bg-slate-100 text-slate-700 rounded text-[10px] font-bold uppercase hover:bg-slate-200 transition-colors"
                            >
                                All Time
                            </button>
                            {(searchTerm || dateRange.start || dateRange.end || specificDate || statusFilter !== 'all') && (
                                <button onClick={() => { clearFilters(); setStatusFilter('all'); }} className="text-xs text-indigo-600 hover:text-indigo-700 font-medium">
                                    Clear All
                                </button>
                            )}
                            <button onClick={() => setShowFilters(false)} className="text-gray-400 hover:text-gray-600">
                                <FaTimes className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">Search</label>
                            <div className="relative">
                                <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 text-xs" />
                                <input
                                    type="text"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    placeholder="Search description, vendor..."
                                    className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">Particular Date</label>
                            <input
                                type="date"
                                value={specificDate}
                                onChange={(e) => {
                                    setSpecificDate(e.target.value)
                                    if (e.target.value) {
                                        setDateRange({ start: '', end: '' })
                                    }
                                }}
                                disabled={!!dateRange.start || !!dateRange.end}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">From Date</label>
                            <input
                                type="date"
                                value={dateRange.start}
                                onChange={(e) => {
                                    setDateRange({ ...dateRange, start: e.target.value })
                                    if (e.target.value) {
                                        setSpecificDate('')
                                    }
                                }}
                                disabled={!!specificDate}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">To Date</label>
                            <input
                                type="date"
                                value={dateRange.end}
                                onChange={(e) => {
                                    setDateRange({ ...dateRange, end: e.target.value })
                                    if (e.target.value) {
                                        setSpecificDate('')
                                    }
                                }}
                                disabled={!!specificDate}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* Add/Edit Form */}
            {showForm && (
                <div className="mb-4 sm:mb-6 bg-white rounded-xl shadow-lg border border-indigo-100 overflow-hidden">
                    <div className="bg-gradient-to-r from-indigo-500 to-indigo-600 px-4 sm:px-6 py-3 sm:py-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-white font-semibold text-base sm:text-lg flex items-center gap-2">
                                <FaReceipt />
                                {editingId ? 'Edit Entry' : 'New Store Entry'}
                            </h2>
                            <button onClick={resetForm} className="text-indigo-200 hover:text-white transition-colors">
                                <FaTimes className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                    <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Description *</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                                    placeholder="e.g., Vegetables, Oil, Rice..."
                                />
                                <div className="flex flex-wrap gap-1.5 mt-2">
                                    {['Vegetables', 'Oil', 'Rice', 'Spices', 'Groceries', 'Disposables', 'Cleaning Supplies', 'Gas Cylinder'].map(s => (
                                        <button
                                            key={s}
                                            type="button"
                                            onClick={() => setFormData({ ...formData, description: s })}
                                            className={`px-2.5 py-1 text-xs rounded-full border transition-colors ${formData.description === s ? 'bg-indigo-100 text-indigo-700 border-indigo-300 font-medium' : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'}`}
                                        >
                                            {s}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="relative">
                                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Amount (₹) *</label>
                                <div className="relative flex items-center">
                                    <input
                                        type="text"
                                        required
                                        value={formData.amount}
                                        onChange={(e) => {
                                            const val = e.target.value
                                            setFormData({ ...formData, amount: val, paidAmount: val })
                                        }}
                                        onBlur={(e) => {
                                            try {
                                                const val = e.target.value.trim()
                                                if (!val) return
                                                const sanitized = val.replace(/[^0-9+\-*/().\s]/g, '')
                                                const result = new Function(`return ${sanitized}`)()
                                                if (typeof result === 'number' && !isNaN(result)) {
                                                    const finalVal = Number(result.toFixed(2)).toString()
                                                    setFormData(prev => ({
                                                        ...prev,
                                                        amount: finalVal,
                                                        paidAmount: prev.paymentStatus === 'paid' ? finalVal : prev.paidAmount
                                                    }))
                                                }
                                            } catch (err) {
                                                // ignore
                                            }
                                        }}
                                        className="w-full pl-4 pr-10 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                                        placeholder="e.g. 500+250"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowCalc(!showCalc)
                                            if (formData.amount) {
                                                setCalcExpr(formData.amount)
                                            }
                                        }}
                                        className="absolute right-3 text-gray-400 hover:text-indigo-600 transition-colors"
                                        title="Open Calculator"
                                    >
                                        <FaCalculator className="w-4 h-4" />
                                    </button>
                                </div>

                                {showCalc && (
                                    <div className="absolute right-0 mt-1 p-3 bg-white border border-gray-200 rounded-xl shadow-xl z-50 w-56">
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-xs font-bold text-gray-700">Calculator</span>
                                            <button type="button" onClick={() => setShowCalc(false)} className="text-gray-400 hover:text-gray-600">
                                                <FaTimes className="w-3 h-3" />
                                            </button>
                                        </div>
                                        <input
                                            type="text"
                                            value={calcExpr}
                                            onChange={(e) => setCalcExpr(e.target.value)}
                                            className="w-full px-2 py-1 mb-2 border border-gray-300 rounded text-right text-sm font-mono focus:ring-1 focus:ring-indigo-500 outline-none"
                                            placeholder="0"
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault()
                                                    evaluateCalc()
                                                }
                                            }}
                                        />
                                        <div className="grid grid-cols-4 gap-1 text-xs">
                                            {['C', '(', ')', '/'].map(btn => (
                                                <button
                                                    key={btn}
                                                    type="button"
                                                    onClick={() => {
                                                        if (btn === 'C') setCalcExpr('')
                                                        else setCalcExpr(prev => prev + btn)
                                                    }}
                                                    className="p-2 bg-gray-100 hover:bg-gray-200 rounded font-semibold text-gray-700"
                                                >
                                                    {btn}
                                                </button>
                                            ))}
                                            {['7', '8', '9', '*'].map(btn => (
                                                <button
                                                    key={btn}
                                                    type="button"
                                                    onClick={() => setCalcExpr(prev => prev + btn)}
                                                    className="p-2 bg-gray-50 hover:bg-gray-100 rounded font-semibold text-gray-800"
                                                >
                                                    {btn}
                                                </button>
                                            ))}
                                            {['4', '5', '6', '-'].map(btn => (
                                                <button
                                                    key={btn}
                                                    type="button"
                                                    onClick={() => setCalcExpr(prev => prev + btn)}
                                                    className="p-2 bg-gray-50 hover:bg-gray-100 rounded font-semibold text-gray-800"
                                                >
                                                    {btn}
                                                </button>
                                            ))}
                                            {['1', '2', '3', '+'].map(btn => (
                                                <button
                                                    key={btn}
                                                    type="button"
                                                    onClick={() => setCalcExpr(prev => prev + btn)}
                                                    className="p-2 bg-gray-50 hover:bg-gray-100 rounded font-semibold text-gray-800"
                                                >
                                                    {btn}
                                                </button>
                                            ))}
                                            {['0', '.', '=', 'Use'].map(btn => (
                                                <button
                                                    key={btn}
                                                    type="button"
                                                    onClick={() => {
                                                        if (btn === '=') {
                                                            evaluateCalc()
                                                        } else if (btn === 'Use') {
                                                            try {
                                                                const sanitized = calcExpr.replace(/[^0-9+\-*/().]/g, '')
                                                                if (!sanitized) return
                                                                const result = new Function(`return ${sanitized}`)()
                                                                if (typeof result === 'number' && !isNaN(result)) {
                                                                    const finalVal = Number(result.toFixed(2)).toString()
                                                                    setFormData(prev => ({
                                                                        ...prev,
                                                                        amount: finalVal,
                                                                        paidAmount: prev.paymentStatus === 'paid' ? finalVal : prev.paidAmount
                                                                    }))
                                                                    setShowCalc(false)
                                                                }
                                                            } catch (e) {
                                                                toast.error('Invalid expression')
                                                            }
                                                        } else {
                                                            setCalcExpr(prev => prev + btn)
                                                        }
                                                    }}
                                                    className={`p-2 rounded font-semibold ${btn === 'Use' ? 'col-span-2 bg-indigo-600 hover:bg-indigo-700 text-white' : btn === '=' ? 'bg-indigo-100 hover:bg-indigo-200 text-indigo-700' : 'bg-gray-50 hover:bg-gray-100 text-gray-800'}`}
                                                >
                                                    {btn}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Date *</label>
                                <input
                                    type="date"
                                    required
                                    value={formData.paymentDate}
                                    onChange={(e) => setFormData({ ...formData, paymentDate: e.target.value })}
                                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Vendor / Shop</label>
                                <input
                                    type="text"
                                    value={formData.recipient}
                                    onChange={(e) => setFormData({ ...formData, recipient: e.target.value })}
                                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                                    placeholder="Shop or vendor name"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Payment Status</label>
                                <select
                                    value={formData.paymentStatus}
                                    onChange={(e) => setFormData({ ...formData, paymentStatus: e.target.value as any })}
                                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                                >
                                    <option value="paid">Paid</option>
                                    <option value="partial">Partial</option>
                                    <option value="pending">Pending</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Paid Amount (₹)</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={formData.paidAmount}
                                    onChange={(e) => {
                                        const paid = parseFloat(e.target.value) || 0
                                        const total = parseFloat(formData.amount) || 0
                                        let status: 'pending' | 'partial' | 'paid' = 'pending'
                                        if (paid >= total && total > 0) status = 'paid'
                                        else if (paid > 0) status = 'partial'
                                        setFormData({ ...formData, paidAmount: e.target.value, paymentStatus: status })
                                    }}
                                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                                    placeholder="0"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Notes</label>
                            <textarea
                                value={formData.notes}
                                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                                rows={2}
                                placeholder="Any additional notes..."
                            />
                        </div>

                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2 border-t border-gray-100">
                            <div className="bg-indigo-50 border border-indigo-200 rounded-lg px-4 py-2.5">
                                <span className="text-xs text-indigo-600 font-medium">Total Amount: </span>
                                <span className="text-lg font-bold text-indigo-700">{formatCurrency(parseFloat(formData.amount) || 0)}</span>
                            </div>
                            <div className="flex items-center gap-2 w-full sm:w-auto">
                                <button
                                    type="button"
                                    onClick={resetForm}
                                    className="px-4 py-2 text-gray-600 hover:text-gray-800 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="flex-1 sm:flex-initial px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 active:scale-95 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {saving ? 'Saving...' : editingId ? 'Update Entry' : 'Add Entry'}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}

            {/* Rough Bill / Function Estimator Section */}
            {(specificDate || dateRange.start || dateRange.end) && (
                <div className="mb-4 bg-white rounded-xl shadow-md border border-indigo-100 overflow-hidden">
                    <div className="bg-indigo-50 px-4 py-3 border-b border-indigo-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <h3 className="font-semibold text-indigo-900 text-sm flex items-center gap-2">
                            <FaCalculator className="text-indigo-600" />
                            Rough Bill Estimator (Manual Entry)
                            <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-medium">
                                {matchedRoughBills.length} Marriage(s) / Function(s)
                            </span>
                        </h3>
                        <div className="flex items-center gap-3 justify-between sm:justify-end">
                            <div className="text-left sm:text-right">
                                <span className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">Total Estimated Revenue</span>
                                <p className="text-sm font-black text-indigo-700">{formatCurrency(totalRoughRevenue)}</p>
                            </div>
                            <button
                                onClick={() => setShowRoughForm(!showRoughForm)}
                                className="px-2.5 py-1 bg-indigo-600 text-white rounded text-[10px] font-bold uppercase hover:bg-indigo-700 transition-colors shadow"
                            >
                                {showRoughForm ? 'Cancel' : 'Add Rough Bill'}
                            </button>
                        </div>
                    </div>

                    {showRoughForm && (
                        <div className="p-4 bg-indigo-50/50 border-b border-indigo-100 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Function Name (e.g. Sharma Marriage)</label>
                                <input
                                    type="text"
                                    value={roughName}
                                    onChange={(e) => setRoughName(e.target.value)}
                                    placeholder="Enter function name..."
                                    className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Number of Plates</label>
                                <input
                                    type="number"
                                    value={roughPlates}
                                    onChange={(e) => setRoughPlates(e.target.value)}
                                    placeholder="e.g. 1000"
                                    className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Rate per Plate (₹)</label>
                                <input
                                    type="number"
                                    value={roughRate}
                                    onChange={(e) => setRoughRate(e.target.value)}
                                    placeholder="e.g. 450"
                                    className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
                                />
                            </div>
                            <button
                                onClick={handleAddRoughBill}
                                className="w-full px-4 py-2 bg-indigo-600 text-white rounded text-xs font-bold hover:bg-indigo-700 transition-colors shadow-sm"
                            >
                                Calculate & Save
                            </button>
                        </div>
                    )}

                    {matchedRoughBills.length === 0 ? (
                        <div className="p-6 text-center text-xs text-gray-500">
                            No rough bills created for the selected date(s). Click "Add Rough Bill" to estimate function revenue.
                        </div>
                    ) : (
                        <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {matchedRoughBills.map((bill: any) => {
                                const billTotal = bill.plates * bill.rate
                                const storeExpensesTotal = baseFilteredEntries
                                    .filter(e => {
                                        const itemDateObj = new Date(e.paymentDate)
                                        const itemYear = itemDateObj.getFullYear()
                                        const itemMonth = String(itemDateObj.getMonth() + 1).padStart(2, '0')
                                        const itemDay = String(itemDateObj.getDate()).padStart(2, '0')
                                        const itemLocalDateStr = `${itemYear}-${itemMonth}-${itemDay}`
                                        return itemLocalDateStr === bill.date
                                    })
                                    .reduce((sum, e) => sum + e.amount, 0)
                                const ratio = billTotal > 0 ? ((storeExpensesTotal / billTotal) * 100).toFixed(1) : '0'

                                return (
                                    <div key={bill.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between hover:shadow-md transition-shadow">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <h4 className="font-bold text-xs text-slate-800 capitalize flex items-center gap-1">
                                                    <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                                                    {bill.name}
                                                </h4>
                                                <p className="text-[10px] text-slate-500 mt-1">
                                                    Date: {new Date(bill.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                </p>
                                                <p className="text-[10px] text-slate-600 font-medium mt-0.5">
                                                    Details: {bill.plates} plates @ {formatCurrency(bill.rate)}
                                                </p>
                                            </div>
                                            <button
                                                onClick={() => handleDeleteRoughBill(bill.id)}
                                                className="p-1 text-slate-400 hover:text-red-500 transition-colors"
                                                title="Delete Estimate"
                                            >
                                                <FaTrash className="w-3 h-3" />
                                            </button>
                                        </div>
                                        <div className="mt-3 pt-2.5 border-t border-slate-200 flex flex-col gap-1.5">
                                            <div className="flex justify-between items-center text-[10px]">
                                                <span className="text-slate-400 font-bold uppercase">Estimated Bill</span>
                                                <span className="font-black text-slate-700">{formatCurrency(billTotal)}</span>
                                            </div>
                                            <div className="flex justify-between items-center text-[10px]">
                                                <span className="text-slate-400 font-bold uppercase">Store Expenses (This Day)</span>
                                                <span className="font-black text-indigo-600">{formatCurrency(storeExpensesTotal)}</span>
                                            </div>
                                            <div className="flex justify-between items-center text-[10px]">
                                                <span className="text-slate-400 font-bold uppercase">Expense Ratio</span>
                                                <span className={`px-1.5 py-0.5 rounded font-black text-[9px] ${Number(ratio) > 15 ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                                                    {ratio}%
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Statement / Ledger */}
            <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
                <div className="bg-gray-50 px-4 sm:px-6 py-3 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                        <h2 className="font-semibold text-gray-900 text-sm sm:text-base flex items-center gap-2">
                            <FaShoppingBasket className="text-indigo-500" />
                            Store Expense Statement
                            <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-medium">
                                {filteredEntries.length} entries
                            </span>
                        </h2>
                        <div className="text-right">
                            <span className="text-xs text-gray-500">{visibleTotalLabel}</span>
                            <p className="text-sm sm:text-base font-bold text-indigo-700">{formatCurrency(visibleTotal)}</p>
                        </div>
                    </div>
                </div>

                {filteredEntries.length === 0 ? (
                    <div className="py-16 text-center">
                        <FaStore className="mx-auto text-4xl text-gray-300 mb-3" />
                        <p className="text-gray-500 font-medium">No store expenses found</p>
                        <p className="text-gray-400 text-sm mt-1">Click "Add Entry" to record your first store purchase</p>
                    </div>
                ) : (
                    <>
                        {/* Desktop Table */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-200">
                                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Description</th>
                                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Vendor</th>
                                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Amount</th>
                                        <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                                        <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {filteredEntries.map((entry, index) => {
                                        const config = statusConfig[entry.paymentStatus] || statusConfig.pending
                                        const StatusIcon = config.icon
                                        return (
                                            <tr key={entry.id} className="hover:bg-gray-50 transition-colors">
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <div className="flex items-center gap-2">
                                                        <FaCalendarAlt className="text-gray-400 text-xs" />
                                                        <span className="text-sm font-medium text-gray-900">{formatDate(entry.paymentDate)}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="text-sm font-medium text-gray-900">{entry.description}</div>
                                                    {entry.notes && (
                                                        <div className="text-xs text-gray-500 mt-0.5 truncate max-w-[200px]">{entry.notes}</div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className="text-sm text-gray-600">{entry.recipient || '—'}</span>
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="text-sm font-bold text-gray-900">{formatCurrency(entry.amount)}</div>
                                                    {entry.paidAmount > 0 && entry.paidAmount < entry.amount && (
                                                        <div className="text-xs text-green-600 mt-0.5">Paid: {formatCurrency(entry.paidAmount)}</div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${config.color}`}>
                                                        <StatusIcon className="text-[10px]" />
                                                        {config.label}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <div className="flex items-center justify-center gap-1">
                                                        {entry.paymentStatus !== 'paid' && (
                                                            <button
                                                                onClick={() => handleMarkAsPaid(entry)}
                                                                className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                                                title="Mark as Paid"
                                                            >
                                                                <FaCheckCircle className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={() => handleEdit(entry)}
                                                            className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                                            title="Edit"
                                                        >
                                                            <FaEdit className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDelete(entry.id)}
                                                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                            title="Delete"
                                                        >
                                                            <FaTrash className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-indigo-50 border-t-2 border-indigo-200">
                                        <td colSpan={3} className="px-4 py-3 text-sm font-bold text-indigo-900">
                                            {visibleTotalLabel} ({filteredEntries.length} entries)
                                        </td>
                                        <td className="px-4 py-3 text-right text-base font-bold text-indigo-700">
                                            {formatCurrency(visibleTotal)}
                                        </td>
                                        <td colSpan={2}></td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        {/* Mobile Cards */}
                        <div className="md:hidden divide-y divide-gray-100">
                            {filteredEntries.map((entry) => {
                                const config = statusConfig[entry.paymentStatus] || statusConfig.pending
                                const StatusIcon = config.icon
                                return (
                                    <div key={entry.id} className="p-4 hover:bg-gray-50 transition-colors">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="text-xs text-gray-500">{formatDate(entry.paymentDate)}</span>
                                                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium ${config.color}`}>
                                                        <StatusIcon className="text-[8px]" />
                                                        {config.label}
                                                    </span>
                                                </div>
                                                <h3 className="text-sm font-semibold text-gray-900">{entry.description}</h3>
                                                {entry.recipient && <p className="text-xs text-gray-500 mt-0.5">{entry.recipient}</p>}
                                                {entry.notes && <p className="text-xs text-gray-400 mt-0.5 truncate">{entry.notes}</p>}
                                            </div>
                                            <div className="text-right flex-shrink-0">
                                                <p className="text-sm font-bold text-gray-900">{formatCurrency(entry.amount)}</p>
                                                <div className="flex items-center gap-1 mt-1.5 justify-end">
                                                    {entry.paymentStatus !== 'paid' && (
                                                        <button onClick={() => handleMarkAsPaid(entry)} className="p-1.5 text-green-600">
                                                            <FaCheckCircle className="w-3 h-3" />
                                                        </button>
                                                    )}
                                                    <button onClick={() => handleEdit(entry)} className="p-1.5 text-indigo-600">
                                                        <FaEdit className="w-3 h-3" />
                                                    </button>
                                                    <button onClick={() => handleDelete(entry.id)} className="p-1.5 text-red-500">
                                                        <FaTrash className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </>
                )}
            </div>

            <ConfirmModal
                isOpen={deleteConfirm.isOpen}
                title="Delete Store Entry"
                message="Are you sure you want to delete this entry?"
                confirmText="Delete"
                cancelText="Cancel"
                onConfirm={confirmDelete}
                onCancel={() => setDeleteConfirm({ isOpen: false, id: null })}
            />
        </div>
    )
}

