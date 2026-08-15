"use client";
import React, { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Expense, Order, BulkAllocation } from '@/types'
import { FaArrowLeft, FaLayerGroup, FaChevronDown, FaChevronUp, FaTimes, FaInfoCircle, FaCalculator, FaPlus, FaTrash, FaCopy, FaReceipt, FaCheckCircle, FaUserCheck, FaCalendarAlt, FaMoneyBillWave } from 'react-icons/fa'
import { toast } from 'sonner'
import Link from 'next/link'
import { formatCurrency, getLocalISODate, getOrderDate } from '@/lib/utils'
import FormError from '@/components/FormError'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { CustomDatePicker } from '@/components/ui/CustomDatePicker'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

const EXPENSE_CATEGORIES = [
    'supervisor',
    'chef',
    'labours',
    'boys',
    'transport',
    'gas',
    'pan',
    'store',
    'other'
]

const WORKFORCE_RECIPIENT_ROLES = ['supervisor', 'chef', 'labours', 'boys', 'transport', 'gas', 'pan', 'store', 'other']

const ALLOCATION_METHODS = [
    { value: 'equal', label: 'Equal Split', description: 'Divide amount equally among all events' },
    { value: 'manual', label: 'Manual', description: 'Specify exact amount for each event' },
    { value: 'by-plates', label: 'By Plates', description: 'Allocate proportionally by number of plates/members' },
    { value: 'by-percentage', label: 'By Percentage', description: 'Allocate by custom percentage for each event' },
]

interface WorkforceMember {
    id: string
    name: string
    role: string
    isActive: boolean
}

interface ExpenseFormProps {
    id?: string | null
}

import { useExpenseStore } from '@/lib/stores/useExpenseStore'
import { useOrderStore } from '@/lib/stores/useOrderStore'

export default function ExpenseForm({ id: expenseId }: ExpenseFormProps) {
    const router = useRouter()
    const { orders, workforce, setOrders, setWorkforce } = useExpenseStore()
    const { selectedOrderIds, setSelectedOrderIds } = useOrderStore()
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [formError, setFormError] = useState('')
    const [existingExpenses, setExistingExpenses] = useState<any[]>([])
    const [customCategoryInputType, setCustomCategoryInputType] = useState<'select' | 'input'>('select')

    // Bulk allocation state
    const [isEventDropdownOpen, setIsEventDropdownOpen] = useState(false)
    const hasMultipleSelectedOrders = selectedOrderIds.length > 1
    const [allocationMethod, setAllocationMethod] = useState<'equal' | 'manual' | 'by-plates' | 'by-percentage'>('equal')
    const [bulkAllocations, setBulkAllocations] = useState<BulkAllocation[]>([])
    const [showAllocationDetails, setShowAllocationDetails] = useState(true)

    // Filters for orders
    const [filterMonth, setFilterMonth] = useState<string>(new Date().getMonth().toString())
    const [filterYear, setFilterYear] = useState<string>(new Date().getFullYear().toString())
    const [filterDate, setFilterDate] = useState<string>('')
    const [orderSearch, setOrderSearch] = useState('')

    const [formData, setFormData] = useState({
        category: 'supervisor',
        customCategoryName: '',
        calculationMethod: 'total' as 'plate-wise' | 'total',
        amount: '',
        plates: '',
        numberOfLabours: '',
        labourAmount: '',
        dressedBoys: '',
        dressedBoyAmount: '',
        nonDressedBoys: '',
        nonDressedBoyAmount: '',
        description: '',
        recipient: '',
        paymentDate: getLocalISODate(),
        eventDate: '',
        notes: '',
        paidAmount: '',
        paymentStatus: 'pending' as 'pending' | 'partial' | 'paid',
        mealType: '',
        selectedMealTypes: [] as Array<{ id: string; label: string; plates: string }>,
        breakfastAmount: '',
        lunchAmount: '',
        snacksAmount: '',
        dinnerAmount: '',
        additionalPayment: '',
    })
    const supportsBulkAllocation = formData.category !== 'labours'
    const isBulkExpense = supportsBulkAllocation && hasMultipleSelectedOrders

    // Bulk Add Mode State
    const [entryMode, setEntryMode] = useState<'single' | 'multiple'>('single')

    interface BulkItem {
        id: string
        category: string
        customCategoryName?: string
        description: string
        amount: string
        recipient: string
        notes: string
        showCalc: boolean
        calcExpr: string
        chefMethod?: 'total' | 'plate-wise'
        plates?: string
        rate?: string
        selectedMealTypes?: Array<{ id: string; label: string; plates: string }>
        eventDate?: string
        numLabours?: string
        rateLabour?: string
        additionalPayment?: string
        dressedBoys?: string
        dressedBoyAmount?: string
        nonDressedBoys?: string
        nonDressedBoyAmount?: string
        breakfastAmount?: string
        lunchAmount?: string
        snacksAmount?: string
        dinnerAmount?: string
        isExpanded?: boolean
        customCategoryInputType?: 'select' | 'input'
    }

    const [bulkItems, setBulkItems] = useState<BulkItem[]>([
        {
            id: '1',
            category: 'supervisor',
            customCategoryName: '',
            description: '',
            amount: '',
            recipient: '',
            notes: '',
            showCalc: false,
            calcExpr: '',
            chefMethod: 'total',
            plates: '',
            rate: '',
            selectedMealTypes: [],
            eventDate: '',
            numLabours: '',
            rateLabour: '',
            additionalPayment: '',
            dressedBoys: '',
            dressedBoyAmount: '',
            nonDressedBoys: '',
            nonDressedBoyAmount: '',
            breakfastAmount: '',
            lunchAmount: '',
            snacksAmount: '',
            dinnerAmount: '',
            isExpanded: false,
            customCategoryInputType: 'select'
        }
    ])

    const calculateBulkItemAmount = (item: BulkItem): string => {
        if (item.category === 'chef') {
            if (item.chefMethod === 'plate-wise') {
                let totalPlates = 0
                if (item.selectedMealTypes && item.selectedMealTypes.length > 0) {
                    totalPlates = item.selectedMealTypes.reduce((sum, mt) => sum + (parseFloat(mt.plates) || 0), 0)
                }
                if (totalPlates === 0) {
                    totalPlates = parseFloat(item.plates || '0') || 0
                }
                const rate = parseFloat(item.rate || '0') || 0
                const total = totalPlates * rate
                return total > 0 ? total.toFixed(2) : item.amount
            } else {
                return item.amount
            }
        } else if (item.category === 'labours') {
            const numLabours = parseFloat(item.numLabours || '0') || 0
            const rateLabour = parseFloat(item.rateLabour || '0') || 0
            const addPay = parseFloat(item.additionalPayment || '0') || 0
            const total = (numLabours * rateLabour) + addPay
            return total > 0 ? total.toFixed(2) : item.amount
        } else if (item.category === 'boys') {
            const dressed = parseFloat(item.dressedBoys || '0') || 0
            const dressedRate = parseFloat(item.dressedBoyAmount || '0') || 0
            const nonDressed = parseFloat(item.nonDressedBoys || '0') || 0
            const nonDressedRate = parseFloat(item.nonDressedBoyAmount || '0') || 0
            const mealTotal = (parseFloat(item.breakfastAmount || '0') || 0) +
                (parseFloat(item.lunchAmount || '0') || 0) +
                (parseFloat(item.snacksAmount || '0') || 0) +
                (parseFloat(item.dinnerAmount || '0') || 0)
            const total = (dressed * dressedRate) + (nonDressed * nonDressedRate) + mealTotal
            return total > 0 ? total.toFixed(2) : item.amount
        }
        return item.amount
    }

    const addBulkRow = () => {
        const defaultCategory = 'supervisor'
        const members = workforce.filter(m => m.role === defaultCategory)
        const defaultRecipient = members.length > 0 ? members[0].name : ''
        setBulkItems([
            ...bulkItems,
            {
                id: Math.random().toString(),
                category: defaultCategory,
                customCategoryName: '',
                description: '',
                amount: '',
                recipient: defaultRecipient,
                notes: '',
                showCalc: false,
                calcExpr: '',
                chefMethod: 'total',
                plates: '',
                rate: '',
                selectedMealTypes: [],
                eventDate: '',
                numLabours: '',
                rateLabour: '',
                additionalPayment: '',
                dressedBoys: '',
                dressedBoyAmount: '',
                nonDressedBoys: '',
                nonDressedBoyAmount: '',
                breakfastAmount: '',
                lunchAmount: '',
                snacksAmount: '',
                dinnerAmount: '',
                isExpanded: false,
                customCategoryInputType: 'select'
            }
        ])
    }

    const duplicateBulkRow = (id: string) => {
        const item = bulkItems.find(i => i.id === id)
        if (!item) return
        setBulkItems([
            ...bulkItems,
            {
                ...item,
                id: Math.random().toString(),
                showCalc: false,
                calcExpr: item.amount,
                isExpanded: false
            }
        ])
    }

    const removeBulkRow = (id: string) => {
        setBulkItems(bulkItems.filter(item => item.id !== id))
    }

    const updateBulkRow = (id: string, fields: Partial<BulkItem>) => {
        setBulkItems(prev => prev.map(item => {
            if (item.id !== id) return item

            let updated: BulkItem = { ...item, ...fields }

            if (fields.category && fields.category !== item.category) {
                const newCat = fields.category
                const matchingWf = workforce.filter(m => m.role === newCat)
                const defaultRecipient = matchingWf.length > 0 ? matchingWf[0].name : ''

                let defaultPlates = updated.plates || ''
                if (newCat === 'chef' && selectedOrderIds.length > 0) {
                    const order = orders.find(o => o.id === selectedOrderIds[0])
                    if (order) {
                        const p = getOrderPlates(order)
                        if (p > 0) defaultPlates = p.toString()
                    }
                }

                updated = {
                    ...updated,
                    recipient: defaultRecipient || (WORKFORCE_RECIPIENT_ROLES.includes(newCat) ? '' : updated.recipient),
                    plates: defaultPlates,
                    chefMethod: newCat === 'chef' ? (updated.chefMethod || 'plate-wise') : updated.chefMethod,
                }
            }

            // Auto-sync meal types plates into total plates (item.plates) for Chef plate-wise
            if (updated.category === 'chef' && updated.chefMethod === 'plate-wise') {
                if (updated.selectedMealTypes && updated.selectedMealTypes.length > 0) {
                    const totalMealPlates = updated.selectedMealTypes.reduce((sum, mt) => sum + (parseFloat(mt.plates) || 0), 0)
                    if (totalMealPlates > 0) {
                        updated.plates = totalMealPlates.toString()
                    }
                } else if (fields.plates !== undefined && updated.selectedMealTypes && updated.selectedMealTypes.length === 1) {
                    const newP = fields.plates
                    updated.selectedMealTypes = updated.selectedMealTypes.map(mt => ({ ...mt, plates: newP }))
                }
            }

            if (
                fields.plates !== undefined ||
                fields.rate !== undefined ||
                fields.numLabours !== undefined ||
                fields.rateLabour !== undefined ||
                fields.additionalPayment !== undefined ||
                fields.dressedBoys !== undefined ||
                fields.dressedBoyAmount !== undefined ||
                fields.nonDressedBoys !== undefined ||
                fields.nonDressedBoyAmount !== undefined ||
                fields.breakfastAmount !== undefined ||
                fields.lunchAmount !== undefined ||
                fields.snacksAmount !== undefined ||
                fields.dinnerAmount !== undefined ||
                fields.chefMethod !== undefined ||
                fields.selectedMealTypes !== undefined
            ) {
                const calcAmt = calculateBulkItemAmount(updated)
                if (calcAmt && calcAmt !== '0.00') {
                    updated.amount = calcAmt
                }
            }

            return updated
        }))
    }

    useEffect(() => {
        loadData()
    }, [])

    const loadData = async () => {
        try {
            setLoading(true)
            const results = await Promise.allSettled([
                fetch('/api/orders'),
                fetch('/api/workforce'),
                fetch('/api/expenses'),
                expenseId ? fetch(`/api/expenses/${expenseId}`) : Promise.resolve(null),
            ])

            const ordersResult = results[0]
            const workforceResult = results[1]
            const expensesResult = results[2]
            const expenseResult = results[3]

            if (ordersResult.status === 'fulfilled' && ordersResult.value.ok) {
                setOrders(await ordersResult.value.json())
            }

            if (workforceResult.status === 'fulfilled' && workforceResult.value.ok) {
                const wf = await workforceResult.value.json()
                const activeWf = (wf.workforce || []).filter((member: any) => member.isActive)
                setWorkforce(activeWf)
                setBulkItems(prev => prev.map(item => {
                    if (!item.recipient && activeWf.length > 0) {
                        const matching = activeWf.filter((m: any) => m.role === item.category)
                        if (matching.length > 0) {
                            return { ...item, recipient: matching[0].name }
                        }
                    }
                    return item
                }))
            }

            if (expensesResult.status === 'fulfilled' && expensesResult.value.ok) {
                setExistingExpenses(await expensesResult.value.json())
            }

            if (expenseId && expenseResult.status === 'fulfilled' && (expenseResult.value as any)?.ok) {
                const expenseData = await (expenseResult.value as any).json()
                if (expenseData) {
                    const details = expenseData.calculationDetails as any || {}
                    const isCustomCategory = !EXPENSE_CATEGORIES.includes(expenseData.category)
                    setFormData({
                        category: isCustomCategory ? 'other' : expenseData.category,
                        customCategoryName: isCustomCategory ? expenseData.category : '',
                        calculationMethod: details.method || 'total',
                        amount: details.perPlateAmount ? details.perPlateAmount.toString() : expenseData.amount.toString(),
                        plates: details.plates ? details.plates.toString() : '',
                        numberOfLabours: details.numberOfLabours ? details.numberOfLabours.toString() : '',
                        labourAmount: details.perUnitAmount && expenseData.category === 'labours' ? details.perUnitAmount.toString() : '',
                        dressedBoys: details.dressedBoys ? details.dressedBoys.toString() : '',
                        dressedBoyAmount: details.dressedBoyAmount ? details.dressedBoyAmount.toString() : '',
                        nonDressedBoys: details.nonDressedBoys ? details.nonDressedBoys.toString() : '',
                        nonDressedBoyAmount: details.nonDressedBoyAmount ? details.nonDressedBoyAmount.toString() : '',
                        description: expenseData.description || '',
                        recipient: expenseData.recipient || '',
                        paymentDate: expenseData.paymentDate ? expenseData.paymentDate.split('T')[0] : getLocalISODate(),
                        eventDate: expenseData.eventDate ? expenseData.eventDate.split('T')[0] : '',
                        notes: expenseData.notes || '',
                        paidAmount: expenseData.paidAmount?.toString() || '0',
                        paymentStatus: expenseData.paymentStatus || 'pending',
                        mealType: details.mealType || '',
                        selectedMealTypes: details.mealTypePlates ? details.mealTypePlates.map((mp: any) => ({
                            id: mp.mealType,
                            label: mp.mealType,
                            plates: mp.plates.toString()
                        })) : [],
                        breakfastAmount: details.breakfastAmount?.toString() || '',
                        lunchAmount: details.lunchAmount?.toString() || '',
                        snacksAmount: details.snacksAmount?.toString() || '',
                        dinnerAmount: details.dinnerAmount?.toString() || '',
                        additionalPayment: details.additionalPayment?.toString() || '',
                    })
                    if (isCustomCategory) {
                        setCustomCategoryInputType('input')
                    }

                    if (expenseData.isBulkExpense && expenseData.bulkAllocations) {
                        setAllocationMethod(expenseData.allocationMethod || 'manual')
                        const allocations = expenseData.bulkAllocations as BulkAllocation[]
                        setBulkAllocations(allocations)
                        setSelectedOrderIds(allocations.map((a: BulkAllocation) => a.orderId))
                    } else if (expenseData.orderId) {
                        setSelectedOrderIds([expenseData.orderId])
                    }
                }
            }
        } catch (error) {
            console.error('Failed to load data:', error)
            toast.error('Failed to load data. Please refresh.')
        } finally {
            setLoading(false)
        }
    }

    const customCategories = useMemo(() => {
        const categories = new Set<string>()
        workforce
            .filter((member) => member.role === 'other')
            .forEach((member) => {
                categories.add(member.name)
            })
        existingExpenses.forEach((expense: any) => {
            if (expense.category && !EXPENSE_CATEGORIES.includes(expense.category)) {
                categories.add(expense.category)
            }
        })
        return Array.from(categories).sort()
    }, [existingExpenses, workforce])

    const availableMealTypes = useMemo(() => {
        if (selectedOrderIds.length === 0) return []
        const uniqueMeals = new Map<string, { id: string; label: string }>()
        selectedOrderIds.forEach(orderId => {
            const order = orders.find(o => o.id === orderId)
            if (order && order.mealTypeAmounts) {
                Object.entries(order.mealTypeAmounts).forEach(([id, data]) => {
                    let label = id
                    if (typeof data === 'object' && (data as any).menuType) {
                        label = (data as any).menuType
                    }
                    const normalizedId = label.toLowerCase().trim()
                    if (!uniqueMeals.has(normalizedId)) {
                        uniqueMeals.set(normalizedId, { id: normalizedId, label })
                    }
                })
            }
        })
        return Array.from(uniqueMeals.values())
    }, [selectedOrderIds, orders])

    const calculatedAmount = useMemo(() => {
        if (formData.category === 'chef') {
            if (formData.calculationMethod === 'plate-wise') {
                if (formData.selectedMealTypes.length > 0) {
                    const totalPlates = formData.selectedMealTypes.reduce((sum, mt) => sum + (parseFloat(mt.plates) || 0), 0)
                    const amount = parseFloat(formData.amount) || 0
                    return totalPlates * amount
                } else {
                    const plates = parseFloat(formData.plates) || 0
                    const amount = parseFloat(formData.amount) || 0
                    return plates * amount
                }
            } else {
                return parseFloat(formData.amount) || 0
            }
        } else if (formData.category === 'labours') {
            const numberOfLabours = parseFloat(formData.numberOfLabours) || 0
            const labourAmount = parseFloat(formData.labourAmount) || 0
            const additionalPayment = parseFloat(formData.additionalPayment) || 0
            return (numberOfLabours * labourAmount) + additionalPayment
        } else if (formData.category === 'boys') {
            const dressedBoys = parseFloat(formData.dressedBoys) || 0
            const dressedBoyAmount = parseFloat(formData.dressedBoyAmount) || 0
            const nonDressedBoys = parseFloat(formData.nonDressedBoys) || 0
            const nonDressedBoyAmount = parseFloat(formData.nonDressedBoyAmount) || 0
            const mealTotal = (parseFloat(formData.breakfastAmount) || 0) +
                (parseFloat(formData.lunchAmount) || 0) +
                (parseFloat(formData.snacksAmount) || 0) +
                (parseFloat(formData.dinnerAmount) || 0)
            return (dressedBoys * dressedBoyAmount) + (nonDressedBoys * nonDressedBoyAmount) + mealTotal
        } else {
            return parseFloat(formData.amount) || 0
        }
    }, [formData])

    const getOrderDisplayName = (order: Order) => {
        const customerName = order.customer?.name || 'Unknown'
        const eventName = order.eventName || 'No Event Name'
        const date = new Date(getOrderDate(order)).toLocaleDateString()
        return `${customerName} - ${eventName} (${date})`
    }

    const filteredOrders = useMemo(() => {
        return orders.filter(order => {
            const eventDate = new Date(getOrderDate(order))
            if (filterDate) {
                const d = new Date(filterDate)
                if (eventDate.getFullYear() !== d.getFullYear() ||
                    eventDate.getMonth() !== d.getMonth() ||
                    eventDate.getDate() !== d.getDate()) {
                    return false
                }
            } else {
                const monthMatch = filterMonth === 'all' || eventDate.getMonth().toString() === filterMonth
                const yearMatch = filterYear === 'all' || eventDate.getFullYear().toString() === filterYear
                if (!monthMatch || !yearMatch) return false
            }
            if (!orderSearch.trim()) return true
            const searchLower = orderSearch.toLowerCase()
            const customerMatch = order.customer?.name?.toLowerCase().includes(searchLower)
            const eventMatch = order.eventName?.toLowerCase().includes(searchLower)
            const phoneMatch = order.customer?.phone?.includes(orderSearch)
            return customerMatch || eventMatch || phoneMatch
        })
    }, [orders, filterMonth, filterYear, filterDate, orderSearch])

    const getOrderPlates = (order: Order, mealTypeIds?: string[]): number => {
        if (mealTypeIds && mealTypeIds.length > 0) {
            if (order.mealTypeAmounts) {
                let totalPlates = 0
                Object.entries(order.mealTypeAmounts).forEach(([key, mealData]) => {
                    let label = key
                    if (mealData && typeof mealData === 'object' && (mealData as any).menuType) {
                        label = (mealData as any).menuType
                    }
                    const mealId = label.toLowerCase().trim()
                    if (mealTypeIds.includes(mealId)) {
                        if (mealData && typeof mealData === 'object' && (mealData as any).numberOfPlates) {
                            totalPlates += (mealData as any).numberOfPlates
                        } else if (mealData && typeof mealData === 'object' && (mealData as any).numberOfMembers) {
                            totalPlates += (mealData as any).numberOfMembers
                        }
                    }
                })
                if (totalPlates > 0) return totalPlates
            }
            return 0
        }
        if (order.numberOfMembers) return order.numberOfMembers
        if (order.mealTypeAmounts) {
            let totalPlates = 0
            Object.values(order.mealTypeAmounts).forEach((meal: any) => {
                if (typeof meal === 'object' && meal.numberOfPlates) {
                    totalPlates += meal.numberOfPlates
                } else if (typeof meal === 'object' && meal.numberOfMembers) {
                    totalPlates += meal.numberOfMembers
                }
            })
            if (totalPlates > 0) return totalPlates
        }
        return 100
    }

    const recalculateAllocations = (method: string, orderIds: string[], totalAmount: number) => {
        if (orderIds.length === 0) {
            setBulkAllocations([])
            return
        }
        const selectedOrders = orders.filter(o => orderIds.includes(o.id))
        if (method === 'equal') {
            const perOrderAmount = totalAmount / orderIds.length
            const newAllocations: BulkAllocation[] = selectedOrders.map(order => ({
                orderId: order.id,
                orderName: getOrderDisplayName(order),
                amount: Math.round(perOrderAmount * 100) / 100,
                percentage: 100 / orderIds.length,
            }))
            const sum = newAllocations.reduce((s, a) => s + a.amount, 0)
            if (newAllocations.length > 0 && Math.abs(sum - totalAmount) > 0.01) {
                newAllocations[newAllocations.length - 1].amount += totalAmount - sum
            }
            setBulkAllocations(newAllocations)
        } else if (method === 'by-plates') {
            const filterByMealTypes = formData.category === 'chef' && formData.calculationMethod === 'plate-wise' && formData.selectedMealTypes.length > 0
            const mealTypeIds = filterByMealTypes ? formData.selectedMealTypes.map(m => m.id) : undefined
            const ordersWithPlates = selectedOrders.map(order => ({
                order,
                plates: getOrderPlates(order, mealTypeIds)
            }))
            const totalPlates = ordersWithPlates.reduce((sum, o) => sum + o.plates, 0)
            const newAllocations: BulkAllocation[] = ordersWithPlates.map(({ order, plates }) => {
                const percentage = totalPlates > 0 ? (plates / totalPlates) * 100 : 0
                return {
                    orderId: order.id,
                    orderName: getOrderDisplayName(order),
                    amount: totalPlates > 0 ? Math.round((totalAmount * plates / totalPlates) * 100) / 100 : 0,
                    percentage: percentage,
                    plates: plates,
                }
            })
            const sum = newAllocations.reduce((s, a) => s + a.amount, 0)
            if (newAllocations.length > 0 && Math.abs(sum - totalAmount) > 0.01) {
                newAllocations[newAllocations.length - 1].amount += totalAmount - sum
            }
            setBulkAllocations(newAllocations)
        } else if (method === 'by-percentage') {
            const newAllocations: BulkAllocation[] = selectedOrders.map(order => {
                const existing = bulkAllocations.find(a => a.orderId === order.id)
                const percentage = existing?.percentage || (100 / orderIds.length)
                return {
                    orderId: order.id,
                    orderName: getOrderDisplayName(order),
                    amount: Math.round((totalAmount * percentage / 100) * 100) / 100,
                    percentage: percentage,
                }
            })
            setBulkAllocations(newAllocations)
        } else {
            const newAllocations: BulkAllocation[] = selectedOrders.map(order => {
                const existing = bulkAllocations.find(a => a.orderId === order.id)
                return {
                    orderId: order.id,
                    orderName: getOrderDisplayName(order),
                    amount: existing?.amount || 0,
                }
            })
            setBulkAllocations(newAllocations)
        }
    }

    const handleOrderSelection = (orderId: string, isSelected: boolean) => {
        const newSelectedIds = isSelected
            ? [...selectedOrderIds, orderId]
            : selectedOrderIds.filter(id => id !== orderId)
        setSelectedOrderIds(newSelectedIds)
        recalculateAllocations(allocationMethod, newSelectedIds, calculatedAmount)
    }

    const handleAllocationMethodChange = (method: 'equal' | 'manual' | 'by-plates' | 'by-percentage') => {
        setAllocationMethod(method)
        recalculateAllocations(method, selectedOrderIds, calculatedAmount)
    }

    const handleAllocationAmountChange = (orderId: string, amount: number) => {
        setBulkAllocations(prev => prev.map(a =>
            a.orderId === orderId ? { ...a, amount } : a
        ))
    }

    const handlePercentageChange = (orderId: string, percentage: number) => {
        setBulkAllocations(prev => prev.map(a =>
            a.orderId === orderId
                ? { ...a, percentage, amount: Math.round((calculatedAmount * percentage / 100) * 100) / 100 }
                : a
        ))
    }

    const totalAllocated = useMemo(() => {
        return bulkAllocations.reduce((sum, a) => sum + (a.amount || 0), 0)
    }, [bulkAllocations])

    const allocationDifference = useMemo(() => {
        return Math.round((calculatedAmount - totalAllocated) * 100) / 100
    }, [calculatedAmount, totalAllocated])

    useEffect(() => {
        if (isBulkExpense && selectedOrderIds.length >= 2 && calculatedAmount > 0) {
            recalculateAllocations(allocationMethod, selectedOrderIds, calculatedAmount)
        }
    }, [calculatedAmount])

    useEffect(() => {
        if (!supportsBulkAllocation && selectedOrderIds.length > 1) {
            setSelectedOrderIds(selectedOrderIds.slice(0, 1))
            setBulkAllocations([])
        }
    }, [supportsBulkAllocation, selectedOrderIds])

    const handleMealTypeToggle = (mealId: string, mealLabel: string) => {
        setFormData(prev => {
            const isSelected = prev.selectedMealTypes.some(mt => mt.id === mealId)
            if (isSelected) {
                const nextMealTypes = prev.selectedMealTypes.filter(mt => mt.id !== mealId)
                const totalPlates = nextMealTypes.reduce((sum, mt) => sum + (parseFloat(mt.plates) || 0), 0)
                return {
                    ...prev,
                    selectedMealTypes: nextMealTypes,
                    plates: totalPlates > 0 ? totalPlates.toString() : prev.plates
                }
            } else {
                let specificMealPlates = 0
                selectedOrderIds.forEach(orderId => {
                    const selectedOrder = orders.find(o => o.id === orderId)
                    if (selectedOrder && selectedOrder.mealTypeAmounts) {
                        Object.entries(selectedOrder.mealTypeAmounts).forEach(([key, mealData]) => {
                            let label = key
                            if (mealData && typeof mealData === 'object' && (mealData as any).menuType) {
                                label = (mealData as any).menuType
                            }
                            if (label.toLowerCase().trim() === mealId) {
                                if (mealData && typeof mealData === 'object') {
                                    const plates = (mealData as any).numberOfPlates || (mealData as any).numberOfMembers || 0
                                    specificMealPlates += plates
                                }
                            }
                        })
                    }
                })

                let initialPlates = ''
                if (specificMealPlates > 0) {
                    initialPlates = specificMealPlates.toString()
                } else if (prev.selectedMealTypes.length === 0 && selectedOrderIds.length > 0) {
                    const order = orders.find(o => o.id === selectedOrderIds[0])
                    if (order) {
                        const p = getOrderPlates(order)
                        if (p > 0) initialPlates = p.toString()
                    }
                }

                const newMealType = {
                    id: mealId,
                    label: mealLabel,
                    plates: initialPlates
                }
                const nextMealTypes = [...prev.selectedMealTypes, newMealType]
                const totalPlates = nextMealTypes.reduce((sum, mt) => sum + (parseFloat(mt.plates) || 0), 0)
                return {
                    ...prev,
                    selectedMealTypes: nextMealTypes,
                    plates: totalPlates > 0 ? totalPlates.toString() : prev.plates
                }
            }
        })
    }

    useEffect(() => {
        if (formData.category === 'chef' && selectedOrderIds.length > 0 && !isBulkExpense && selectedOrderIds.length === 1) {
            const selectedOrder = orders.find(o => o.id === selectedOrderIds[0])
            if (selectedOrder) {
                let plates = 0
                if (formData.mealType && selectedOrder.mealTypeAmounts) {
                    const mealData = (selectedOrder.mealTypeAmounts as any)[formData.mealType]
                    if (mealData && typeof mealData === 'object') {
                        plates = mealData.numberOfPlates || mealData.numberOfMembers || 0
                    }
                } else {
                    plates = getOrderPlates(selectedOrder)
                }
                if (plates > 0) {
                    setFormData(prev => ({ ...prev, plates: plates.toString() }))
                }
            }
        }
    }, [selectedOrderIds, formData.category, formData.mealType, isBulkExpense, orders])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setSaving(true)
        setFormError('')

        if (entryMode === 'multiple') {
            const activeItems = bulkItems.filter(item => item.description.trim() || item.amount.trim())
            if (activeItems.length === 0) {
                const errorMessage = 'Please add at least one item description and amount'
                setFormError(errorMessage)
                toast.error(errorMessage)
                setSaving(false)
                return
            }

            for (const item of activeItems) {
                const amt = parseFloat(item.amount)
                if (!item.category || !item.description.trim() || !amt || amt <= 0) {
                    const errorMessage = `Please enter valid category, description and amount for item: "${item.description || 'unnamed'}"`
                    setFormError(errorMessage)
                    toast.error(errorMessage)
                    setSaving(false)
                    return
                }
            }

            try {
                // Loop and create each expense
                await Promise.all(activeItems.map(async (item) => {
                    const amount = parseFloat(item.amount)
                    let finalPaidAmount = 0
                    if (formData.paymentStatus === 'pending') {
                        finalPaidAmount = 0
                    } else if (formData.paymentStatus === 'paid') {
                        finalPaidAmount = amount
                    } else {
                        finalPaidAmount = formData.paidAmount ? parseFloat(formData.paidAmount) : 0
                    }

                    const finalCategory = item.category === 'other' && item.customCategoryName?.trim()
                        ? item.customCategoryName.trim()
                        : item.category

                    let calculationDetails: any = null
                    if (item.category === 'chef') {
                        const method = item.chefMethod || (item.plates && item.rate ? 'plate-wise' : 'total')
                        if (method === 'plate-wise') {
                            if (item.selectedMealTypes && item.selectedMealTypes.length > 0) {
                                calculationDetails = {
                                    method: 'plate-wise',
                                    plates: item.selectedMealTypes.reduce((sum, mt) => sum + (parseFloat(mt.plates) || 0), 0),
                                    perPlateAmount: parseFloat(item.rate || '0') || 0,
                                    mealTypePlates: item.selectedMealTypes.map(mt => ({ mealType: mt.id, plates: parseFloat(mt.plates) || 0 })),
                                    mealType: item.selectedMealTypes.map(mt => mt.id).join(',')
                                }
                            } else {
                                calculationDetails = {
                                    method: 'plate-wise',
                                    plates: parseFloat(item.plates || '0') || 0,
                                    perPlateAmount: parseFloat(item.rate || '0') || 0
                                }
                            }
                        }
                    } else if (item.category === 'labours') {
                        calculationDetails = {
                            numberOfLabours: parseFloat(item.numLabours || '0') || 0,
                            perUnitAmount: parseFloat(item.rateLabour || '0') || 0,
                            additionalPayment: parseFloat(item.additionalPayment || '0') || 0
                        }
                    } else if (item.category === 'boys') {
                        calculationDetails = {
                            dressedBoys: parseFloat(item.dressedBoys || '0') || 0,
                            dressedBoyAmount: parseFloat(item.dressedBoyAmount || '0') || 0,
                            nonDressedBoys: parseFloat(item.nonDressedBoys || '0') || 0,
                            nonDressedBoyAmount: parseFloat(item.nonDressedBoyAmount || '0') || 0,
                            breakfastAmount: parseFloat(item.breakfastAmount || '0') || 0,
                            lunchAmount: parseFloat(item.lunchAmount || '0') || 0,
                            snacksAmount: parseFloat(item.snacksAmount || '0') || 0,
                            dinnerAmount: parseFloat(item.dinnerAmount || '0') || 0,
                        }
                    }

                    const expenseData: any = {
                        orderId: selectedOrderIds.length === 1 ? selectedOrderIds[0] : null,
                        category: finalCategory,
                        amount: amount,
                        paidAmount: finalPaidAmount,
                        paymentStatus: formData.paymentStatus,
                        description: item.description.trim(),
                        recipient: item.recipient.trim() || null,
                        paymentDate: formData.paymentDate,
                        eventDate: item.eventDate ? item.eventDate : (selectedOrderIds.length === 1
                            ? getOrderDate(orders.find(o => o.id === selectedOrderIds[0]))
                            : null),
                        notes: item.notes.trim() || null,
                        calculationDetails: calculationDetails,
                        isBulkExpense: false,
                        bulkAllocations: null,
                        allocationMethod: null,
                    }

                    const res = await fetch('/api/expenses', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(expenseData),
                    })

                    if (!res.ok) {
                        const err = await res.json()
                        throw new Error(err.error || 'Failed to save')
                    }
                }))

                toast.success('All expenses added successfully!')
                router.push('/expenses')
            } catch (error: any) {
                console.error('Failed to save batch:', error)
                const errorMessage = error.message || 'Failed to save batch'
                setFormError(errorMessage)
                toast.error(errorMessage)
            } finally {
                setSaving(false)
            }
            return
        }

        if (!formData.category || calculatedAmount <= 0) {
            const errorMessage = 'Please fill in all required fields and ensure amount is greater than 0'
            setFormError(errorMessage)
            toast.error(errorMessage)
            setSaving(false)
            return
        }

        if (isBulkExpense) {
            if (selectedOrderIds.length < 2) {
                const errorMessage = 'Bulk expense must cover at least 2 events'
                setFormError(errorMessage)
                toast.error(errorMessage)
                setSaving(false)
                return
            }
            if (Math.abs(allocationDifference) > 0.01) {
                const errorMessage = `Allocation amounts must equal total expense. Difference: ${formatCurrency(allocationDifference)}`
                setFormError(errorMessage)
                toast.error(errorMessage)
                setSaving(false)
                return
            }
        }

        try {
            const calculationDetails: any = {}
            if (formData.category === 'chef') {
                calculationDetails.method = formData.calculationMethod
                if (formData.calculationMethod === 'plate-wise') {
                    if (formData.selectedMealTypes.length > 0) {
                        calculationDetails.plates = formData.selectedMealTypes.reduce((sum, mt) => sum + (parseFloat(mt.plates) || 0), 0)
                        calculationDetails.perPlateAmount = parseFloat(formData.amount)
                        calculationDetails.mealTypePlates = formData.selectedMealTypes.map(mt => ({
                            mealType: mt.id,
                            plates: parseFloat(mt.plates) || 0
                        }))
                        calculationDetails.mealType = formData.selectedMealTypes.map(mt => mt.id).join(',')
                    } else {
                        calculationDetails.plates = parseFloat(formData.plates)
                        calculationDetails.perPlateAmount = parseFloat(formData.amount)
                        if (formData.mealType) calculationDetails.mealType = formData.mealType
                    }
                }
            } else if (formData.category === 'labours') {
                calculationDetails.numberOfLabours = parseFloat(formData.numberOfLabours)
                calculationDetails.perUnitAmount = parseFloat(formData.labourAmount)
                calculationDetails.additionalPayment = parseFloat(formData.additionalPayment) || 0
            } else if (formData.category === 'boys') {
                calculationDetails.dressedBoys = parseFloat(formData.dressedBoys) || 0
                calculationDetails.dressedBoyAmount = parseFloat(formData.dressedBoyAmount) || 0
                calculationDetails.nonDressedBoys = parseFloat(formData.nonDressedBoys) || 0
                calculationDetails.nonDressedBoyAmount = parseFloat(formData.nonDressedBoyAmount) || 0
                calculationDetails.breakfastAmount = parseFloat(formData.breakfastAmount) || 0
                calculationDetails.lunchAmount = parseFloat(formData.lunchAmount) || 0
                calculationDetails.snacksAmount = parseFloat(formData.snacksAmount) || 0
                calculationDetails.dinnerAmount = parseFloat(formData.dinnerAmount) || 0
            }

            const finalCategory = formData.category === 'other' && formData.customCategoryName.trim()
                ? formData.customCategoryName.trim()
                : formData.category

            const expenseData: any = {
                orderId: isBulkExpense ? null : (selectedOrderIds[0] || null),
                category: finalCategory,
                amount: calculatedAmount,
                paidAmount: formData.paidAmount ? parseFloat(formData.paidAmount) : 0,
                paymentStatus: formData.paymentStatus,
                description: formData.description || null,
                recipient: formData.recipient || null,
                paymentDate: formData.paymentDate,
                eventDate: (formData.category === 'labours' || formData.category === 'boys') && formData.eventDate ? formData.eventDate : null,
                notes: formData.notes || null,
                calculationDetails: Object.keys(calculationDetails).length > 0 ? calculationDetails : null,
                isBulkExpense: isBulkExpense,
                bulkAllocations: isBulkExpense ? bulkAllocations : null,
                allocationMethod: isBulkExpense ? allocationMethod : null,
            }

            const url = expenseId ? `/api/expenses/${expenseId}` : '/api/expenses'
            const method = expenseId ? 'PUT' : 'POST'

            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(expenseData),
            })

            if (!response.ok) {
                const error = await response.json()
                throw new Error(error.error || 'Failed to save expense')
            }

            toast.success(expenseId ? 'Expense updated successfully!' : 'Expense added successfully!')
            router.push('/expenses')
        } catch (error: any) {
            console.error('Failed to save expense:', error)
            const errorMessage = error.message || 'Failed to save expense'
            setFormError(errorMessage)
            toast.error(errorMessage)
        } finally {
            setSaving(false)
        }
    }

    if (loading) return <LoadingSpinner message="Loading Expense Details" subtext="Fetching expense & event records..." />

    return (
        <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
                <FormError
                    message={formError}
                    className="bg-red-50 border border-red-200 rounded-lg px-4 py-3"
                />

                {/* Order Filter Controls */}
                <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                    <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                        <FaInfoCircle className="text-primary-500" />
                        Filter Events
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-gray-500 mb-1">Specific Date</label>
                            <CustomDatePicker
                                value={filterDate}
                                onChange={(val) => setFilterDate(val)}
                                placeholder="dd-mm-yyyy"
                                className="w-full"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-500 mb-1">Month</label>
                            <CustomSelect
                                value={filterMonth}
                                onChange={(e) => {
                                    setFilterMonth(e.target.value)
                                    if (e.target.value !== 'all') setFilterDate('')
                                }}
                                disabled={!!filterDate}
                                options={[
                                    { value: 'all', label: 'All Months' },
                                    ...['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((month, idx) => ({
                                        value: String(idx),
                                        label: month
                                    }))
                                ]}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-500 mb-1">Year</label>
                            <CustomSelect
                                value={filterYear}
                                onChange={(e) => {
                                    setFilterYear(e.target.value)
                                    if (e.target.value !== 'all') setFilterDate('')
                                }}
                                disabled={!!filterDate}
                                options={[
                                    { value: 'all', label: 'All Years' },
                                    ...[2024, 2025, 2026, 2027].map(year => ({ value: String(year), label: String(year) }))
                                ]}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-500 mb-1">Search Event/Customer</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={orderSearch}
                                    onChange={(e) => setOrderSearch(e.target.value)}
                                    placeholder="Search name, phone..."
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-1 focus:ring-primary-500"
                                />
                                {(filterDate || filterMonth !== 'all' || orderSearch) && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFilterDate('')
                                            setFilterMonth('all')
                                            setFilterYear(new Date().getFullYear().toString())
                                            setOrderSearch('')
                                        }}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 hover:text-red-500"
                                    >
                                        Reset
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Event Selection Dropdown */}
                <div className={`relative ${isEventDropdownOpen ? 'z-[9999]' : 'z-20'}`}>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Event/Order (Optional)
                    </label>
                    <div
                        className={`w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 bg-white cursor-pointer flex justify-between items-center ${!supportsBulkAllocation ? 'opacity-50 cursor-not-allowed' : ''}`}
                        onClick={() => supportsBulkAllocation && setIsEventDropdownOpen(!isEventDropdownOpen)}
                    >
                        <div className="truncate text-gray-800">
                            {!supportsBulkAllocation && selectedOrderIds.length > 1
                                ? 'Only one event allowed for labours'
                                : selectedOrderIds.length === 0
                                    ? 'No specific event/order'
                                    : selectedOrderIds.length === 1
                                        ? (() => {
                                            const o = orders.find(ord => ord.id === selectedOrderIds[0])
                                            return o ? getOrderDisplayName(o) : '1 event selected'
                                        })()
                                        : `${selectedOrderIds.length} events selected`}
                        </div>
                        <FaChevronDown className={`text-gray-400 transition-transform ${isEventDropdownOpen ? 'rotate-180' : ''}`} />
                    </div>

                    {isEventDropdownOpen && (
                        <div className="absolute z-[9999] w-full mt-2 bg-white !bg-white border border-gray-200 rounded-xl shadow-2xl overflow-hidden">
                            <div className="max-h-64 overflow-y-auto p-2">
                                <label className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={selectedOrderIds.length === 0}
                                        onChange={() => {
                                            setSelectedOrderIds([])
                                            setBulkAllocations([])
                                            setIsEventDropdownOpen(false)
                                        }}
                                        className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                                    />
                                    <span className="font-medium text-gray-900">No specific event/order</span>
                                </label>
                                <div className="h-px bg-gray-100 my-1"></div>
                                {filteredOrders.length === 0 && (
                                    <div className="p-4 text-sm text-gray-500 text-center">No events found matching your filter</div>
                                )}
                                {filteredOrders.map(order => {
                                    const isSelected = selectedOrderIds.includes(order.id)
                                    const plates = getOrderPlates(order)
                                    const eventDate = new Date(getOrderDate(order))
                                    return (
                                        <label
                                            key={order.id}
                                            className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${isSelected ? 'bg-primary-50' : 'hover:bg-gray-50'}`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={(e) => handleOrderSelection(order.id, e.target.checked)}
                                                className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                                            />
                                            <div className="flex-1 min-w-0">
                                                <div className="font-medium text-gray-900 truncate">
                                                    {order.customer?.name || 'Unknown'} - {order.eventName || 'No Event Name'}
                                                </div>
                                                <div className="text-xs text-gray-500">
                                                    {eventDate.toLocaleDateString()} • {plates} plates/members
                                                </div>
                                            </div>
                                        </label>
                                    )
                                })}
                            </div>
                            {selectedOrderIds.length > 0 && (
                                <div className="p-3 bg-gray-50 border-t border-gray-200 flex justify-between items-center">
                                    <span className="text-sm text-gray-600 font-medium">Selected: {selectedOrderIds.length}</span>
                                    <button
                                        type="button"
                                        onClick={() => setIsEventDropdownOpen(false)}
                                        className="text-sm font-semibold text-primary-600 hover:text-primary-700"
                                    >
                                        Done
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Mode Toggle Selector */}
                {!expenseId && (
                    <div className="my-6">
                        <div className="bg-slate-100 p-1.5 rounded-2xl border border-slate-200 shadow-inner max-w-xl mx-auto flex gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setEntryMode('single')
                                    setSelectedOrderIds([])
                                }}
                                className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-all duration-200 ${
                                    entryMode === 'single'
                                        ? 'bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-md shadow-orange-500/20 scale-[1.02]'
                                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 font-semibold'
                                }`}
                            >
                                <FaReceipt className={`w-4 h-4 ${entryMode === 'single' ? 'text-white' : 'text-slate-400'}`} />
                                <span>Single Expense</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setEntryMode('multiple')
                                    if (selectedOrderIds.length > 1) {
                                        setSelectedOrderIds([selectedOrderIds[0]])
                                    }
                                }}
                                className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-all duration-200 ${
                                    entryMode === 'multiple'
                                        ? 'bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-md shadow-orange-500/20 scale-[1.02]'
                                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 font-semibold'
                                }`}
                            >
                                <FaLayerGroup className={`w-4 h-4 ${entryMode === 'multiple' ? 'text-white' : 'text-slate-400'}`} />
                                <span>Multiple Expenses (Bulk Add)</span>
                            </button>
                        </div>

                        {/* Active Session Mode Indicator Banner */}
                        <div className="mt-4">
                            {entryMode === 'single' ? (
                                <div className="bg-gradient-to-r from-orange-50 via-amber-50 to-orange-50 border border-orange-200/80 rounded-xl p-3.5 flex items-center justify-between shadow-xs">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-orange-600 text-white flex items-center justify-center shadow-sm">
                                            <FaReceipt className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <h4 className="text-xs font-bold text-orange-950 uppercase tracking-wider flex items-center gap-2">
                                                Single Expense Entry
                                                <span className="text-[10px] normal-case bg-orange-200 text-orange-900 px-2 py-0.5 rounded-full font-semibold">Active Mode</span>
                                            </h4>
                                            <p className="text-[11px] text-orange-800 font-medium">Record a single expense with plate-wise calculations or event allocations</p>
                                        </div>
                                    </div>
                                    <span className="hidden sm:flex text-[11px] font-bold text-orange-700 bg-white/80 px-3 py-1 rounded-lg border border-orange-200 shadow-xs items-center gap-1.5">
                                        <FaCheckCircle className="w-3.5 h-3.5 text-orange-600" /> Single Mode Ready
                                    </span>
                                </div>
                            ) : (
                                <div className="bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 border border-amber-200/80 rounded-xl p-3.5 flex items-center justify-between shadow-xs">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center shadow-sm">
                                            <FaLayerGroup className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <h4 className="text-xs font-bold text-amber-950 uppercase tracking-wider flex items-center gap-2">
                                                Multiple Expenses (Bulk Add)
                                                <span className="text-[10px] normal-case bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full font-semibold">Active Mode</span>
                                            </h4>
                                            <p className="text-[11px] text-amber-800 font-medium">Enter multiple expense rows in a batch with category formulas & workforce auto-fill</p>
                                        </div>
                                    </div>
                                    <span className="hidden sm:flex text-[11px] font-bold text-amber-700 bg-white/80 px-3 py-1 rounded-lg border border-amber-200 shadow-xs items-center gap-1.5">
                                        <FaCheckCircle className="w-3.5 h-3.5 text-amber-600" /> Bulk Mode Ready
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {entryMode === 'multiple' ? (
                    <div className="space-y-6">
                        {/* Payment Date & Batch Header Info */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-gray-50 p-4 rounded-lg border border-gray-200">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Payment Date *</label>
                                <CustomDatePicker
                                    value={formData.paymentDate}
                                    onChange={(val) => setFormData({ ...formData, paymentDate: val })}
                                    placeholder="dd-mm-yyyy"
                                    className="w-full bg-white"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Payment Status</label>
                                <CustomSelect
                                    value={formData.paymentStatus}
                                    onChange={(e) => setFormData({ ...formData, paymentStatus: e.target.value as any })}
                                    options={[
                                        { value: 'paid', label: 'Paid' },
                                        { value: 'pending', label: 'Pending' },
                                    ]}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Batch Summary</label>
                                <div className="text-xs text-gray-600 mt-1.5 flex items-center justify-between font-medium bg-white p-2.5 rounded-lg border border-gray-200">
                                    <span>Total Items: <strong className="text-gray-900">{bulkItems.length}</strong></span>
                                    <span>Total: <strong className="text-primary-700 font-bold">{formatCurrency(bulkItems.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0))}</strong></span>
                                </div>
                            </div>
                        </div>

                        {/* Bulk Expense Items List */}
                        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs min-w-[850px]">
                                    <thead className="bg-gray-100 border-b border-gray-200">
                                        <tr>
                                            <th className="px-3 py-3 text-left font-bold text-gray-700 w-44">Category *</th>
                                            <th className="px-3 py-3 text-left font-bold text-gray-700">Description *</th>
                                            <th className="px-3 py-3 text-left font-bold text-gray-700 w-48">Recipient / Vendor</th>
                                            <th className="px-3 py-3 text-left font-bold text-gray-700 w-44">Amount *</th>
                                            <th className="px-3 py-3 text-left font-bold text-gray-700">Notes</th>
                                            <th className="px-3 py-3 text-center font-bold text-gray-700 w-24">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                        {bulkItems.map((item) => {
                                            const roleMembers = workforce.filter(m => m.role === item.category)
                                            const hasRoleMembers = WORKFORCE_RECIPIENT_ROLES.includes(item.category) && roleMembers.length > 0
                                            const isExpandableCategory = ['chef', 'labours', 'boys', 'other'].includes(item.category)

                                            return (
                                                <React.Fragment key={item.id}>
                                                    <tr className={`hover:bg-slate-50/70 transition-colors ${item.isExpanded ? 'bg-indigo-50/30' : ''}`}>
                                                        {/* Category Cell */}
                                                        <td className="px-3 py-2.5 align-top">
                                                            <CustomSelect
                                                                value={item.category}
                                                                onChange={(e) => updateBulkRow(item.id, { category: e.target.value })}
                                                                options={EXPENSE_CATEGORIES.map(cat => ({
                                                                    value: cat,
                                                                    label: cat.charAt(0).toUpperCase() + cat.slice(1)
                                                                }))}
                                                            />
                                                            {item.category === 'other' && (
                                                                <div className="mt-1">
                                                                    {item.customCategoryInputType === 'select' ? (
                                                                        <CustomSelect
                                                                            value={item.customCategoryName || ''}
                                                                            onChange={(e) => updateBulkRow(item.id, { customCategoryName: e.target.value })}
                                                                            options={[
                                                                                { value: '', label: 'Select Category...' },
                                                                                ...customCategories.map(cat => ({ value: cat, label: cat }))
                                                                            ]}
                                                                        />
                                                                    ) : (
                                                                        <input
                                                                            type="text"
                                                                            value={item.customCategoryName || ''}
                                                                            onChange={(e) => updateBulkRow(item.id, { customCategoryName: e.target.value })}
                                                                            placeholder="Custom Category Name"
                                                                            className="w-full px-2 py-1 border border-gray-300 rounded text-xs mt-1"
                                                                        />
                                                                    )}
                                                                </div>
                                                            )}
                                                        </td>

                                                        {/* Description Cell */}
                                                        <td className="px-3 py-2.5 align-top">
                                                            <input
                                                                type="text"
                                                                value={item.description}
                                                                onChange={(e) => updateBulkRow(item.id, { description: e.target.value })}
                                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-primary-500 text-xs"
                                                                placeholder={
                                                                    item.category === 'supervisor' ? 'e.g. Supervisor Charge' :
                                                                    item.category === 'chef' ? 'e.g. Catering Chef Payment' :
                                                                    item.category === 'labours' ? 'e.g. Event Labour Wages' :
                                                                    item.category === 'boys' ? 'e.g. Service Boys Payment' : 'e.g. Vegetables, Rice...'
                                                                }
                                                            />
                                                            {/* Category Quick Badges / Summaries */}
                                                            {item.category === 'chef' && (
                                                                <div className="mt-1.5 flex gap-1.5 items-center text-[10px] bg-indigo-50/70 p-1.5 rounded border border-indigo-100">
                                                                    <span className="font-semibold text-indigo-700">Plates:</span>
                                                                    <input
                                                                        type="number"
                                                                        placeholder="Qty"
                                                                        value={item.plates || ''}
                                                                        onChange={(e) => updateBulkRow(item.id, { plates: e.target.value })}
                                                                        className="w-12 px-1 py-0.5 border border-indigo-200 rounded text-center text-[10px] bg-white"
                                                                    />
                                                                    <span className="text-indigo-500 font-medium">x Rs/plate:</span>
                                                                    <input
                                                                        type="number"
                                                                        step="0.01"
                                                                        placeholder="Rate"
                                                                        value={item.rate || ''}
                                                                        onChange={(e) => updateBulkRow(item.id, { rate: e.target.value })}
                                                                        className="w-14 px-1 py-0.5 border border-indigo-200 rounded text-center text-[10px] bg-white"
                                                                    />
                                                                </div>
                                                            )}
                                                            {item.category === 'labours' && (
                                                                <div className="mt-1.5 flex flex-wrap gap-1.5 items-center text-[10px] bg-amber-50/70 p-1.5 rounded border border-amber-100">
                                                                    <span className="font-semibold text-amber-700">Qty:</span>
                                                                    <input
                                                                        type="number"
                                                                        placeholder="No."
                                                                        value={item.numLabours || ''}
                                                                        onChange={(e) => updateBulkRow(item.id, { numLabours: e.target.value })}
                                                                        className="w-10 px-1 py-0.5 border border-amber-200 rounded text-center text-[10px] bg-white"
                                                                    />
                                                                    <span className="text-amber-500 font-medium">x Rs:</span>
                                                                    <input
                                                                        type="number"
                                                                        step="0.01"
                                                                        placeholder="Rate"
                                                                        value={item.rateLabour || ''}
                                                                        onChange={(e) => updateBulkRow(item.id, { rateLabour: e.target.value })}
                                                                        className="w-12 px-1 py-0.5 border border-amber-200 rounded text-center text-[10px] bg-white"
                                                                    />
                                                                    <span className="text-amber-500 font-medium">+ Extra:</span>
                                                                    <input
                                                                        type="number"
                                                                        step="0.01"
                                                                        placeholder="0"
                                                                        value={item.additionalPayment || ''}
                                                                        onChange={(e) => updateBulkRow(item.id, { additionalPayment: e.target.value })}
                                                                        className="w-12 px-1 py-0.5 border border-amber-200 rounded text-center text-[10px] bg-white"
                                                                    />
                                                                </div>
                                                            )}
                                                            {item.category === 'boys' && (
                                                                <div className="mt-1.5 flex flex-wrap gap-1.5 items-center text-[10px] bg-purple-50/70 p-1.5 rounded border border-purple-100">
                                                                    <span className="font-semibold text-purple-700">Dressed:</span>
                                                                    <span className="text-purple-900 font-bold">{item.dressedBoys || '0'} @ Rs.{item.dressedBoyAmount || '0'}</span>
                                                                    <span className="text-purple-300">|</span>
                                                                    <span className="font-semibold text-purple-700">Non-Dressed:</span>
                                                                    <span className="text-purple-900 font-bold">{item.nonDressedBoys || '0'} @ Rs.{item.nonDressedBoyAmount || '0'}</span>
                                                                </div>
                                                            )}
                                                        </td>

                                                        {/* Recipient Cell */}
                                                        <td className="px-3 py-2.5 align-top">
                                                            {hasRoleMembers ? (
                                                                <CustomSelect
                                                                    value={item.recipient}
                                                                    onChange={(e) => updateBulkRow(item.id, { recipient: e.target.value })}
                                                                    placeholder={`Select ${item.category}`}
                                                                    options={roleMembers.map(member => ({
                                                                        value: member.name,
                                                                        label: member.name
                                                                    }))}
                                                                />
                                                            ) : (
                                                                <input
                                                                    type="text"
                                                                    value={item.recipient}
                                                                    onChange={(e) => updateBulkRow(item.id, { recipient: e.target.value })}
                                                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-primary-500 text-xs"
                                                                    placeholder={
                                                                        item.category === 'supervisor' ? 'Supervisor Name' :
                                                                        item.category === 'chef' ? 'Chef Name' : 'Vendor / Person Name'
                                                                    }
                                                                />
                                                            )}
                                                        </td>

                                                        {/* Amount Cell */}
                                                        <td className="px-3 py-2.5 align-top relative">
                                                            <div className="relative flex items-center">
                                                                <input
                                                                    type="text"
                                                                    value={item.amount}
                                                                    onChange={(e) => updateBulkRow(item.id, { amount: e.target.value })}
                                                                    onBlur={(e) => {
                                                                        try {
                                                                            const val = e.target.value.trim()
                                                                            if (!val) return
                                                                            const sanitized = val.replace(/[^0-9+\-*/().\s]/g, '')
                                                                            const result = new Function(`return ${sanitized}`)()
                                                                            if (typeof result === 'number' && !isNaN(result)) {
                                                                                updateBulkRow(item.id, { amount: Number(result.toFixed(2)).toString() })
                                                                            }
                                                                        } catch (err) {}
                                                                    }}
                                                                    className="w-full pl-2 pr-8 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-primary-500 text-xs font-semibold"
                                                                    placeholder="0.00"
                                                                />
                                                                <button
                                                                    type="button"
                                                                    onClick={() => updateBulkRow(item.id, { showCalc: !item.showCalc, calcExpr: item.amount })}
                                                                    className="absolute right-2 text-gray-400 hover:text-indigo-600"
                                                                    title="Open Calculator"
                                                                >
                                                                    <FaCalculator className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>

                                                            {/* Popup Calculator */}
                                                            {item.showCalc && (
                                                                <div className="absolute right-0 mt-1 p-3 bg-white border border-gray-200 rounded-xl shadow-xl z-50 w-52">
                                                                    <div className="flex items-center justify-between mb-2">
                                                                        <span className="text-[10px] font-bold text-gray-700">Calculator</span>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => updateBulkRow(item.id, { showCalc: false })}
                                                                            className="text-gray-400 hover:text-gray-600"
                                                                        >
                                                                            <FaTimes className="w-3 h-3" />
                                                                        </button>
                                                                    </div>
                                                                    <input
                                                                        type="text"
                                                                        value={item.calcExpr}
                                                                        onChange={(e) => updateBulkRow(item.id, { calcExpr: e.target.value })}
                                                                        className="w-full px-2 py-1 mb-2 border border-gray-300 rounded text-right text-xs font-mono focus:ring-1 focus:ring-indigo-500 outline-none"
                                                                        placeholder="0"
                                                                    />
                                                                    <div className="grid grid-cols-4 gap-1 text-[10px]">
                                                                        {['C', '(', ')', '/'].map(btn => (
                                                                            <button
                                                                                key={btn}
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    if (btn === 'C') updateBulkRow(item.id, { calcExpr: '' })
                                                                                    else updateBulkRow(item.id, { calcExpr: item.calcExpr + btn })
                                                                                }}
                                                                                className="p-1.5 bg-gray-100 hover:bg-gray-200 rounded font-semibold text-gray-700"
                                                                            >
                                                                                {btn}
                                                                            </button>
                                                                        ))}
                                                                        {['7', '8', '9', '*'].map(btn => (
                                                                            <button
                                                                                key={btn}
                                                                                type="button"
                                                                                onClick={() => updateBulkRow(item.id, { calcExpr: item.calcExpr + btn })}
                                                                                className="p-1.5 bg-gray-50 hover:bg-gray-100 rounded font-semibold text-gray-800"
                                                                            >
                                                                                {btn}
                                                                            </button>
                                                                        ))}
                                                                        {['4', '5', '6', '-'].map(btn => (
                                                                            <button
                                                                                key={btn}
                                                                                type="button"
                                                                                onClick={() => updateBulkRow(item.id, { calcExpr: item.calcExpr + btn })}
                                                                                className="p-1.5 bg-gray-50 hover:bg-gray-100 rounded font-semibold text-gray-800"
                                                                            >
                                                                                {btn}
                                                                            </button>
                                                                        ))}
                                                                        {['1', '2', '3', '+'].map(btn => (
                                                                            <button
                                                                                key={btn}
                                                                                type="button"
                                                                                onClick={() => updateBulkRow(item.id, { calcExpr: item.calcExpr + btn })}
                                                                                className="p-1.5 bg-gray-50 hover:bg-gray-100 rounded font-semibold text-gray-800"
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
                                                                                        try {
                                                                                            const sanitized = item.calcExpr.replace(/[^0-9+\-*/().]/g, '')
                                                                                            if (!sanitized) return
                                                                                            const result = new Function(`return ${sanitized}`)()
                                                                                            if (typeof result === 'number' && !isNaN(result)) {
                                                                                                updateBulkRow(item.id, { calcExpr: Number(result.toFixed(2)).toString() })
                                                                                            }
                                                                                        } catch (e) {
                                                                                            toast.error('Invalid expression')
                                                                                        }
                                                                                    } else if (btn === 'Use') {
                                                                                        try {
                                                                                            const sanitized = item.calcExpr.replace(/[^0-9+\-*/().]/g, '')
                                                                                            if (!sanitized) return
                                                                                            const result = new Function(`return ${sanitized}`)()
                                                                                            if (typeof result === 'number' && !isNaN(result)) {
                                                                                                updateBulkRow(item.id, { amount: Number(result.toFixed(2)).toString(), showCalc: false })
                                                                                            }
                                                                                        } catch (e) {
                                                                                            toast.error('Invalid expression')
                                                                                        }
                                                                                    } else {
                                                                                        updateBulkRow(item.id, { calcExpr: item.calcExpr + btn })
                                                                                    }
                                                                                }}
                                                                                className={`p-1.5 rounded font-semibold ${btn === 'Use' ? 'col-span-2 bg-indigo-600 hover:bg-indigo-700 text-white' : btn === '=' ? 'bg-indigo-100 hover:bg-indigo-200 text-indigo-700' : 'bg-gray-50 hover:bg-gray-100 text-gray-800'}`}
                                                                            >
                                                                                {btn}
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </td>

                                                        {/* Notes Cell */}
                                                        <td className="px-3 py-2.5 align-top">
                                                            <input
                                                                type="text"
                                                                value={item.notes}
                                                                onChange={(e) => updateBulkRow(item.id, { notes: e.target.value })}
                                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-1 focus:ring-primary-500 text-xs"
                                                                placeholder="Optional notes"
                                                            />
                                                        </td>

                                                        {/* Actions Cell */}
                                                        <td className="px-3 py-2.5 text-center align-top">
                                                            <div className="flex items-center justify-center gap-1">
                                                                {isExpandableCategory && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => updateBulkRow(item.id, { isExpanded: !item.isExpanded })}
                                                                        className={`p-1.5 rounded transition-colors ${item.isExpanded ? 'bg-indigo-100 text-indigo-700' : 'text-gray-400 hover:text-indigo-600 hover:bg-gray-100'}`}
                                                                        title="Category Formula & Details"
                                                                    >
                                                                        <FaChevronDown className={`w-3.5 h-3.5 transition-transform ${item.isExpanded ? 'rotate-180' : ''}`} />
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => duplicateBulkRow(item.id)}
                                                                    className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors"
                                                                    title="Duplicate Row"
                                                                >
                                                                    <FaCopy className="w-3.5 h-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={bulkItems.length === 1}
                                                                    onClick={() => removeBulkRow(item.id)}
                                                                    className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 disabled:opacity-30 disabled:hover:text-gray-400 rounded transition-colors"
                                                                    title="Delete Row"
                                                                >
                                                                    <FaTrash className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>

                                                    {/* Expanded Detail Drawer Sub-Row */}
                                                    {item.isExpanded && (
                                                        <tr key={`${item.id}-details`} className="bg-slate-50/80 border-b border-indigo-100">
                                                            <td colSpan={6} className="px-4 py-3">
                                                                <div className="bg-white p-4 rounded-xl border border-indigo-100 shadow-sm space-y-3">
                                                                    <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                                                                        <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                                                                            <FaInfoCircle className="text-indigo-500" />
                                                                            {item.category.toUpperCase()} Calculation Details & Formula
                                                                        </span>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => updateBulkRow(item.id, { isExpanded: false })}
                                                                            className="text-xs text-gray-400 hover:text-gray-600 font-semibold"
                                                                        >
                                                                            Close
                                                                        </button>
                                                                    </div>

                                                                    {/* Chef Details */}
                                                                    {item.category === 'chef' && (
                                                                        <div className="space-y-3 text-xs">
                                                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                                                <div>
                                                                                    <label className="block text-[11px] font-semibold text-gray-700 mb-1">Calculation Method</label>
                                                                                    <CustomSelect
                                                                                        value={item.chefMethod || 'plate-wise'}
                                                                                        onChange={(e) => updateBulkRow(item.id, { chefMethod: e.target.value as any })}
                                                                                        options={[
                                                                                            { value: 'plate-wise', label: 'Plate-wise' },
                                                                                            { value: 'total', label: 'Total Amount' },
                                                                                        ]}
                                                                                    />
                                                                                </div>
                                                                                {item.chefMethod !== 'total' && (
                                                                                    <>
                                                                                        <div>
                                                                                            <label className="block text-[11px] font-semibold text-gray-700 mb-1">Number of Plates</label>
                                                                                            <input
                                                                                                type="number"
                                                                                                value={item.plates || ''}
                                                                                                onChange={(e) => updateBulkRow(item.id, { plates: e.target.value })}
                                                                                                placeholder="Plates count"
                                                                                                className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
                                                                                            />
                                                                                        </div>
                                                                                        <div>
                                                                                            <label className="block text-[11px] font-semibold text-gray-700 mb-1">Rate per Plate (Rs)</label>
                                                                                            <input
                                                                                                type="number"
                                                                                                step="0.01"
                                                                                                value={item.rate || ''}
                                                                                                onChange={(e) => updateBulkRow(item.id, { rate: e.target.value })}
                                                                                                placeholder="Rate per plate"
                                                                                                className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
                                                                                            />
                                                                                        </div>
                                                                                    </>
                                                                                )}
                                                                            </div>

                                                                            {item.chefMethod !== 'total' && (
                                                                                <div className="space-y-2 mt-2">
                                                                                    <label className="block text-[11px] font-semibold text-gray-700">Meal Types Breakdown (Optional)</label>
                                                                                    <div className="flex flex-wrap gap-2">
                                                                                        {(availableMealTypes.length > 0 ? availableMealTypes : [
                                                                                            { id: 'breakfast', label: 'Breakfast' },
                                                                                            { id: 'lunch', label: 'Lunch' },
                                                                                            { id: 'snacks', label: 'Snacks' },
                                                                                            { id: 'dinner', label: 'Dinner' }
                                                                                        ]).map(meal => {
                                                                                            const isSelected = (item.selectedMealTypes || []).some(mt => mt.id === meal.id)
                                                                                            return (
                                                                                                <button
                                                                                                    key={meal.id}
                                                                                                    type="button"
                                                                                                    onClick={() => {
                                                                                                        const current = item.selectedMealTypes || []
                                                                                                        let next = []
                                                                                                        if (isSelected) {
                                                                                                            next = current.filter(mt => mt.id !== meal.id)
                                                                                                        } else {
                                                                                                            let specificMealPlates = 0
                                                                                                            selectedOrderIds.forEach(orderId => {
                                                                                                                const selectedOrder = orders.find(o => o.id === orderId)
                                                                                                                if (selectedOrder && selectedOrder.mealTypeAmounts) {
                                                                                                                    Object.entries(selectedOrder.mealTypeAmounts).forEach(([key, mealData]) => {
                                                                                                                        let label = key
                                                                                                                        if (mealData && typeof mealData === 'object' && (mealData as any).menuType) {
                                                                                                                            label = (mealData as any).menuType
                                                                                                                        }
                                                                                                                        if (label.toLowerCase().trim() === meal.id) {
                                                                                                                            if (mealData && typeof mealData === 'object') {
                                                                                                                                const p = (mealData as any).numberOfPlates || (mealData as any).numberOfMembers || 0
                                                                                                                                specificMealPlates += p
                                                                                                                            }
                                                                                                                        }
                                                                                                                    })
                                                                                                                }
                                                                                                            })

                                                                                                            let initialPlates = ''
                                                                                                            if (specificMealPlates > 0) {
                                                                                                                initialPlates = specificMealPlates.toString()
                                                                                                            } else if (current.length === 0 && selectedOrderIds.length > 0) {
                                                                                                                const order = orders.find(o => o.id === selectedOrderIds[0])
                                                                                                                if (order) {
                                                                                                                    const p = getOrderPlates(order)
                                                                                                                    if (p > 0) initialPlates = p.toString()
                                                                                                                }
                                                                                                            }

                                                                                                            next = [
                                                                                                                ...current,
                                                                                                                {
                                                                                                                    id: meal.id,
                                                                                                                    label: meal.label,
                                                                                                                    plates: initialPlates
                                                                                                                }
                                                                                                            ]
                                                                                                        }

                                                                                                        const sumMealPlates = next.reduce((sum, mt) => sum + (parseFloat(mt.plates) || 0), 0)
                                                                                                        const rate = parseFloat(item.rate || '0') || 0
                                                                                                        const totalAmt = sumMealPlates * rate

                                                                                                        updateBulkRow(item.id, {
                                                                                                            selectedMealTypes: next,
                                                                                                            plates: sumMealPlates > 0 ? sumMealPlates.toString() : item.plates,
                                                                                                            amount: totalAmt > 0 ? totalAmt.toFixed(2) : item.amount
                                                                                                        })
                                                                                                    }}
                                                                                                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-all ${
                                                                                                        isSelected
                                                                                                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs font-bold'
                                                                                                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                                                                                                    }`}
                                                                                                >
                                                                                                    {meal.label}
                                                                                                </button>
                                                                                            )
                                                                                        })}
                                                                                    </div>

                                                                                    {/* Individual Meal Type Plate Inputs */}
                                                                                    {(item.selectedMealTypes || []).length > 0 && (
                                                                                        <div className="bg-indigo-50/60 p-3 rounded-xl border border-indigo-100 space-y-2 mt-2">
                                                                                            <label className="block text-[11px] font-bold text-indigo-950">Plates per Meal Type</label>
                                                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                                                                {(item.selectedMealTypes || []).map((mt, index) => (
                                                                                                    <div key={mt.id} className="flex items-center gap-2 bg-white p-2 rounded-lg border border-indigo-100 shadow-2xs">
                                                                                                        <span className="text-xs font-semibold text-indigo-900 w-24 truncate">{mt.label}</span>
                                                                                                        <input
                                                                                                            type="number"
                                                                                                            value={mt.plates}
                                                                                                            onChange={(e) => {
                                                                                                                const newMealTypes = [...(item.selectedMealTypes || [])]
                                                                                                                newMealTypes[index] = { ...newMealTypes[index], plates: e.target.value }
                                                                                                                const sumPlates = newMealTypes.reduce((sum, m) => sum + (parseFloat(m.plates) || 0), 0)
                                                                                                                const r = parseFloat(item.rate || '0') || 0
                                                                                                                const tot = sumPlates * r
                                                                                                                updateBulkRow(item.id, {
                                                                                                                    selectedMealTypes: newMealTypes,
                                                                                                                    plates: sumPlates > 0 ? sumPlates.toString() : item.plates,
                                                                                                                    amount: tot > 0 ? tot.toFixed(2) : item.amount
                                                                                                                })
                                                                                                            }}
                                                                                                            placeholder="Plates"
                                                                                                            className="flex-1 px-2.5 py-1 border border-gray-300 rounded-md text-xs font-medium focus:ring-1 focus:ring-indigo-500"
                                                                                                        />
                                                                                                    </div>
                                                                                                ))}
                                                                                            </div>
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    )}

                                                                    {/* Labours Details */}
                                                                    {item.category === 'labours' && (
                                                                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                                                                            <div>
                                                                                <label className="block text-[11px] font-semibold text-gray-700 mb-1">Event Date</label>
                                                                                <CustomDatePicker
                                                                                    value={item.eventDate || formData.paymentDate}
                                                                                    onChange={(val) => updateBulkRow(item.id, { eventDate: val })}
                                                                                    placeholder="dd-mm-yyyy"
                                                                                    className="w-full bg-white"
                                                                                />
                                                                            </div>
                                                                            <div>
                                                                                <label className="block text-[11px] font-semibold text-gray-700 mb-1">Number of Labours</label>
                                                                                <input
                                                                                    type="number"
                                                                                    value={item.numLabours || ''}
                                                                                    onChange={(e) => updateBulkRow(item.id, { numLabours: e.target.value })}
                                                                                    placeholder="Quantity"
                                                                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
                                                                                />
                                                                            </div>
                                                                            <div>
                                                                                <label className="block text-[11px] font-semibold text-gray-700 mb-1">Rate per Labour (Rs)</label>
                                                                                <input
                                                                                    type="number"
                                                                                    step="0.01"
                                                                                    value={item.rateLabour || ''}
                                                                                    onChange={(e) => updateBulkRow(item.id, { rateLabour: e.target.value })}
                                                                                    placeholder="Rate per labour"
                                                                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
                                                                                />
                                                                            </div>
                                                                            <div>
                                                                                <label className="block text-[11px] font-semibold text-gray-700 mb-1">Additional Payment (Rs)</label>
                                                                                <input
                                                                                    type="number"
                                                                                    step="0.01"
                                                                                    value={item.additionalPayment || ''}
                                                                                    onChange={(e) => updateBulkRow(item.id, { additionalPayment: e.target.value })}
                                                                                    placeholder="Extra amount"
                                                                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
                                                                                />
                                                                            </div>
                                                                        </div>
                                                                    )}

                                                                    {/* Boys Details */}
                                                                    {item.category === 'boys' && (
                                                                        <div className="space-y-3 text-xs">
                                                                            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                                                                                <div>
                                                                                    <label className="block text-[11px] font-semibold text-gray-700 mb-1">Event Date</label>
                                                                                    <CustomDatePicker
                                                                                        value={item.eventDate || formData.paymentDate}
                                                                                        onChange={(val) => updateBulkRow(item.id, { eventDate: val })}
                                                                                        placeholder="dd-mm-yyyy"
                                                                                        className="w-full bg-white"
                                                                                    />
                                                                                </div>
                                                                                <div>
                                                                                    <label className="block text-[11px] font-semibold text-gray-700 mb-1">Dressed Boys</label>
                                                                                    <input
                                                                                        type="number"
                                                                                        value={item.dressedBoys || ''}
                                                                                        onChange={(e) => updateBulkRow(item.id, { dressedBoys: e.target.value })}
                                                                                        placeholder="Qty"
                                                                                        className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
                                                                                    />
                                                                                </div>
                                                                                <div>
                                                                                    <label className="block text-[11px] font-semibold text-gray-700 mb-1">Dressed Rate (Rs)</label>
                                                                                    <input
                                                                                        type="number"
                                                                                        step="0.01"
                                                                                        value={item.dressedBoyAmount || ''}
                                                                                        onChange={(e) => updateBulkRow(item.id, { dressedBoyAmount: e.target.value })}
                                                                                        placeholder="Rate"
                                                                                        className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
                                                                                    />
                                                                                </div>
                                                                                <div>
                                                                                    <label className="block text-[11px] font-semibold text-gray-700 mb-1">Non-Dressed Boys</label>
                                                                                    <input
                                                                                        type="number"
                                                                                        value={item.nonDressedBoys || ''}
                                                                                        onChange={(e) => updateBulkRow(item.id, { nonDressedBoys: e.target.value })}
                                                                                        placeholder="Qty"
                                                                                        className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
                                                                                    />
                                                                                </div>
                                                                                <div>
                                                                                    <label className="block text-[11px] font-semibold text-gray-700 mb-1">Non-Dressed Rate (Rs)</label>
                                                                                    <input
                                                                                        type="number"
                                                                                        step="0.01"
                                                                                        value={item.nonDressedBoyAmount || ''}
                                                                                        onChange={(e) => updateBulkRow(item.id, { nonDressedBoyAmount: e.target.value })}
                                                                                        placeholder="Rate"
                                                                                        className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
                                                                                    />
                                                                                </div>
                                                                            </div>

                                                                            <div>
                                                                                <label className="block text-[11px] font-semibold text-gray-700 mb-1">Meal Amounts</label>
                                                                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                                                                    <div>
                                                                                        <span className="text-[10px] text-gray-500">Breakfast (Rs)</span>
                                                                                        <input
                                                                                            type="number"
                                                                                            step="0.01"
                                                                                            value={item.breakfastAmount || ''}
                                                                                            onChange={(e) => updateBulkRow(item.id, { breakfastAmount: e.target.value })}
                                                                                            className="w-full px-2.5 py-1 border border-gray-300 rounded text-xs"
                                                                                            placeholder="0.00"
                                                                                        />
                                                                                    </div>
                                                                                    <div>
                                                                                        <span className="text-[10px] text-gray-500">Lunch (Rs)</span>
                                                                                        <input
                                                                                            type="number"
                                                                                            step="0.01"
                                                                                            value={item.lunchAmount || ''}
                                                                                            onChange={(e) => updateBulkRow(item.id, { lunchAmount: e.target.value })}
                                                                                            className="w-full px-2.5 py-1 border border-gray-300 rounded text-xs"
                                                                                            placeholder="0.00"
                                                                                        />
                                                                                    </div>
                                                                                    <div>
                                                                                        <span className="text-[10px] text-gray-500">Snacks (Rs)</span>
                                                                                        <input
                                                                                            type="number"
                                                                                            step="0.01"
                                                                                            value={item.snacksAmount || ''}
                                                                                            onChange={(e) => updateBulkRow(item.id, { snacksAmount: e.target.value })}
                                                                                            className="w-full px-2.5 py-1 border border-gray-300 rounded text-xs"
                                                                                            placeholder="0.00"
                                                                                        />
                                                                                    </div>
                                                                                    <div>
                                                                                        <span className="text-[10px] text-gray-500">Dinner (Rs)</span>
                                                                                        <input
                                                                                            type="number"
                                                                                            step="0.01"
                                                                                            value={item.dinnerAmount || ''}
                                                                                            onChange={(e) => updateBulkRow(item.id, { dinnerAmount: e.target.value })}
                                                                                            className="w-full px-2.5 py-1 border border-gray-300 rounded text-xs"
                                                                                            placeholder="0.00"
                                                                                        />
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    )}

                                                                    {/* Other / Custom Category Details */}
                                                                    {item.category === 'other' && (
                                                                        <div className="space-y-2 text-xs">
                                                                            <label className="block text-[11px] font-semibold text-gray-700">Custom Category Name</label>
                                                                            <div className="flex gap-2">
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => updateBulkRow(item.id, { customCategoryInputType: 'select', customCategoryName: '' })}
                                                                                    className={`px-3 py-1 rounded text-xs border ${item.customCategoryInputType === 'select' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-700 border-gray-300'}`}
                                                                                >
                                                                                    Select Existing
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => updateBulkRow(item.id, { customCategoryInputType: 'input', customCategoryName: '' })}
                                                                                    className={`px-3 py-1 rounded text-xs border ${item.customCategoryInputType === 'input' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-700 border-gray-300'}`}
                                                                                >
                                                                                    Add New
                                                                                </button>
                                                                            </div>
                                                                            {item.customCategoryInputType === 'select' ? (
                                                                                <CustomSelect
                                                                                    value={item.customCategoryName || ''}
                                                                                    onChange={(e) => updateBulkRow(item.id, { customCategoryName: e.target.value })}
                                                                                    options={[
                                                                                        { value: '', label: 'Select a custom category...' },
                                                                                        ...customCategories.map(cat => ({ value: cat, label: cat.charAt(0).toUpperCase() + cat.slice(1) }))
                                                                                    ]}
                                                                                />
                                                                            ) : (
                                                                                <input
                                                                                    type="text"
                                                                                    value={item.customCategoryName || ''}
                                                                                    onChange={(e) => updateBulkRow(item.id, { customCategoryName: e.target.value })}
                                                                                    placeholder="Enter custom category name"
                                                                                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
                                                                                />
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Add Row Button */}
                        <div className="flex justify-start">
                            <button
                                type="button"
                                onClick={addBulkRow}
                                className="flex items-center gap-1.5 px-4 py-2 border border-dashed border-indigo-300 rounded-lg text-indigo-600 hover:bg-indigo-50 font-semibold text-xs active:scale-95 transition-all shadow-sm"
                            >
                                <FaPlus className="w-3 h-3" /> Add Another Expense Row
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* Category and Calculation Method */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 relative z-10">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Category *</label>
                        <CustomSelect
                            value={formData.category}
                            onChange={(e) => {
                                const newCat = e.target.value;
                                const members = workforce.filter(m => m.role === newCat);
                                const defaultRecipient = members.length > 0 ? members[0].name : '';
                                setFormData({
                                    ...formData,
                                    category: newCat,
                                    customCategoryName: newCat !== 'other' ? '' : formData.customCategoryName,
                                    calculationMethod: 'total',
                                    amount: '',
                                    plates: '',
                                    numberOfLabours: '',
                                    labourAmount: '',
                                    dressedBoys: '',
                                    dressedBoyAmount: '',
                                    nonDressedBoys: '',
                                    nonDressedBoyAmount: '',
                                    recipient: defaultRecipient,
                                    selectedMealTypes: [],
                                });
                            }}
                            options={EXPENSE_CATEGORIES.map(cat => ({
                                value: cat,
                                label: cat.charAt(0).toUpperCase() + cat.slice(1)
                            }))}
                        />
                    </div>

                    {formData.category === 'chef' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Calculation Method *</label>
                                <CustomSelect
                                    value={formData.calculationMethod}
                                    onChange={(e) => setFormData({ ...formData, calculationMethod: e.target.value as 'plate-wise' | 'total', amount: '', plates: '' })}
                                    options={[
                                        { value: 'total', label: 'Total Amount' },
                                        { value: 'plate-wise', label: 'Plate-wise' },
                                    ]}
                                />
                            </div>
                            {selectedOrderIds.length > 0 && availableMealTypes.length > 0 && (
                                <div className="md:col-span-2">
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Meal Types (Optional)</label>
                                    <div className="flex flex-wrap gap-2">
                                        {availableMealTypes.map(meal => {
                                            const isSelected = formData.selectedMealTypes.some(mt => mt.id === meal.id)
                                            return (
                                                <button
                                                    key={meal.id}
                                                    type="button"
                                                    onClick={() => handleMealTypeToggle(meal.id, meal.label)}
                                                    className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${isSelected ? 'bg-primary-50 text-primary-700 border-primary-200' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'}`}
                                                >
                                                    {meal.label}
                                                </button>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {formData.category === 'other' && (
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">Custom Category Name *</label>
                            <div className="space-y-2">
                                <div className="flex gap-2 mb-2">
                                    <button
                                        type="button"
                                        onClick={() => { setCustomCategoryInputType('select'); setFormData({ ...formData, customCategoryName: '' }) }}
                                        className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${customCategoryInputType === 'select' ? 'bg-primary-500 text-white' : 'bg-white text-gray-700 border-gray-300'}`}
                                    >
                                        Select Existing
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setCustomCategoryInputType('input'); setFormData({ ...formData, customCategoryName: '' }) }}
                                        className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${customCategoryInputType === 'input' ? 'bg-primary-500 text-white' : 'bg-white text-gray-700 border-gray-300'}`}
                                    >
                                        Add New
                                    </button>
                                </div>
                                {customCategoryInputType === 'select' ? (
                                    <CustomSelect
                                        value={formData.customCategoryName}
                                        onChange={(e) => setFormData({ ...formData, customCategoryName: e.target.value })}
                                        options={[
                                            { value: '', label: 'Select a category...' },
                                            ...customCategories.map((cat) => ({
                                                value: cat,
                                                label: cat.charAt(0).toUpperCase() + cat.slice(1)
                                            }))
                                        ]}
                                    />
                                ) : (
                                    <input
                                        type="text"
                                        required
                                        value={formData.customCategoryName}
                                        onChange={(e) => setFormData({ ...formData, customCategoryName: e.target.value })}
                                        placeholder="Enter custom category name"
                                        className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                                    />
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Dynamic Fields */}
                <div className="bg-gray-50 rounded-lg p-4 space-y-4">
                    {formData.category === 'chef' && formData.calculationMethod === 'plate-wise' && (
                        <>
                            {formData.selectedMealTypes.length > 0 ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border border-gray-200 bg-white p-4 rounded-lg">
                                    <div className="space-y-3">
                                        <label className="block text-sm font-medium text-gray-700">Plates per Meal Type *</label>
                                        {formData.selectedMealTypes.map((mt, index) => (
                                            <div key={mt.id} className="flex items-center gap-3">
                                                <span className="text-sm font-medium text-gray-600 w-24 truncate">{mt.label}</span>
                                                <input
                                                    type="number"
                                                    required
                                                    value={mt.plates}
                                                    onChange={(e) => {
                                                        const newMealTypes = [...formData.selectedMealTypes]
                                                        newMealTypes[index].plates = e.target.value
                                                        const totalPlates = newMealTypes.reduce((sum, mt) => sum + (parseFloat(mt.plates) || 0), 0)
                                                        setFormData({
                                                            ...formData,
                                                            selectedMealTypes: newMealTypes,
                                                            plates: totalPlates > 0 ? totalPlates.toString() : formData.plates
                                                        })
                                                    }}
                                                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-sm"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">Amount per Plate *</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            required
                                            value={formData.amount}
                                            onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg"
                                        />
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">Number of Plates *</label>
                                        <input
                                            type="number"
                                            required
                                            value={formData.plates}
                                            onChange={(e) => setFormData({ ...formData, plates: e.target.value })}
                                            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">Amount per Plate *</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            required
                                            value={formData.amount}
                                            onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg"
                                        />
                                    </div>
                                </div>
                            )}
                            <div className="bg-gray-100 border border-gray-200 p-4 rounded-lg">
                                <p className="text-sm font-semibold text-gray-800">Total Amount: {formatCurrency(calculatedAmount)}</p>
                            </div>
                        </>
                    )}

                    {formData.category === 'chef' && formData.calculationMethod === 'total' && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Total Amount *</label>
                            <input
                                type="number"
                                step="0.01"
                                required
                                value={formData.amount}
                                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg"
                            />
                        </div>
                    )}

                    {formData.category === 'supervisor' && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Event Amount *</label>
                            <input
                                type="number"
                                step="0.01"
                                required
                                value={formData.amount}
                                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg"
                            />
                        </div>
                    )}

                    {formData.category === 'labours' && (
                        <>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Event Date *</label>
                                    <CustomDatePicker
                                        value={formData.eventDate}
                                        onChange={(val) => setFormData({ ...formData, eventDate: val })}
                                        placeholder="dd-mm-yyyy"
                                        className="w-full"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Number of Labours *</label>
                                    <input
                                        type="number"
                                        required
                                        value={formData.numberOfLabours}
                                        onChange={(e) => setFormData({ ...formData, numberOfLabours: e.target.value })}
                                        className="w-full px-4 py-2.5 border border-gray-300 rounded-lg"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Amount per Labour *</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        required
                                        value={formData.labourAmount}
                                        onChange={(e) => setFormData({ ...formData, labourAmount: e.target.value })}
                                        className="w-full px-4 py-2.5 border border-gray-300 rounded-lg"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Additional Payment</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={formData.additionalPayment}
                                        onChange={(e) => setFormData({ ...formData, additionalPayment: e.target.value })}
                                        className="w-full px-4 py-2.5 border border-gray-300 rounded-lg"
                                        placeholder="0.00"
                                    />
                                </div>
                            </div>
                            <div className="bg-gray-100 border border-gray-200 p-4 rounded-lg">
                                <p className="text-sm font-semibold text-gray-800">Total Amount: {formatCurrency(calculatedAmount)}</p>
                            </div>
                        </>
                    )}

                    {formData.category === 'boys' && (
                        <>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                <div className="md:col-span-2 lg:col-span-4">
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Event Date *</label>
                                    <CustomDatePicker
                                        value={formData.eventDate}
                                        onChange={(val) => setFormData({ ...formData, eventDate: val })}
                                        placeholder="dd-mm-yyyy"
                                        className="w-full"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Dressed Boys *</label>
                                    <input type="number" required value={formData.dressedBoys} onChange={(e) => setFormData({ ...formData, dressedBoys: e.target.value })} className="w-full px-4 py-2.5 border border-gray-300 rounded-lg" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Dressed Rate *</label>
                                    <input type="number" step="0.01" required value={formData.dressedBoyAmount} onChange={(e) => setFormData({ ...formData, dressedBoyAmount: e.target.value })} className="w-full px-4 py-2.5 border border-gray-300 rounded-lg" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Non-Dressed Boys *</label>
                                    <input type="number" required value={formData.nonDressedBoys} onChange={(e) => setFormData({ ...formData, nonDressedBoys: e.target.value })} className="w-full px-4 py-2.5 border border-gray-300 rounded-lg" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Non-Dressed Rate *</label>
                                    <input type="number" step="0.01" required value={formData.nonDressedBoyAmount} onChange={(e) => setFormData({ ...formData, nonDressedBoyAmount: e.target.value })} className="w-full px-4 py-2.5 border border-gray-300 rounded-lg" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Breakfast Amount</label>
                                    <input type="number" step="0.01" value={formData.breakfastAmount} onChange={(e) => setFormData({ ...formData, breakfastAmount: e.target.value })} className="w-full px-4 py-2.5 border border-gray-300 rounded-lg" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Lunch Amount</label>
                                    <input type="number" step="0.01" value={formData.lunchAmount} onChange={(e) => setFormData({ ...formData, lunchAmount: e.target.value })} className="w-full px-4 py-2.5 border border-gray-300 rounded-lg" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Snacks Amount</label>
                                    <input type="number" step="0.01" value={formData.snacksAmount} onChange={(e) => setFormData({ ...formData, snacksAmount: e.target.value })} className="w-full px-4 py-2.5 border border-gray-300 rounded-lg" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Dinner Amount</label>
                                    <input type="number" step="0.01" value={formData.dinnerAmount} onChange={(e) => setFormData({ ...formData, dinnerAmount: e.target.value })} className="w-full px-4 py-2.5 border border-gray-300 rounded-lg" />
                                </div>
                            </div>
                            <div className="bg-gray-100 border border-gray-200 p-4 rounded-lg">
                                <p className="text-sm font-semibold text-gray-800">Total Amount: {formatCurrency(calculatedAmount)}</p>
                            </div>
                        </>
                    )}

                    {!['chef', 'supervisor', 'labours', 'boys'].includes(formData.category) && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Amount *</label>
                            <input
                                type="number"
                                step="0.01"
                                required
                                value={formData.amount}
                                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg"
                            />
                        </div>
                    )}
                </div>

                {/* Payment Date and Recipient */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Payment Date *</label>
                        <CustomDatePicker
                            value={formData.paymentDate}
                            onChange={(val) => setFormData({ ...formData, paymentDate: val })}
                            placeholder="dd-mm-yyyy"
                            className="w-full"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Recipient</label>
                        {WORKFORCE_RECIPIENT_ROLES.includes(formData.category) && workforce.some(m => m.role === formData.category) ? (
                            <CustomSelect
                                value={formData.recipient}
                                onChange={(e) => setFormData({ ...formData, recipient: e.target.value })}
                                placeholder="Select recipient"
                                options={workforce.filter(m => m.role === formData.category).map(member => ({
                                    value: member.name,
                                    label: member.name
                                }))}
                            />
                        ) : (
                            <input
                                type="text"
                                value={formData.recipient}
                                onChange={(e) => setFormData({ ...formData, recipient: e.target.value })}
                                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg"
                                placeholder="Name of recipient"
                            />
                        )}
                    </div>
                </div>

                {/* Payment Information */}
                <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                    <h3 className="text-sm font-semibold text-gray-700 mb-4">Payment Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">Paid Amount</label>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={formData.paidAmount}
                                onChange={(e) => {
                                    const paid = e.target.value
                                    const paidNum = parseFloat(paid) || 0
                                    const amountNum = calculatedAmount
                                    const status = paidNum === 0 ? 'pending' : paidNum >= amountNum ? 'paid' : 'partial'
                                    setFormData({ ...formData, paidAmount: paid, paymentStatus: status })
                                }}
                                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg"
                            />
                            <p className="text-xs text-gray-500 mt-1">Total Amount: {formatCurrency(calculatedAmount)}</p>
                        </div>
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">Payment Status</label>
                            <CustomSelect
                                value={formData.paymentStatus}
                                onChange={(e) => setFormData({ ...formData, paymentStatus: e.target.value as 'pending' | 'partial' | 'paid' })}
                                options={[
                                    { value: 'pending', label: 'Pending' },
                                    { value: 'partial', label: 'Partial' },
                                    { value: 'paid', label: 'Paid' },
                                ]}
                            />
                        </div>
                    </div>
                </div>

                {/* Bulk Allocation */}
                {isBulkExpense && selectedOrderIds.length >= 2 && calculatedAmount > 0 && (
                    <div className="bg-slate-50 rounded-lg border border-slate-200 overflow-hidden">
                        <div className="bg-slate-100 px-4 py-3 cursor-pointer flex justify-between items-center" onClick={() => setShowAllocationDetails(!showAllocationDetails)}>
                            <div className="flex items-center gap-2">
                                <FaLayerGroup className="text-slate-600" />
                                <h3 className="font-semibold text-slate-900">Allocation Breakdown</h3>
                            </div>
                            {showAllocationDetails ? <FaChevronUp className="text-slate-600" /> : <FaChevronDown className="text-slate-600" />}
                        </div>
                        {showAllocationDetails && (
                            <div className="p-4 space-y-4">
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                    {ALLOCATION_METHODS.map(m => (
                                        <button key={m.value} type="button" onClick={() => handleAllocationMethodChange(m.value as any)} className={`px-3 py-2 rounded-lg text-xs font-medium ${allocationMethod === m.value ? 'bg-indigo-600 text-white' : 'bg-white text-gray-700 border border-gray-300'}`}>
                                            {m.label}
                                        </button>
                                    ))}
                                </div>
                                <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                                    <table className="w-full text-xs">
                                        <thead className="bg-gray-100">
                                            <tr>
                                                <th className="px-4 py-2 text-left font-semibold text-gray-700">Event</th>
                                                {allocationMethod === 'by-plates' && <th className="px-4 py-2 text-center font-semibold text-gray-700">Plates</th>}
                                                {allocationMethod === 'by-percentage' && <th className="px-4 py-2 text-center font-semibold text-gray-700">%</th>}
                                                <th className="px-4 py-2 text-right font-semibold text-gray-700">Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-200">
                                            {bulkAllocations.map(a => (
                                                <tr key={a.orderId}>
                                                    <td className="px-4 py-2 truncate text-gray-800">{a.orderName}</td>
                                                    {allocationMethod === 'by-plates' && <td className="px-4 py-2 text-center text-gray-800">{a.plates}</td>}
                                                    {allocationMethod === 'by-percentage' && (
                                                        <td className="px-4 py-2 text-gray-800">
                                                            <input type="number" step="0.1" value={a.percentage} onChange={(e) => handlePercentageChange(a.orderId, parseFloat(e.target.value) || 0)} className="w-16 px-1 py-0.5 border rounded text-center" />
                                                        </td>
                                                    )}
                                                    <td className="px-4 py-2 text-right text-gray-800">
                                                        {allocationMethod === 'manual' ? (
                                                            <input type="number" step="0.01" value={a.amount} onChange={(e) => handleAllocationAmountChange(a.orderId, parseFloat(e.target.value) || 0)} className="w-24 px-1 py-0.5 border rounded text-right" />
                                                        ) : formatCurrency(a.amount)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                
                    </>
                )}
                <div className="flex justify-end gap-3 pt-6 border-t border-slate-200 mt-6">
                    <button
                        type="button"
                        onClick={() => router.push('/expenses')}
                        className="px-6 py-2.5 border border-slate-300 text-slate-700 rounded-xl font-bold hover:bg-slate-100 active:scale-95 transition-all shadow-xs"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={saving}
                        className="px-8 py-2.5 bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white rounded-xl font-bold shadow-md shadow-orange-500/20 disabled:opacity-50 active:scale-95 transition-all flex items-center gap-2"
                    >
                        {saving ? 'Saving Expense...' : expenseId ? 'Update Expense' : entryMode === 'multiple' ? 'Create Expenses (Batch)' : 'Create Expense'}
                    </button>
                </div>
            </form>
        </div>
    )
}

