"use client";
import React, { useEffect, useState, useMemo, useRef, useCallback, memo } from 'react'
import { v4 as uuidv4 } from 'uuid'
import { formatCurrency, formatDate, formatTime, formatDateTime, sanitizeMealLabel } from '@/lib/utils'
import { Customer, MenuItem, Order, OrderItem, Supervisor, StallTemplate } from '@/types'
import {
    FaSearch, FaPlus, FaTimes, FaUser, FaCalculator, FaWallet, FaUtensils,
    FaChevronDown, FaChevronUp, FaCalendarAlt, FaClock, FaMapMarkerAlt,
    FaUsers, FaTag, FaStore, FaTrash, FaSortAmountDown, FaBirthdayCake,
    FaGlassMartiniAlt, FaConciergeBell, FaBreadSlice, FaPepperHot, FaCoffee
} from 'react-icons/fa'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import FormError from '@/components/FormError'
import { getRequest } from '@/lib/api/api'
import { apiUrl } from '@/lib/api/apiUrl'
import { Storage } from '@/lib/storage-api'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { useLayoutStore } from '@/lib/stores/useLayoutStore'

const STANDARD_STALL_CATEGORIES = [
    'Fruit Stall',
    'Ice Cream & Dessert Counter',
    'Mocktail & Juice Bar',
    'Pan / Beeda Stall',
    'Tea & Coffee Bar',
    'Chaat & Street Food Counter',
    'Panipuri Live Counter',
    'Live Dosa Counter',
    'North Indian Tandoor Counter',
    'Chinese & Starters Counter',
    'Popcorn & Candy Stall',
    'LED Counter Setup',
    'Other (Custom Category)',
];

const FOOD_CATEGORIES = [
    { id: 'all', label: 'All Items', icon: FaUtensils, color: 'text-slate-600' },
    { id: 'sweets', label: 'Sweets & Desserts', icon: FaBirthdayCake, color: 'text-pink-500' },
    { id: 'rice', label: 'Rices & Biryani', icon: FaUtensils, color: 'text-amber-600' },
    { id: 'curry', label: 'Curries & Gravies', icon: FaPepperHot, color: 'text-orange-500' },
    { id: 'dal', label: 'Dal & Liquids', icon: FaUtensils, color: 'text-yellow-600' },
    { id: 'roti', label: 'Rotis & Breads', icon: FaBreadSlice, color: 'text-amber-700' },
    { id: 'starter', label: 'Starters & Frys', icon: FaPepperHot, color: 'text-rose-500' },
    { id: 'chutney', label: 'Pickles & Chutneys', icon: FaPepperHot, color: 'text-emerald-600' },
    { id: 'drinks', label: 'Drinks & Soups', icon: FaGlassMartiniAlt, color: 'text-blue-500' },
    { id: 'breakfast', label: 'Breakfast / Tiffins', icon: FaCoffee, color: 'text-indigo-500' },
    { id: 'common', label: 'Common & Extras', icon: FaConciergeBell, color: 'text-purple-500' },
];

const getItemSubCategory = (item: MenuItem): string => {
    const types = Array.isArray(item.type) ? item.type.map(t => String(t || '').toLowerCase()) : [String(item.type || '').toLowerCase()];
    const category = String((item as any).category || '').toLowerCase();
    const desc = String(item.description || '').toLowerCase();
    const name = String(item.name || '').toLowerCase();

    if (
        types.includes('sweets') || types.includes('saree') || types.includes('saare') ||
        category.includes('sweet') || category.includes('saare') || desc.includes('sweet') ||
        name.includes('laddu') || name.includes('jamoon') || name.includes('jamun') || name.includes('payasam') ||
        name.includes('paayasam') || name.includes('halwa') || name.includes('kheer') || name.includes('burfi') ||
        name.includes('burfee') || name.includes('khaja') || name.includes('badusha') || name.includes('peda') ||
        name.includes('mysorepak') || name.includes('ras malai') || name.includes('jilebi') || name.includes('jangir') ||
        name.includes('jhangir') || name.includes('kalakand') || name.includes('kathli') || name.includes('meetha') ||
        name.includes('pongali') || name.includes('prasadam') || name.includes('burelu') || name.includes('bobbatlu') ||
        name.includes('ice cream') || name.includes('basundi') || name.includes('cham cham') || name.includes('kesari')
    ) {
        return 'sweets';
    }

    if (
        types.includes('rice') || category.includes('rice') || desc.includes('rice') ||
        name.includes('rice') || name.includes('biryani') || name.includes('pulihora') || name.includes('pulao') ||
        name.includes('bath') || name.includes('baath') || name.includes('fried rice') || name.includes('jeera rice') ||
        name.includes('zeera rice')
    ) {
        return 'rice';
    }

    if (
        types.includes('dal') || types.includes('liquid') || category.includes('dal') || category.includes('liquid') ||
        desc.includes('dal') || desc.includes('liquid') || name.includes('pappu') || name.includes('dal ') || name === 'dal' ||
        name.includes('sambar') || name.includes('rasam') || name.includes('pulusu') || name.includes('chaaru') ||
        name.includes('aviyal') || name.includes('majjiga') || name.includes('makhani')
    ) {
        return 'dal';
    }

    if (
        types.includes('roti') || category.includes('roti') || desc.includes('roti') ||
        name.includes('roti') || name.includes('naan') || name.includes('pulka') || name.includes('paratha') ||
        (name.includes('puri') && !name.includes('kova') && !types.includes('breakfast'))
    ) {
        return 'roti';
    }

    if (
        types.includes('pickle') || types.includes('chutney') || types.includes('powder') ||
        category.includes('pickle') || category.includes('chutney') || category.includes('powder') ||
        desc.includes('pickle') || desc.includes('chutney') || desc.includes('powder') ||
        name.includes('aavakaaya') || name.includes('pickle') || name.includes('chutney') ||
        name.includes('pachadi') || name.includes('podi') || name.includes('thokku')
    ) {
        return 'chutney';
    }

    if (
        types.includes('starter') || types.includes('fry') || types.includes('hot') || types.includes('snacks') ||
        category.includes('starter') || category.includes('fry') || category.includes('hot') || category.includes('snack') ||
        desc.includes('starter') || desc.includes('fry') || desc.includes('hot') ||
        name.includes('fry') || name.includes('pakoda') || name.includes('bajji') || name.includes('wada') ||
        name.includes('vada') || name.includes('65') || name.includes('manchuria') || name.includes('spring roll') ||
        name.includes('cut mirchi') || name.includes('kebab') || name.includes('tikka')
    ) {
        return 'starter';
    }

    if (
        types.includes('welcome_drink') || types.includes('soup') || types.includes('water_bottles') ||
        category.includes('drink') || category.includes('soup') || category.includes('water') ||
        desc.includes('drink') || desc.includes('soup') || desc.includes('water') ||
        name.includes('juice') || name.includes('soup') || name.includes('badam milk') ||
        name.includes('water') || name.includes('bottle') || name.includes('coffee') || name.includes('tea') || name.includes('milk')
    ) {
        return 'drinks';
    }

    if (
        types.includes('north_indian') || types.includes('south_indian_curry') ||
        category.includes('curry') || category.includes('dishes') || desc.includes('curry') ||
        name.includes('curry') || name.includes('masala') || name.includes('kurma') || name.includes('paneer') ||
        name.includes('kofta') || name.includes('aalu ') || name.includes('vankaaya') || name.includes('dondakaaya') ||
        name.includes('donda ') || name.includes('capsicum') || name.includes('gobi') || name.includes('chole') ||
        name.includes('salan') || name.includes('baigan') || name.includes('rajma') || name.includes('makhni')
    ) {
        return 'curry';
    }

    if (
        types.includes('breakfast') || types.includes('tiffins') || category.includes('breakfast') ||
        desc.includes('breakfast') || name.includes('idli') || name.includes('dosa') || name.includes('upma') ||
        name.includes('pesarattu') || name.includes('uthappa') || name.includes('pongal') || name.includes('poori')
    ) {
        return 'breakfast';
    }

    if (
        types.includes('common') || item.isCommon || category.includes('common') || desc.includes('common') ||
        name.includes('ghee') || name.includes('papad') || name.includes('chips') || name.includes('curd') ||
        name.includes('raitha') || name.includes('salad') || name.includes('pan ') || name === 'pan' || name.includes('oori mirchi')
    ) {
        return 'common';
    }

    return 'common';
};

interface MenuItemButtonProps {
    item: MenuItem;
    isSelected: boolean;
    onToggle: (itemId: string) => void;
    showUtensilsIcon?: boolean;
}

const MenuItemButton = memo(function MenuItemButton({
    item,
    isSelected,
    onToggle,
    showUtensilsIcon = false
}: MenuItemButtonProps) {
    return (
        <button
            type="button"
            onClick={() => onToggle(item.id)}
            className={`p-2.5 text-left rounded-xl border transition-all relative overflow-hidden ${isSelected
                    ? 'bg-primary-600 border-primary-600 text-white font-black shadow-md shadow-primary-200 scale-[1.02]'
                    : 'bg-white border-gray-100 text-gray-700 hover:border-primary-300 hover:bg-primary-50/50 font-bold'
                }`}
        >
            <div className="text-[11px] font-black leading-tight mb-0.5 line-clamp-2">{item.name}</div>
            {item.nameTelugu && (
                <div className={`text-[10px] line-clamp-1 ${isSelected ? 'text-primary-100 font-semibold' : 'text-gray-500 font-normal'}`}>
                    {item.nameTelugu}
                </div>
            )}
            {item.description && !item.nameTelugu && (
                <div className={`text-[9px] line-clamp-1 italic ${isSelected ? 'text-primary-100' : 'text-gray-400 font-normal'}`}>
                    {item.description}
                </div>
            )}
            {showUtensilsIcon && isSelected && (
                <div className="absolute -top-1 -right-1 opacity-20">
                    <FaUtensils size={30} />
                </div>
            )}
        </button>
    );
});
interface PositionInputProps {
    value: number;
    min: number;
    max: number;
    onChange: (newVal: string) => void;
}

function PositionInput({ value, min, max, onChange }: PositionInputProps) {
    const [localValue, setLocalValue] = useState(value.toString())

    useEffect(() => {
        setLocalValue(value.toString())
    }, [value])

    const handleBlurOrEnter = () => {
        if (localValue && localValue !== value.toString()) {
            onChange(localValue)
        }
    }

    return (
        <input
            type="number"
            value={localValue}
            min={min}
            max={max}
            onChange={(e) => {
                const val = e.target.value;
                setLocalValue(val);
                if (val && parseInt(val) >= min && parseInt(val) <= max) {
                    onChange(val);
                }
            }}
            onBlur={handleBlurOrEnter}
            onKeyDown={(e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    handleBlurOrEnter();
                }
            }}
            className="position-input !w-7 !h-7 !min-h-0 !max-h-none !py-0 !px-0 text-center text-xs font-black bg-orange-50/80 border border-primary-300 text-primary-700 rounded-md focus:ring-2 focus:ring-primary-500 outline-none shrink-0"
            title="Item position number — change to reorder"
        />
    )
}

interface OrderFormProps {
    orderId?: string | null;
    isEditMode?: boolean;
    initialOrderType?: 'EVENT' | 'LUNCH_PACK';
}

export default function OrderForm({ orderId, isEditMode = false, initialOrderType = 'EVENT' }: OrderFormProps) {
    const router = useRouter()
    const sidebarCollapsed = useLayoutStore((s) => s.collapsed)
    const searchParams = useSearchParams()
    const initialStatus = searchParams.get('status') || 'pending'
    const [customers, setCustomers] = useState<Customer[]>([])
    const [menuItems, setMenuItems] = useState<MenuItem[]>([])
    const [supervisors, setSupervisors] = useState<Supervisor[]>([])
    const [stallTemplates, setStallTemplates] = useState<StallTemplate[]>([])
    const [selectedSubFilter, setSelectedSubFilter] = useState<Record<string, string>>({})
    const [menuItemSearch, setMenuItemSearch] = useState<Record<string, string>>({})
    const [showPasteArea, setShowPasteArea] = useState<Record<string, boolean>>({})
    const [pastedText, setPastedText] = useState<Record<string, string>>({})
    const [isParsing, setIsParsing] = useState<Record<string, boolean>>({})
    const [showStalls, setShowStalls] = useState<boolean>(false)
    const [loading, setLoading] = useState(!!orderId)
    const [currentOrderStatus, setCurrentOrderStatus] = useState<string>(initialStatus)
    const [customerSearchTerm, setCustomerSearchTerm] = useState<string>('')
    const [showCustomerDropdown, setShowCustomerDropdown] = useState<boolean>(false)
    const customerSearchRef = useRef<HTMLDivElement>(null)
    const [showAddCustomerForm, setShowAddCustomerForm] = useState<boolean>(false)
    const [isSavingCustomer, setIsSavingCustomer] = useState<boolean>(false)
    const hasLoadedRef = useRef(false)
    const [newCustomerForm, setNewCustomerForm] = useState({
        name: '',
        phone: '',
        email: '',
        address: '',
    })
    const [collapsedMealTypes, setCollapsedMealTypes] = useState<Record<string, boolean>>({})
    const [collapsedSelectedItems, setCollapsedSelectedItems] = useState<Record<string, boolean>>({})
    const [collapsedMenuPicker, setCollapsedMenuPicker] = useState<Record<string, boolean>>({})
    const [originalAdvancePaid, setOriginalAdvancePaid] = useState<number>(0)
    const [originalMealTypeAmounts, setOriginalMealTypeAmounts] = useState<Record<string, any>>({})
    const [formError, setFormError] = useState<string>('')
    const [showQuickAddModal, setShowQuickAddModal] = useState(false)
    const [quickAddMealTypeId, setQuickAddMealTypeId] = useState<string | null>(null)
    const [quickAddFormData, setQuickAddFormData] = useState({ name: '', description: '' })
    const [confirmModal, setConfirmModal] = useState<{
        isOpen: boolean;
        title: string;
        message: string;
        onConfirm: () => void;
    }>({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: () => { },
    })

    const [formData, setFormData] = useState({
        customerId: '',
        eventName: '',
        orderType: initialOrderType as 'EVENT' | 'LUNCH_PACK',
        mealTypes: [] as Array<{
            id: string
            eventName: string
            venue: string
            menuType: string
            selectedMenuItems: string[]
            pricingMethod: 'manual' | 'plate-based'
            numberOfPlates: string
            platePrice: string
            manualAmount: string
            date: string
            time: string
            services: string[]
            numberOfMembers: string
            itemCustomizations: Record<string, string>
            itemQuantities: Record<string, string>
            itemPrices: Record<string, string>
            description: string
        }>,
        stalls: [] as Array<{
            id: string
            category: string
            description: string
            selectedMenuItems: string[]
            itemCustomizations: Record<string, string>
            itemQuantities: Record<string, string>
            pricingMethod: 'manual' | 'plate-based'
            numberOfPlates: string
            platePrice: string
            manualAmount: string
            cost: string
            numberOfMembers: string
            eventName: string
            venue: string
            date: string
            time: string
            services: string[]
        }>,
        discount: '',
        transportCost: '',
        serviceCost: '',
        waterBottlesCost: '',
        totalAmount: '',
        advancePaid: '',
        paymentMethod: 'cash' as 'cash' | 'upi' | 'card' | 'bank_transfer' | 'other',
        paymentNotes: '',
    })

    useEffect(() => {
        loadData()
    }, [])

    useEffect(() => {
        if (isEditMode && orderId && customers.length > 0 && menuItems.length > 0 && !hasLoadedRef.current) {
            loadOrderData(orderId)
            hasLoadedRef.current = true
        }
    }, [isEditMode, orderId, customers.length, menuItems.length])

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (customerSearchRef.current && !customerSearchRef.current.contains(event.target as Node)) {
                setShowCustomerDropdown(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    useEffect(() => {
        const status = searchParams.get('status')
        if (status && !isEditMode) {
            setCurrentOrderStatus(status)
        }
    }, [searchParams, isEditMode])

    const loadData = async () => {
        try {
            const [custData, menuData, supData, stallData] = await Promise.all([
                Storage.getCustomers(),
                Storage.getMenuItems(),
                Storage.getSupervisors(),
                Storage.getStallTemplates()
            ])
            setCustomers(custData)
            setMenuItems(menuData.filter((item: any) => item.isActive))
            setSupervisors(supData)
            setStallTemplates(stallData || [])
        } catch (error) {
            console.error('Failed to load data:', error)
            toast.error('Failed to load initial data')
        }
    }

    const loadOrderData = async (id: string) => {
        setLoading(true)
        try {
            const order = await Storage.getOrder(id)
            if (!order) {
                toast.error('Order not found')
                router.push('/orders')
                return
            }

            const mealTypeAmounts = order.mealTypeAmounts as Record<string, any> | null
            const orderItems = Array.isArray(order.items) ? order.items : []

            const itemsByType: Record<string, string[]> = {}
            const customizations: Record<string, Record<string, string>> = {}
            const quantities: Record<string, Record<string, string>> = {}

            const itemPricesByMt: Record<string, Record<string, string>> = {}
            orderItems.forEach((item: any) => {
                const mealType = item.mealType || 'other'
                if (!itemsByType[mealType]) itemsByType[mealType] = []
                itemsByType[mealType].push(item.menuItemId)

                if (!customizations[mealType]) customizations[mealType] = {}
                if (!quantities[mealType]) quantities[mealType] = {}

                if (item.customization) customizations[mealType][item.menuItemId] = item.customization
                if (item.quantity) quantities[mealType][item.menuItemId] = item.quantity.toString()

                if (item.price) {
                    if (!itemPricesByMt[mealType]) itemPricesByMt[mealType] = {}
                    itemPricesByMt[mealType][item.menuItemId] = item.price.toString()
                }
            })

            const mealTypesArray = mealTypeAmounts
                ? Object.entries(mealTypeAmounts).map(([key, data]) => {
                    const menuType = data.menuType || key
                    return {
                        id: key,
                        eventName: data.eventName || '',
                        venue: data.venue || '',
                        menuType: menuType.toLowerCase(),
                        selectedMenuItems: itemsByType[key] || [],
                        itemCustomizations: customizations[key] || {},
                        itemQuantities: quantities[key] || {},
                        pricingMethod: data.pricingMethod || 'manual',
                        numberOfPlates: (data.numberOfPlates || '').toString(),
                        platePrice: (data.platePrice || '').toString(),
                        manualAmount: (data.manualAmount || data.amount || '').toString(),
                        date: data.date || '',
                        time: data.time || '',
                        services: data.services || [],
                        numberOfMembers: (data.numberOfMembers || '').toString(),
                        itemPrices: data.itemPrices || itemPricesByMt[key] || {},
                        description: data.description || ''
                    }
                }).sort((a, b) => {
                    // Primary: sort by full date ascending (YYYY-MM-DD)
                    const dateA = a.date || ''
                    const dateB = b.date || ''
                    if (dateA !== dateB) return dateA.localeCompare(dateB)

                    // Secondary: sort by time ascending (HH:MM)
                    const timeA = a.time || ''
                    const timeB = b.time || ''
                    if (timeA !== timeB) return timeA.localeCompare(timeB)

                    // Tertiary: sort by natural meal-time order
                    const mealOrder: Record<string, number> = {
                        breakfast: 1,
                        lunch: 2,
                        snacks: 3,
                        dinner: 4,
                        sweets: 5,
                        saree: 6,
                        special_order: 7,
                    }
                    const orderA = mealOrder[a.menuType] ?? 99
                    const orderB = mealOrder[b.menuType] ?? 99
                    return orderA - orderB
                })
                : []

            const stallsArray = (order.stalls || []).map((s: any) => ({
                id: s.id || uuidv4(),
                category: s.category || '',
                description: s.description || '',
                selectedMenuItems: s.selectedMenuItems || [],
                itemCustomizations: s.itemCustomizations || {},
                itemQuantities: s.itemQuantities || {},
                pricingMethod: s.pricingMethod || 'manual',
                numberOfPlates: (s.numberOfPlates || '').toString(),
                platePrice: (s.platePrice || '').toString(),
                manualAmount: (s.manualAmount || s.cost || '').toString(),
                cost: (s.cost || '').toString(),
                numberOfMembers: (s.numberOfMembers || '').toString(),
                eventName: s.eventName || '',
                venue: s.venue || '',
                date: s.date || '',
                time: s.time || '',
                services: s.services || []
            }))

            const createdAtDate = order.createdAt ? new Date(order.createdAt) : new Date()

            setFormData({
                customerId: order.customerId,
                eventName: order.eventName || '',
                orderType: order.orderType || 'EVENT',
                mealTypes: mealTypesArray,
                stalls: stallsArray,
                discount: (order.discount || 0).toString(),
                transportCost: (order.transportCost || 0).toString(),
                serviceCost: (order.serviceCost || 0).toString(),
                waterBottlesCost: (order.waterBottlesCost || 0).toString(),
                totalAmount: (order.totalAmount || 0).toString(),
                advancePaid: '',
                paymentMethod: 'cash',
                paymentNotes: order.internalNote || '',
            })

            setCurrentOrderStatus(order.status || 'pending')
            setShowStalls(stallsArray.length > 0)
            setOriginalAdvancePaid(order.advancePaid || 0)
            setOriginalMealTypeAmounts(mealTypeAmounts || {})

            const initialCollapsed: Record<string, boolean> = {}
            const initialCollapsedSelected: Record<string, boolean> = {}
            const initialCollapsedMenuPicker: Record<string, boolean> = {}
            mealTypesArray.forEach(mt => {
                initialCollapsed[mt.id] = true
                initialCollapsedSelected[mt.id] = true
                initialCollapsedMenuPicker[mt.id] = true
            })
            setCollapsedMealTypes(initialCollapsed)
            setCollapsedSelectedItems(initialCollapsedSelected)
            setCollapsedMenuPicker(initialCollapsedMenuPicker)
        } catch (error) {
            console.error('Failed to load order:', error)
            toast.error('Failed to load order data')
        } finally {
            setLoading(false)
        }
    }

    const handleQuickAddSubmit = async () => {
        if (!quickAddFormData.name) {
            toast.error('Item name is required')
            return
        }

        try {
            const newItem = await Storage.saveMenuItem({
                name: quickAddFormData.name,
                description: quickAddFormData.description,
                type: quickAddMealTypeId ? [formData.mealTypes.find(mt => mt.id === quickAddMealTypeId)?.menuType || 'other'] : ['other'],
                price: 0,
                unit: 'plate',
                isActive: true
            })

            setMenuItems(prev => [...prev, newItem])

            if (quickAddMealTypeId) {
                handleMenuItemToggle(quickAddMealTypeId, newItem.id)
            }

            setShowQuickAddModal(false)
            setQuickAddFormData({ name: '', description: '' })
            toast.success('Item added to menu and session')
        } catch (error) {
            console.error('Failed to quick add item:', error)
            toast.error('Failed to add item')
        }
    }

    const totals = useMemo(() => {
        let mealTypesTotal = 0
        let waterTotal = 0

        // Per-session breakdown
        const sessionBreakdown: Array<{ id: string; label: string; date: string; amount: number }> = []

        formData.mealTypes.forEach(mt => {
            let mtTotal = 0

            // Check water bottles from selected items
            mt.selectedMenuItems.forEach(itemId => {
                const item = menuItems.find(m => m.id === itemId)
                if (item && item.price) {
                    const qty = parseFloat(mt.itemQuantities[itemId] || '1')
                    if (item.name.toLowerCase().includes('water') && item.name.toLowerCase().includes('bottle')) {
                        waterTotal += item.price * qty
                    }
                }
            })

            if (mt.pricingMethod === 'plate-based') {
                const plates = parseFloat(mt.numberOfPlates) || parseFloat(mt.numberOfMembers) || 0
                mtTotal = plates * (parseFloat(mt.platePrice) || 0)
            } else if (mt.menuType === 'saree') {
                // Sum individual item prices for Saree sessions (multiplied by quantity)
                mtTotal = mt.selectedMenuItems.reduce((sum, itemId) => {
                    const price = parseFloat(mt.itemPrices?.[itemId] || '0') || 0
                    const qty = parseFloat(mt.itemQuantities[itemId] || '1') || 0
                    return sum + (price * qty)
                }, 0)
            } else {
                // Manual pricing: exact manual amount entered by user
                mtTotal = parseFloat(mt.manualAmount) || 0
            }
            mealTypesTotal += mtTotal

            sessionBreakdown.push({
                id: mt.id,
                label: mt.menuType ? sanitizeMealLabel(mt.menuType) : 'Session',
                date: mt.date || '',
                amount: mtTotal,
            })
        })

        const stallsTotal = showStalls ? formData.stalls.reduce((sum, s) => {
            let sTotal = 0
            if (s.pricingMethod === 'plate-based') {
                const plates = parseFloat(s.numberOfPlates) || parseFloat(s.numberOfMembers) || 0
                sTotal = plates * (parseFloat(s.platePrice) || 0)
            } else {
                sTotal = parseFloat(s.manualAmount) || parseFloat(s.cost as string) || 0
            }
            return sum + sTotal
        }, 0) : 0
        const transport = parseFloat(formData.transportCost) || 0
        const service = parseFloat(formData.serviceCost) || 0
        const discount = parseFloat(formData.discount) || 0
        const waterBottles = waterTotal > 0 ? waterTotal : (parseFloat(formData.waterBottlesCost) || 0)

        const total = Math.max(0, mealTypesTotal + transport + service + waterBottles + stallsTotal - discount)
        const currentAdvance = parseFloat(formData.advancePaid) || 0
        const totalAdvance = isEditMode ? originalAdvancePaid + currentAdvance : currentAdvance
        const balance = Math.max(0, total - totalAdvance)

        return { total, balance, waterTotal, stallsTotal, mealTypesTotal, sessionBreakdown }
    }, [formData, menuItems, showStalls, isEditMode, originalAdvancePaid])

    const handleUpdateMealType = (id: string, field: string, value: any) => {
        setFormData(prev => ({
            ...prev,
            mealTypes: prev.mealTypes.map(mt => {
                if (mt.id === id) {
                    const updated = { ...mt, [field]: value }
                    if (field === 'numberOfMembers' && mt.pricingMethod === 'plate-based') updated.numberOfPlates = value
                    if (field === 'pricingMethod' && value === 'plate-based') updated.numberOfPlates = mt.numberOfMembers

                    // Initialize itemPrices if changing category to saree
                    if (field === 'menuType' && value === 'saree') {
                        const newPrices: Record<string, string> = { ...mt.itemPrices }
                        mt.selectedMenuItems.forEach(itemId => {
                            if (!newPrices[itemId]) newPrices[itemId] = ''
                        })
                        updated.itemPrices = newPrices
                    }
                    return updated
                }
                return mt
            })
        }))
    }

    const handleAddMealType = () => {
        const id = uuidv4()
        setFormData(prev => ({
            ...prev,
            mealTypes: [...prev.mealTypes, {
                id,
                eventName: '',
                venue: '',
                menuType: '',
                selectedMenuItems: [],
                pricingMethod: 'manual',
                numberOfPlates: '',
                platePrice: '',
                manualAmount: '',
                date: '',
                time: '',
                services: [],
                numberOfMembers: '',
                itemCustomizations: {},
                itemQuantities: {},
                itemPrices: {},
                description: '',
            }]
        }))
        setCollapsedMealTypes(prev => ({ ...prev, [id]: false }))
        setCollapsedSelectedItems(prev => ({ ...prev, [id]: true }))
        setCollapsedMenuPicker(prev => ({ ...prev, [id]: true }))
    }

    const handleSortMealTypes = () => {
        setFormData(prev => ({
            ...prev,
            mealTypes: [...prev.mealTypes].sort((a, b) => {
                // Primary: sort by date ascending (blank dates go to end)
                const dateA = a.date || '9999-99-99'
                const dateB = b.date || '9999-99-99'
                if (dateA !== dateB) return dateA.localeCompare(dateB)

                // Secondary: sort by time ascending (blank times go to end)
                const timeA = a.time || '99:99'
                const timeB = b.time || '99:99'
                if (timeA !== timeB) return timeA.localeCompare(timeB)

                // Tertiary: natural meal-time order
                const mealOrder: Record<string, number> = {
                    breakfast: 1, lunch: 2, snacks: 3, dinner: 4,
                    tiffins: 5, sweets: 6, saree: 7, special_order: 8,
                }
                return (mealOrder[a.menuType] ?? 99) - (mealOrder[b.menuType] ?? 99)
            })
        }))
    }

    const handleSelectCommonItems = (mealTypeId: string) => {
        // Find common items by searching EVERY possible field for the word "common"
        const commonItems = menuItems.filter(item => {
            const isCommonFlag = (item as any).isCommon === true;
            const nameMatch = item.name.toLowerCase().includes('common');
            const typeMatch = Array.isArray(item.type)
                ? item.type.some(t => t?.toLowerCase()?.includes('common'))
                : String(item.type || '').toLowerCase().includes('common');

            return isCommonFlag || nameMatch || typeMatch;
        });

        console.log(`Common Items Search: Found ${commonItems.length} items from ${menuItems.length} total.`, commonItems.map(i => i.name));

        const commonItemIds = commonItems.map(item => item.id)

        if (commonItemIds.length === 0) {
            toast.error(`No common items found. (Searched ${menuItems.length} menu items)`)
            return
        }

        setFormData(prev => ({
            ...prev,
            mealTypes: prev.mealTypes.map(mt => {
                if (mt.id === mealTypeId) {
                    const uniqueIds = Array.from(new Set([...mt.selectedMenuItems, ...commonItemIds]))

                    const newQuantities = { ...mt.itemQuantities }
                    const newCustomizations = { ...mt.itemCustomizations }

                    commonItems.forEach(item => {
                        // Pre-fill quantity
                        if (!newQuantities[item.id]) newQuantities[item.id] = '1'
                        // PRE-FILL DESCRIPTION AS CUSTOMIZATION
                        if (!newCustomizations[item.id] && item.description) {
                            newCustomizations[item.id] = item.description
                        }
                    })

                    return {
                        ...mt,
                        selectedMenuItems: uniqueIds,
                        itemQuantities: newQuantities,
                        itemCustomizations: newCustomizations
                    }
                }
                return mt
            })
        }))
        toast.success(`Common items added with descriptions`)
    }

    const handleRemoveMealType = (id: string) => {
        setConfirmModal({
            isOpen: true,
            title: 'Remove Session',
            message: 'Are you sure you want to remove this meal session?',
            onConfirm: () => {
                setFormData(prev => ({
                    ...prev,
                    mealTypes: prev.mealTypes.filter(mt => mt.id !== id)
                }))
                setConfirmModal(p => ({ ...p, isOpen: false }))
            }
        })
    }

    const handleMenuItemToggle = (mealTypeId: string, itemId: string) => {
        const item = menuItems.find(m => m.id === itemId)
        setFormData(prev => ({
            ...prev,
            mealTypes: prev.mealTypes.map(mt => {
                if (mt.id === mealTypeId) {
                    const isSelecting = !mt.selectedMenuItems.includes(itemId)
                    const updatedMt = {
                        ...mt,
                        selectedMenuItems: isSelecting
                            ? [...mt.selectedMenuItems, itemId]
                            : mt.selectedMenuItems.filter(i => i !== itemId),
                        itemPrices: mt.id === mealTypeId && !mt.selectedMenuItems.includes(itemId) && mt.menuType === 'saree'
                            ? { ...mt.itemPrices, [itemId]: '' }
                            : mt.itemPrices,
                    }

                    // Pre-fill customization with description IF selecting and it exists
                    if (isSelecting && item?.description) {
                        const currentCustomization = mt.itemCustomizations[itemId] || ''
                        // Only set it if it's empty or doesn't already have the description
                        if (!currentCustomization || currentCustomization === '') {
                            updatedMt.itemCustomizations = {
                                ...mt.itemCustomizations,
                                [itemId]: item.description
                            }
                        }
                    }

                    return updatedMt
                }
                return mt
            })
        }))
    }

    const handleItemOrderChange = (mealTypeId: string, itemId: string, newIndexStr: string) => {
        let newIndex = parseInt(newIndexStr) - 1
        if (isNaN(newIndex)) return

        setFormData(prev => ({
            ...prev,
            mealTypes: prev.mealTypes.map(mt => {
                if (mt.id === mealTypeId) {
                    const items = [...mt.selectedMenuItems]
                    const currentIndex = items.indexOf(itemId)
                    if (currentIndex === -1) return mt

                    // Constrain newIndex within valid bounds
                    newIndex = Math.max(0, Math.min(newIndex, items.length - 1))

                    // Move item from currentIndex to newIndex
                    items.splice(currentIndex, 1)
                    items.splice(newIndex, 0, itemId)

                    return { ...mt, selectedMenuItems: items }
                }
                return mt
            })
        }))
    }

    const handlePasteImport = async (mealTypeId: string, menuType: string) => {
        const text = pastedText[mealTypeId] || ''
        if (!text.trim()) {
            toast.error('Please paste some items first')
            return
        }

        const normalizeForMatching = (str: string): string => {
            return str
                .toLowerCase()
                .replace(/[^a-z0-9]/g, '')
                .replace(/ee/g, 'i')
                .replace(/oo/g, 'u')
                .replace(/bh/g, 'b')
                .replace(/dh/g, 'd')
                .replace(/th/g, 't')
                .replace(/gh/g, 'g')
                .replace(/kh/g, 'k')
                .replace(/ph/g, 'p')
                .replace(/sh/g, 's')
                .replace(/ch/g, 'c')
                .replace(/y/g, 'i')
                .replace(/([a-z])\1/g, '$1');
        }

        setIsParsing(p => ({ ...p, [mealTypeId]: true }))
        try {
            // Split by lines, filter out empty ones
            const lines = text.split('\n')
                .map(line => line.replace(/^[-\*\+•\d+\.\)\s]+/g, '').trim())
                .filter(Boolean)

            if (lines.length === 0) {
                toast.error('No valid menu items found in the pasted text')
                setIsParsing(p => ({ ...p, [mealTypeId]: false }))
                return
            }

            const newlyCreatedItems: MenuItem[] = []
            const itemIdsToAdd: string[] = []
            const newQuantities: Record<string, string> = {}
            const newCustomizations: Record<string, string> = {}

            // Keep track of all loaded items dynamically so we don't save the same unmatched item twice
            let currentMenuItems = [...menuItems]

            for (const line of lines) {
                let baseName = line;
                let customization = '';

                // Extract customization if it's in parentheses
                const parenMatch = line.match(/^(.*?)\((.*?)\)(.*)$/);
                if (parenMatch) {
                    baseName = (parenMatch[1] + parenMatch[3]).trim();
                    customization = parenMatch[2].trim();
                }

                const normLine = normalizeForMatching(baseName)

                // 1. Exact case-insensitive match on name or Telugu name
                let matchedItem = currentMenuItems.find(item =>
                    item.name.toLowerCase() === baseName.toLowerCase() ||
                    (item.nameTelugu && item.nameTelugu.toLowerCase() === baseName.toLowerCase())
                )

                // 2. Normalized exact match
                if (!matchedItem) {
                    matchedItem = currentMenuItems.find(item =>
                        normalizeForMatching(item.name) === normLine ||
                        (item.nameTelugu && normalizeForMatching(item.nameTelugu) === normLine)
                    )
                }

                if (matchedItem) {
                    itemIdsToAdd.push(matchedItem.id)
                    newQuantities[matchedItem.id] = '1'
                    if (customization) {
                        newCustomizations[matchedItem.id] = customization
                    } else if (matchedItem.description) {
                        newCustomizations[matchedItem.id] = matchedItem.description
                    }
                } else {
                    // Create new menu item
                    try {
                        const savedItem = await Storage.saveMenuItem({
                            name: baseName,
                            description: customization || 'Quick added via paste',
                            type: [menuType || 'other'],
                            price: null,
                            unit: 'plate',
                            isActive: true
                        })
                        newlyCreatedItems.push(savedItem)
                        currentMenuItems.push(savedItem)
                        itemIdsToAdd.push(savedItem.id)
                        newQuantities[savedItem.id] = '1'
                        if (customization) {
                            newCustomizations[savedItem.id] = customization
                        }
                    } catch (err) {
                        console.error(`Failed to quick-add pasted item "${baseName}":`, err)
                    }
                }
            }

            // Update local menuItems list with any newly created items
            if (newlyCreatedItems.length > 0) {
                setMenuItems(prev => [...prev, ...newlyCreatedItems])
            }

            // Merge previously selected items with the newly imported items
            setFormData(prev => ({
                ...prev,
                mealTypes: prev.mealTypes.map(mt => {
                    if (mt.id === mealTypeId) {
                        const existingItems = mt.selectedMenuItems || []
                        const existingQuantities = mt.itemQuantities || {}
                        const existingCustomizations = mt.itemCustomizations || {}

                        // Merge arrays, preserving order and preventing duplicate items
                        const mergedItems = [...existingItems]
                        itemIdsToAdd.forEach(id => {
                            if (!mergedItems.includes(id)) {
                                mergedItems.push(id)
                            }
                        })

                        // Merge quantities and customizations
                        const mergedQuantities = { ...existingQuantities }
                        const mergedCustomizations = { ...existingCustomizations }

                        itemIdsToAdd.forEach(id => {
                            if (!mergedQuantities[id]) {
                                mergedQuantities[id] = newQuantities[id] || '1'
                            }
                            if (newCustomizations[id]) {
                                mergedCustomizations[id] = newCustomizations[id]
                            }
                        })

                        return {
                            ...mt,
                            selectedMenuItems: mergedItems,
                            itemQuantities: mergedQuantities,
                            itemCustomizations: mergedCustomizations
                        }
                    }
                    return mt
                })
            }))

            // Clear pasted text and close paste area
            setPastedText(p => ({ ...p, [mealTypeId]: '' }))
            setShowPasteArea(p => ({ ...p, [mealTypeId]: false }))
            toast.success(`Successfully imported ${itemIdsToAdd.length} items to this session!`)
        } catch (error) {
            console.error('Failed to import pasted items:', error)
            toast.error('Failed to import items. Please try again.')
        } finally {
            setIsParsing(p => ({ ...p, [mealTypeId]: false }))
        }
    }


    const handleAddStall = (templateId?: string) => {
        const id = uuidv4()
        const template = typeof templateId === 'string' ? stallTemplates.find(t => t.id === templateId) : null
        setShowStalls(true)
        setFormData(prev => ({
            ...prev,
            stalls: [{
                id,
                category: template?.name || '',
                description: template?.description || '',
                selectedMenuItems: template && Array.isArray(template.menuItemIds) ? [...template.menuItemIds] : [],
                itemCustomizations: {},
                itemQuantities: {},
                pricingMethod: 'manual',
                numberOfPlates: '',
                platePrice: '',
                manualAmount: '',
                cost: '',
                numberOfMembers: '',
                eventName: '',
                venue: '',
                date: '',
                time: '',
                services: [],
            }, ...prev.stalls]
        }))
        if (template) {
            toast.success(`Added ${template.name} stall`)
        }
    }

    const handleRemoveStall = (index: number) => {
        setFormData(prev => ({
            ...prev,
            stalls: prev.stalls.filter((_, i) => i !== index)
        }))
        if (formData.stalls.length <= 1) setShowStalls(false)
    }

    const handleUpdateStall = (id: string, field: string, value: any) => {
        setFormData(prev => ({
            ...prev,
            stalls: prev.stalls.map(s => {
                if (s.id === id) {
                    const updated = { ...s, [field]: value }
                    if (field === 'numberOfMembers' && s.pricingMethod === 'plate-based') updated.numberOfPlates = value
                    if (field === 'pricingMethod' && value === 'plate-based') updated.numberOfPlates = s.numberOfMembers
                    return updated
                }
                return s
            })
        }))
    }

    const handleLoadStallTemplate = (stallId: string, templateId: string) => {
        const template = stallTemplates.find(t => t.id === templateId)
        if (!template) return

        setFormData(prev => ({
            ...prev,
            stalls: (prev.stalls || []).map(s => {
                if (s.id === stallId) {
                    return {
                        ...s,
                        category: template.name,
                        description: template.description || '',
                        selectedMenuItems: Array.isArray(template.menuItemIds) ? [...template.menuItemIds] : []
                    }
                }
                return s
            })
        }))
        toast.success(`Loaded ${template.name} template`)
    }


    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setFormError('')

        if (!formData.customerId) {
            toast.error('Please select a customer')
            return
        }

        if (formData.mealTypes.length === 0) {
            toast.error('Please add at least one meal type')
            return
        }

        for (const mt of formData.mealTypes) {
            if (!mt.menuType) { toast.error('Select menu type for all sessions'); return }
            if (mt.selectedMenuItems.length === 0) { toast.error(`Select items for ${mt.menuType}`); return }
        }

        try {
            setLoading(true)
            const mealTypeAmounts: Record<string, any> = {}
            formData.mealTypes.forEach(mt => {
                mealTypeAmounts[mt.id] = {
                    menuType: mt.menuType,
                    amount: mt.pricingMethod === 'plate-based'
                        ? (parseFloat(mt.numberOfPlates) || parseFloat(mt.numberOfMembers) || 0) * (parseFloat(mt.platePrice) || 0)
                        : parseFloat(mt.manualAmount) || 0,
                    date: mt.date,
                    time: mt.time,
                    venue: mt.venue,
                    services: mt.services,
                    numberOfMembers: parseInt(mt.numberOfMembers) || 0,
                    pricingMethod: mt.pricingMethod,
                    numberOfPlates: parseFloat(mt.numberOfPlates) || 0,
                    platePrice: parseFloat(mt.platePrice) || 0,
                    manualAmount: parseFloat(mt.manualAmount) || 0,
                    eventName: mt.eventName,
                    description: mt.description,
                    itemPrices: mt.menuType === 'saree' ? Object.fromEntries(
                        Object.entries(mt.itemPrices).map(([k, v]) => [k, parseFloat(v) || 0])
                    ) : undefined
                }
            })

            const orderItems: OrderItem[] = formData.mealTypes.flatMap(mt =>
                mt.selectedMenuItems.map(menuItemId => ({
                    menuItemId,
                    quantity: parseFloat(mt.itemQuantities[menuItemId] || '1'),
                    mealType: mt.id,
                    customization: mt.itemCustomizations[menuItemId] || null,
                    price: mt.menuType === 'saree' ? parseFloat(mt.itemPrices[menuItemId]) || 0 : undefined
                }))
            )

            const stallItems: OrderItem[] = formData.stalls.flatMap(s =>
                s.selectedMenuItems.map(menuItemId => ({
                    menuItemId,
                    quantity: parseFloat(s.itemQuantities[menuItemId] || '1'),
                    mealType: s.id,
                    customization: s.itemCustomizations[menuItemId] || null
                }))
            )

            const stallsPayload = formData.stalls.map(s => ({
                id: s.id,
                category: s.category,
                description: s.description,
                selectedMenuItems: s.selectedMenuItems,
                itemCustomizations: s.itemCustomizations,
                itemQuantities: s.itemQuantities,
                pricingMethod: s.pricingMethod,
                numberOfPlates: parseFloat(s.numberOfPlates) || 0,
                platePrice: parseFloat(s.platePrice) || 0,
                manualAmount: parseFloat(s.manualAmount) || 0,
                cost: s.pricingMethod === 'plate-based'
                    ? (parseFloat(s.numberOfPlates) || 0) * (parseFloat(s.platePrice) || 0)
                    : parseFloat(s.manualAmount) || 0,
                numberOfMembers: parseInt(s.numberOfMembers) || 0,
                eventName: s.eventName,
                venue: s.venue,
                date: s.date,
                time: s.time,
                services: s.services
            }))

            const totalAdvanceToStore = isEditMode
                ? (originalAdvancePaid + (parseFloat(formData.advancePaid) || 0))
                : (parseFloat(formData.advancePaid) || 0)

            const orderData: any = {
                customerId: formData.customerId,
                eventName: formData.eventName,
                orderType: formData.orderType,
                items: [...orderItems, ...stallItems],
                totalAmount: totals.total,
                advancePaid: totalAdvanceToStore,
                remainingAmount: totals.balance,
                status: currentOrderStatus,
                mealTypeAmounts,
                stalls: stallsPayload,
                transportCost: parseFloat(formData.transportCost) || 0,
                serviceCost: parseFloat(formData.serviceCost) || 0,
                waterBottlesCost: parseFloat(formData.waterBottlesCost) || 0,
                discount: parseFloat(formData.discount) || 0,
                paymentMethod: formData.paymentMethod,
                additionalPayment: parseFloat(formData.advancePaid) || 0,
                internalNote: formData.paymentNotes
            }

            if (isEditMode && orderId) {
                await Storage.updateOrder(orderId, orderData)
                toast.success('Order updated')
            } else {
                const saveRes = await Storage.saveOrder(orderData)
                const createdOrder = saveRes?.data || saveRes
                toast.success('Order created successfully')

                // Build complete order object for WhatsApp message & summary link
                const fullOrder = {
                    ...createdOrder,
                    id: createdOrder?.id || saveRes?.data?.id || saveRes?.id,
                    customer: createdOrder?.customer || selectedCustomer,
                    customerName: selectedCustomer?.name,
                    eventName: createdOrder?.eventName || formData.eventName || 'Catering Event',
                    eventDate: createdOrder?.eventDate || formData.mealTypes[0]?.date,
                    totalAmount: createdOrder?.totalAmount ?? totals.total,
                    advancePaid: createdOrder?.advancePaid ?? totalAdvanceToStore,
                    remainingAmount: createdOrder?.remainingAmount ?? totals.balance,
                    mealTypeAmounts: createdOrder?.mealTypeAmounts || mealTypeAmounts,
                }

                // Send automatic WhatsApp Notification to Customer
                try {
                    toast.loading('Sending WhatsApp notification to customer...', { id: 'wa-send' })
                    const res = await fetch('/api/whatsapp/send', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            orderId: fullOrder.id,
                            order: fullOrder,
                            phone: selectedCustomer?.phone || fullOrder.customer?.phone
                        })
                    })
                    const waResult = await res.json()
                    if (waResult.success) {
                        toast.success('WhatsApp menu & bill sent to customer! 📱', { id: 'wa-send' })
                    } else if (waResult.fallbackUrl) {
                        toast.dismiss('wa-send')
                        toast.info('Opening WhatsApp to share bill...', { duration: 3000 })
                        window.open(waResult.fallbackUrl, '_blank')
                    } else {
                        toast.dismiss('wa-send')
                    }
                } catch (waErr) {
                    console.error('WhatsApp notification error:', waErr)
                    toast.dismiss('wa-send')
                }
            }
            router.push('/orders/center')
        } catch (error: any) {
            setFormError(error.message)
            toast.error('Failed to save order')
        } finally {
            setLoading(false)
        }
    }

    const filteredCustomers = useMemo(() => {
        if (!customerSearchTerm.trim()) return customers
        const s = customerSearchTerm.toLowerCase()
        return customers.filter(c => c.name.toLowerCase().includes(s) || c.phone.includes(s))
    }, [customers, customerSearchTerm])

    const selectedCustomer = customers.find(c => c.id === formData.customerId)

    if (loading && isEditMode) return <div className="p-8 text-center">Loading order...</div>

    return (
        <form onSubmit={handleSubmit} className="space-y-6 pb-20">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-2">
                    <FaUser className="text-primary-500" /> Customer Information
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                    <div className="md:col-span-2 relative" ref={customerSearchRef}>
                        <label className="block text-[10px] font-black text-gray-400 mb-1.5 uppercase tracking-widest">Search Customer</label>
                        <div className="relative">
                            <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm z-10 pointer-events-none" />
                            <input
                                type="text"
                                value={customerSearchTerm}
                                onChange={(e) => {
                                    setCustomerSearchTerm(e.target.value)
                                    setShowCustomerDropdown(true)
                                }}
                                onFocus={() => setShowCustomerDropdown(true)}
                                className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none transition-all text-sm font-bold"
                                placeholder="Name or Phone Number"
                            />
                        </div>

                        {showCustomerDropdown && (
                            <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-2xl max-h-60 overflow-y-auto">
                                {!isEditMode && (
                                    <button
                                        type="button"
                                        onClick={() => setShowAddCustomerForm(true)}
                                        className="w-full px-4 py-2.5 text-left text-primary-600 font-bold text-xs hover:bg-primary-50 flex items-center gap-2 sticky top-0 bg-white border-b border-gray-100"
                                    >
                                        <FaPlus /> Add New Customer
                                    </button>
                                )}
                                {filteredCustomers.map(c => (
                                    <button
                                        key={c.id}
                                        type="button"
                                        onClick={() => {
                                            setFormData(prev => ({ ...prev, customerId: c.id }))
                                            setCustomerSearchTerm(c.name)
                                            setShowCustomerDropdown(false)
                                        }}
                                        className="w-full px-4 py-2.5 text-left hover:bg-gray-50 border-b border-gray-50 last:border-0"
                                    >
                                        <div className="font-bold text-gray-800 text-xs">{c.name}</div>
                                        <div className="text-[10px] text-gray-500">{c.phone}</div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="md:col-span-1">
                        <label className="block text-[10px] font-black text-gray-400 mb-1.5 uppercase tracking-widest">
                            {formData.orderType === 'EVENT' ? 'Event Name / Title' : 'Order Title (Regular)'}
                        </label>
                        <input
                            type="text"
                            value={formData.eventName}
                            onChange={(e) => setFormData(prev => ({ ...prev, eventName: e.target.value }))}
                            className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none font-bold text-gray-800 text-sm"
                            placeholder={formData.orderType === 'EVENT' ? "e.g., Ramesh & Sitha Wedding" : "e.g., Daily Prasadam / Lunch Packs"}
                        />
                    </div>

                    <div className="md:col-span-1">
                        <CustomSelect
                            value={currentOrderStatus}
                            onChange={(e) => setCurrentOrderStatus(e.target.value)}
                            options={[
                                { value: 'quotation', label: 'Quotation' },
                                { value: 'pending', label: 'Pending' },
                                { value: 'in_progress', label: 'In Progress' },
                                { value: 'completed', label: 'Completed' },
                                { value: 'cancelled', label: 'Cancelled' },
                            ]}
                            className={`w-full rounded-xl transition-all ${currentOrderStatus === 'quotation' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                                currentOrderStatus === 'completed' ? 'bg-green-50 text-green-700 border-green-200' :
                                    currentOrderStatus === 'in_progress' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                        currentOrderStatus === 'cancelled' ? 'bg-red-50 text-red-700 border-red-200' :
                                            'bg-orange-50 text-orange-700 border-orange-200'
                                }`}
                        />
                    </div>
                </div>

                {selectedCustomer && (
                    <div className="mt-6 p-5 bg-gray-50 rounded-2xl border border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-6 shadow-inner">
                        <div>
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Customer Name</span>
                            <div className="font-bold text-gray-900">{selectedCustomer.name}</div>
                        </div>
                        <div>
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Phone Number</span>
                            <div className="font-bold text-gray-900">{selectedCustomer.phone}</div>
                        </div>
                        <div>
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Delivery Address</span>
                            <div className="font-bold text-gray-900">{selectedCustomer.address}</div>
                        </div>
                    </div>
                )}
            </div>

            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                        <FaUtensils className="text-primary-500" /> Meal Sessions
                    </h2>
                    {formData.mealTypes.length > 1 && (
                        <button
                            type="button"
                            onClick={handleSortMealTypes}
                            title="Sort sessions by date & time"
                            className="flex items-center gap-2 px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-[5px] text-sm font-medium transition-all active:scale-95 shadow-sm"
                        >
                            <FaSortAmountDown size={13} />
                            Sort by Date & Time
                        </button>
                    )}
                </div>

                <div className="space-y-4">
                    {formData.mealTypes.map((mt, index) => (
                        <div key={mt.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                            <div className="bg-gray-50 p-4 border-b border-gray-200 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <span className="w-8 h-8 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center font-bold text-sm">
                                        {index + 1}
                                    </span>
                                    <div>
                                        <h3 className="font-bold text-gray-800">
                                            {mt.menuType ? sanitizeMealLabel(mt.menuType) : "New Session"}
                                            {mt.eventName && <span className="ml-2 text-sm font-normal text-gray-500">({mt.eventName})</span>}
                                        </h3>
                                        <div className="flex items-center gap-4 mt-1 text-xs text-gray-500">
                                            {mt.date && <span className="flex items-center gap-1 font-semibold text-primary-700 bg-primary-50 px-2 py-0.5 rounded border border-primary-100/50"><FaCalendarAlt className="text-primary-500" /> {formatDate(mt.date)}</span>}
                                            {mt.time && <span className="flex items-center gap-1 font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-100/50"><FaClock className="text-amber-500" /> {formatTime(mt.time)}</span>}
                                            {mt.venue && <span className="flex items-center gap-1 font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded"><FaMapMarkerAlt className="text-slate-400" /> {mt.venue}</span>}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setCollapsedMealTypes(p => ({ ...p, [mt.id]: !p[mt.id] }))}
                                        className="p-2 text-gray-400 hover:text-gray-600"
                                    >
                                        {collapsedMealTypes[mt.id] ? <FaChevronDown /> : <FaChevronUp />}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveMealType(mt.id)}
                                        className="p-2 text-red-400 hover:text-red-600"
                                    >
                                        <FaTimes />
                                    </button>
                                </div>
                            </div>

                            {!collapsedMealTypes[mt.id] && (
                                <div className="p-6 space-y-6">
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">Session Name</label>
                                            <input
                                                type="text"
                                                value={mt.eventName}
                                                onChange={(e) => handleUpdateMealType(mt.id, 'eventName', e.target.value)}
                                                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                                                placeholder="e.g., Mehendi Lunch"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">Meal Category</label>
                                            <CustomSelect
                                                value={mt.menuType}
                                                onChange={(e) => handleUpdateMealType(mt.id, 'menuType', e.target.value)}
                                                placeholder="Select Category"
                                                options={[
                                                    { value: 'breakfast', label: 'Breakfast' },
                                                    { value: 'lunch', label: 'Lunch' },
                                                    { value: 'dinner', label: 'Dinner' },
                                                    { value: 'snacks', label: 'Snacks' },
                                                    { value: 'tiffins', label: 'Tiffins' },
                                                    { value: 'sweets', label: 'Sweets' },
                                                    { value: 'saree', label: 'Saree' },
                                                    { value: 'special_order', label: 'Special Order' },
                                                ]}
                                                className="w-full bg-gray-50 border-gray-200 rounded-lg capitalize"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">{formData.orderType === 'EVENT' ? 'Venue' : 'Delivery/Pickup Venue'}</label>
                                            <input
                                                type="text"
                                                value={mt.venue}
                                                onChange={(e) => handleUpdateMealType(mt.id, 'venue', e.target.value)}
                                                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">Session Description / Internal Notes</label>
                                        <textarea
                                            value={mt.description}
                                            onChange={(e) => handleUpdateMealType(mt.id, 'description', e.target.value)}
                                            rows={2}
                                            className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none text-sm"
                                            placeholder="e.g., Any specific instructions for this session..."
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">Event Date</label>
                                            <input
                                                type="date"
                                                value={mt.date}
                                                onChange={(e) => handleUpdateMealType(mt.id, 'date', e.target.value)}
                                                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">Service Time</label>
                                            <CustomSelect
                                                value={mt.time || ''}
                                                onChange={(e) => handleUpdateMealType(mt.id, 'time', e.target.value)}
                                                placeholder="Select Time"
                                                options={Array.from({ length: 48 }).map((_, i) => {
                                                    const hour24 = Math.floor(i / 2);
                                                    const minute = i % 2 === 0 ? '00' : '30';
                                                    const hour12 = hour24 === 0 ? 12 : (hour24 > 12 ? hour24 - 12 : hour24);
                                                    const ampm = hour24 >= 12 ? 'PM' : 'AM';
                                                    const timeValue = `${hour24.toString().padStart(2, '0')}:${minute}`;
                                                    const timeLabel = `${hour12.toString().padStart(2, '0')}:${minute} ${ampm}`;
                                                    return { value: timeValue, label: timeLabel };
                                                })}
                                                className="w-full bg-gray-50 border-gray-200 rounded-lg"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">{formData.orderType === 'EVENT' ? 'Members Group Count' : 'Requested Quantity'}</label>
                                            <input
                                                type="number"
                                                value={mt.numberOfMembers}
                                                onChange={(e) => handleUpdateMealType(mt.id, 'numberOfMembers', e.target.value)}
                                                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                                            />
                                        </div>
                                        {mt.menuType !== 'saree' && (
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">Pricing Method</label>
                                                <div className="flex bg-gray-100 p-1 rounded-lg">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleUpdateMealType(mt.id, 'pricingMethod', 'manual')}
                                                        className={`flex-1 py-1.5 px-3 text-sm rounded-md transition-all ${mt.pricingMethod === 'manual' ? 'bg-white shadow text-primary-600 font-bold' : 'text-gray-500'}`}
                                                    >
                                                        Manual
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleUpdateMealType(mt.id, 'pricingMethod', 'plate-based')}
                                                        className={`flex-1 py-1.5 px-3 text-sm rounded-md transition-all ${mt.pricingMethod === 'plate-based' ? 'bg-white shadow text-primary-600 font-bold' : 'text-gray-500'}`}
                                                    >
                                                        Plate-wise
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {mt.menuType === 'saree' ? (
                                        <div className="p-4 bg-primary-50 rounded-lg border border-primary-100 flex justify-between items-center">
                                            <div>
                                                <p className="text-xs font-bold text-primary-600 mb-1 uppercase tracking-tight">Saree Itemized Summary</p>
                                                <p className="text-lg font-black text-primary-700">
                                                    Subtotal: {formatCurrency(mt.selectedMenuItems.reduce((sum, itemId) => {
                                                        const price = parseFloat(mt.itemPrices?.[itemId] || '0') || 0
                                                        const qty = parseFloat(mt.itemQuantities[itemId] || '1') || 0
                                                        return sum + (price * qty)
                                                    }, 0))}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-[10px] font-bold text-primary-400 uppercase">Per Unit Calculations Enabled</span>
                                            </div>
                                        </div>
                                    ) : mt.pricingMethod === 'plate-based' ? (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 bg-gray-50 rounded-lg border border-gray-100">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">{formData.orderType === 'EVENT' ? 'Number of Plates' : 'Quantity / Packs'}</label>
                                                <input
                                                    type="number"
                                                    value={mt.numberOfPlates}
                                                    onChange={(e) => handleUpdateMealType(mt.id, 'numberOfPlates', e.target.value)}
                                                    className="w-full px-4 py-2 bg-white border border-gray-200 rounded-lg outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">{formData.orderType === 'EVENT' ? 'Price per Plate' : 'Unit Price'}</label>
                                                <div className="relative">
                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">₹</span>
                                                    <input
                                                        type="number"
                                                        value={mt.platePrice}
                                                        onChange={(e) => handleUpdateMealType(mt.id, 'platePrice', e.target.value)}
                                                        className="w-full pl-8 pr-4 py-2 bg-white border border-gray-200 rounded-lg outline-none"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                                            <label className="block text-sm font-medium text-gray-700 mb-2">Manual Total Amount for Session</label>
                                            <div className="relative">
                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">₹</span>
                                                <input
                                                    type="number"
                                                    value={mt.manualAmount}
                                                    onChange={(e) => handleUpdateMealType(mt.id, 'manualAmount', e.target.value)}
                                                    className="w-full pl-8 pr-4 py-2 bg-white border border-gray-200 rounded-lg outline-none"
                                                    placeholder="0.00"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    <div className="space-y-6">
                                        <div className="space-y-3 pt-2">
                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleSelectCommonItems(mt.id)}
                                                    className="flex-1 p-2 text-[10px] font-black text-center text-amber-600 border border-dashed border-amber-200 rounded-lg hover:bg-amber-50 transition-all flex items-center justify-center gap-1"
                                                >
                                                    <FaPlus className="text-[8px]" /> ADD COMMON ITEMS
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setQuickAddMealTypeId(mt.id)
                                                        setShowQuickAddModal(true)
                                                    }}
                                                    className="flex-1 p-2 text-[10px] font-black text-center text-primary-600 border border-dashed border-primary-100 rounded-lg hover:bg-primary-50 transition-all flex items-center justify-center gap-1"
                                                >
                                                    <FaPlus className="text-[8px]" /> QUICK ADD
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setShowPasteArea(p => ({ ...p, [mt.id]: !p[mt.id] }))}
                                                    className="flex-1 p-2 text-[10px] font-black text-center text-indigo-600 border border-dashed border-indigo-200 rounded-lg hover:bg-indigo-50 transition-all flex items-center justify-center gap-1"
                                                >
                                                    <FaPlus className="text-[8px]" /> PASTE LIST
                                                </button>
                                            </div>

                                            {showPasteArea[mt.id] && (
                                                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                                                    <label className="block text-xs font-bold text-slate-700">
                                                        Paste list of items (one item per line):
                                                    </label>
                                                    <textarea
                                                        value={pastedText[mt.id] || ''}
                                                        onChange={(e) => setPastedText(p => ({ ...p, [mt.id]: e.target.value }))}
                                                        rows={5}
                                                        placeholder="e.g.&#10;1. Tomato Soup&#10;* Veg Manchuria&#10;- Pulihora"
                                                        className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-primary-500 font-semibold text-slate-800"
                                                    />
                                                    <div className="flex justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowPasteArea(p => ({ ...p, [mt.id]: false }))}
                                                            className="px-3 py-1.5 text-[10px] font-bold text-slate-500 hover:text-slate-700 bg-white border border-slate-200 rounded-lg"
                                                        >
                                                            Cancel
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={isParsing[mt.id]}
                                                            onClick={() => handlePasteImport(mt.id, mt.menuType)}
                                                            className="px-4 py-1.5 text-[10px] font-black text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg flex items-center gap-1 disabled:bg-slate-300"
                                                        >
                                                            {isParsing[mt.id] ? 'Importing...' : 'Import List'}
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <div className="border-t border-gray-50 pt-4 space-y-2">
                                            <h4 className="font-bold text-gray-800 flex items-center justify-between">
                                                <span className="flex items-center gap-2">
                                                    <FaSearch className="text-primary-500" /> Search & Pick Menu
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => setCollapsedMenuPicker(p => ({ ...p, [mt.id]: !p[mt.id] }))}
                                                    className="text-primary-600 text-sm font-medium hover:underline"
                                                >
                                                    {collapsedMenuPicker[mt.id] ? "Show Picker" : "Hide Picker"}
                                                </button>
                                            </h4>

                                            {!collapsedMenuPicker[mt.id] && (
                                                <div className="space-y-3">
                                                    <div className="relative">
                                                        <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm z-10 pointer-events-none" />
                                                        <input
                                                            type="text"
                                                            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-100 rounded-xl outline-none focus:ring-2 focus:ring-primary-500 transition-all font-bold"
                                                            placeholder={`Search and pick ${mt.menuType || 'items'}...`}
                                                            value={menuItemSearch[mt.id] || ''}
                                                            onChange={(e) => setMenuItemSearch(p => ({ ...p, [mt.id]: e.target.value }))}
                                                        />
                                                    </div>

                                                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar pt-1">
                                                        {FOOD_CATEGORIES.map(cat => {
                                                            const isSelected = (selectedSubFilter[mt.id] || 'all') === cat.id;
                                                            const Icon = cat.icon;
                                                            return (
                                                                <button
                                                                    key={cat.id}
                                                                    type="button"
                                                                    onClick={() => setSelectedSubFilter(p => ({ ...p, [mt.id]: cat.id }))}
                                                                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${isSelected
                                                                        ? 'bg-primary-600 text-white shadow-sm scale-[1.02]'
                                                                        : 'bg-white border border-gray-200 text-slate-700 hover:bg-gray-50'
                                                                        }`}
                                                                >
                                                                    <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : cat.color}`} />
                                                                    <span>{cat.label}</span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>

                                                    {(menuItemSearch[mt.id] || mt.menuType || selectedSubFilter[mt.id]) && (() => {
                                                        const activeSubCategory = selectedSubFilter[mt.id] || 'all';
                                                        const search = (menuItemSearch[mt.id] || '').toLowerCase().trim();
                                                        const matchingItems = menuItems.filter(item => {
                                                            const matchesSearch = !search || item.name.toLowerCase().includes(search) || (item.nameTelugu && item.nameTelugu.toLowerCase().includes(search));
                                                            const itemTypes = Array.isArray(item.type) ? item.type : [(item.type as any)];
                                                            const isMajorMeal = !mt.menuType || mt.menuType === 'lunch' || mt.menuType === 'dinner' || mt.menuType === 'special_order';
                                                            const matchesMealType = isMajorMeal || activeSubCategory !== 'all' || itemTypes.some((t: string) =>
                                                                t?.toLowerCase() === mt.menuType.toLowerCase() ||
                                                                t?.toLowerCase() === 'common' ||
                                                                t?.toLowerCase() === 'sweets' ||
                                                                t?.toLowerCase() === 'welcome_drink'
                                                            );
                                                            const subCat = getItemSubCategory(item);
                                                            const matchesSubCategory = activeSubCategory === 'all' || subCat === activeSubCategory;
                                                            return matchesSearch && matchesMealType && matchesSubCategory;
                                                        });

                                                        if (matchingItems.length === 0) {
                                                            return (
                                                                <div className="mt-2 py-8 text-center bg-gray-50/50 rounded-xl border border-dashed border-gray-200">
                                                                    <div className="text-xs font-bold text-gray-500">No menu items found in this category</div>
                                                                </div>
                                                            );
                                                        }

                                                        return (
                                                            <div className="mt-2 max-h-[400px] overflow-y-auto pr-1">
                                                                {activeSubCategory === 'all' ? (
                                                                    <div className="space-y-4 pt-1">
                                                                        {FOOD_CATEGORIES.filter(c => c.id !== 'all').map(cat => {
                                                                            const catItems = matchingItems.filter(item => getItemSubCategory(item) === cat.id);
                                                                            if (catItems.length === 0) return null;
                                                                            return (
                                                                                <div key={cat.id} className="space-y-2">
                                                                                    <div className="flex items-center justify-between border-b border-gray-100 pb-1 sticky top-0 bg-white/95 backdrop-blur-sm z-10">
                                                                                        <span className="text-xs font-black text-primary-600 uppercase tracking-wider">{cat.label}</span>
                                                                                        <span className="text-[10px] font-bold bg-primary-50 text-primary-600 px-2 py-0.5 rounded-full">{catItems.length}</span>
                                                                                    </div>
                                                                                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5 pt-1">
                                                                                        {catItems.map(item => (
                                                                                            <button
                                                                                                key={item.id}
                                                                                                type="button"
                                                                                                onClick={() => handleMenuItemToggle(mt.id, item.id)}
                                                                                                className={`p-2.5 text-left rounded-xl border transition-all relative ${mt.selectedMenuItems.includes(item.id)
                                                                                                    ? 'bg-primary-600 border-primary-600 text-white font-black shadow-md shadow-primary-200 scale-[1.02]'
                                                                                                    : 'bg-white border-gray-100 text-gray-700 hover:border-primary-300 hover:bg-primary-50/50 font-bold'}`}
                                                                                            >
                                                                                                <div className="text-[11px] font-black leading-tight mb-0.5 line-clamp-2">{item.name}</div>
                                                                                                {item.nameTelugu && (
                                                                                                    <div className={`text-[10px] line-clamp-1 ${mt.selectedMenuItems.includes(item.id) ? 'text-primary-100 font-semibold' : 'text-gray-500 font-normal'}`}>
                                                                                                        {item.nameTelugu}
                                                                                                    </div>
                                                                                                )}
                                                                                                {item.description && !item.nameTelugu && (
                                                                                                    <div className={`text-[9px] line-clamp-1 italic ${mt.selectedMenuItems.includes(item.id) ? 'text-primary-100' : 'text-gray-400 font-normal'}`}>
                                                                                                        {item.description}
                                                                                                    </div>
                                                                                                )}
                                                                                            </button>
                                                                                        ))}
                                                                                    </div>
                                                                                </div>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                ) : (
                                                                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5 pt-1">
                                                                        {matchingItems.map(item => (
                                                                            <button
                                                                                key={item.id}
                                                                                type="button"
                                                                                onClick={() => handleMenuItemToggle(mt.id, item.id)}
                                                                                className={`p-2.5 text-left rounded-xl border transition-all relative ${mt.selectedMenuItems.includes(item.id)
                                                                                    ? 'bg-primary-600 border-primary-600 text-white font-black shadow-md shadow-primary-200 scale-[1.02]'
                                                                                    : 'bg-white border-gray-100 text-gray-700 hover:border-primary-300 hover:bg-primary-50/50 font-bold'}`}
                                                                            >
                                                                                <div className="text-[11px] font-black leading-tight mb-0.5 line-clamp-2">{item.name}</div>
                                                                                {item.nameTelugu && (
                                                                                    <div className={`text-[10px] line-clamp-1 ${mt.selectedMenuItems.includes(item.id) ? 'text-primary-100 font-semibold' : 'text-gray-500 font-normal'}`}>
                                                                                        {item.nameTelugu}
                                                                                    </div>
                                                                                )}
                                                                                {item.description && !item.nameTelugu && (
                                                                                    <div className={`text-[9px] line-clamp-1 italic ${mt.selectedMenuItems.includes(item.id) ? 'text-primary-100' : 'text-gray-400 font-normal'}`}>
                                                                                        {item.description}
                                                                                    </div>
                                                                                )}
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })()}
                                                </div>
                                            )}
                                        </div>

                                        <div className="border-t border-gray-50 pt-4 space-y-2">
                                            <h4 className="font-bold text-gray-800 flex items-center justify-between">
                                                <span>Selected Menu Items ({mt.selectedMenuItems.length})</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setCollapsedSelectedItems(p => ({ ...p, [mt.id]: !p[mt.id] }))}
                                                    className="text-primary-600 text-sm font-medium hover:underline"
                                                >
                                                    {collapsedSelectedItems[mt.id] ? "Show Items" : "Hide Items"}
                                                </button>
                                            </h4>
                                            {!collapsedSelectedItems[mt.id] && mt.selectedMenuItems.length > 0 && (
                                                <div className="flex flex-wrap gap-1.5 pb-1">
                                                    {FOOD_CATEGORIES.filter(c => c.id !== 'all').map(cat => {
                                                        const count = mt.selectedMenuItems.filter(id => {
                                                            const item = menuItems.find(m => m.id === id);
                                                            return item && getItemSubCategory(item) === cat.id;
                                                        }).length;
                                                        if (count === 0) return null;
                                                        return (
                                                            <span key={cat.id} className="text-[10px] font-bold bg-primary-50 text-primary-700 px-2 py-0.5 rounded-full border border-primary-100">
                                                                {cat.label}: <strong className="font-black">{count}</strong>
                                                            </span>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>

                                        {!collapsedSelectedItems[mt.id] && mt.selectedMenuItems.length > 0 && (
                                            <div className="flex flex-wrap gap-3">
                                                {mt.selectedMenuItems.map((itemId, idx) => {
                                                    const item = menuItems.find(m => m.id === itemId)
                                                    if (!item) return null
                                                    return (
                                                        <div
                                                            key={`${mt.id}::${itemId}`}
                                                            className="w-56 sm:w-60 flex items-start gap-2.5 p-2.5 bg-white border border-gray-200/80 rounded-xl shadow-sm hover:border-primary-300 transition-all group relative"
                                                        >
                                                            <div className="flex-shrink-0 flex items-center justify-center pt-0.5">
                                                                <PositionInput
                                                                    value={idx + 1}
                                                                    min={1}
                                                                    max={mt.selectedMenuItems.length}
                                                                    onChange={(val) => handleItemOrderChange(mt.id, itemId, val)}
                                                                />
                                                            </div>
                                                            <div className="flex-1 min-w-0">
                                                                <div className="flex items-center justify-between gap-1">
                                                                    <div className="font-bold text-gray-800 text-xs truncate leading-tight flex-1">{item.name}</div>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleMenuItemToggle(mt.id, itemId)}
                                                                        className="text-gray-300 hover:text-red-500 transition-colors p-0.5 text-xs shrink-0"
                                                                        title="Remove item"
                                                                    >
                                                                        <FaTimes />
                                                                    </button>
                                                                </div>
                                                                <input
                                                                    type="text"
                                                                    placeholder="Add note / custom..."
                                                                    value={mt.itemCustomizations[itemId] || ''}
                                                                    onChange={(e) => {
                                                                        const val = e.target.value
                                                                        setFormData(prev => ({
                                                                            ...prev,
                                                                            mealTypes: prev.mealTypes.map(m => m.id === mt.id ? { ...m, itemCustomizations: { ...m.itemCustomizations, [itemId]: val } } : m)
                                                                        }))
                                                                    }}
                                                                    className="text-[10px] w-full mt-1.5 px-2 py-1 text-gray-700 bg-gray-50/80 border border-gray-200/70 rounded-md focus:border-primary-400 focus:bg-white outline-none placeholder:text-gray-400 font-medium transition-colors"
                                                                />
                                                                {mt.menuType === 'saree' && (
                                                                    <div className="mt-1.5 space-y-1 border-t border-gray-50 pt-1.5">
                                                                        <div className="flex items-center gap-1">
                                                                            <span className="text-[9px] text-gray-400 font-bold">₹</span>
                                                                            <input
                                                                                type="number"
                                                                                placeholder="Price"
                                                                                value={mt.itemPrices[itemId] || ''}
                                                                                onChange={(e) => {
                                                                                    const val = e.target.value
                                                                                    setFormData(prev => ({
                                                                                        ...prev,
                                                                                        mealTypes: prev.mealTypes.map(m => m.id === mt.id ? { ...m, itemPrices: { ...m.itemPrices, [itemId]: val } } : m)
                                                                                    }))
                                                                                }}
                                                                                className="text-[9px] font-bold w-full text-primary-600 bg-gray-50 border border-gray-100 rounded px-1 py-0.5 outline-none focus:ring-1 focus:ring-primary-500"
                                                                            />
                                                                        </div>
                                                                        <div className="flex items-center gap-1">
                                                                            <span className="text-[9px] text-gray-400 font-bold whitespace-nowrap">Qty:</span>
                                                                            <input
                                                                                type="number"
                                                                                value={mt.itemQuantities[itemId] || '1'}
                                                                                onChange={(e) => {
                                                                                    const val = e.target.value
                                                                                    setFormData(prev => ({
                                                                                        ...prev,
                                                                                        mealTypes: prev.mealTypes.map(m => m.id === mt.id ? { ...m, itemQuantities: { ...m.itemQuantities, [itemId]: val } } : m)
                                                                                    }))
                                                                                }}
                                                                                className="text-[9px] font-bold w-12 text-slate-700 bg-gray-50 border border-gray-100 rounded px-1 py-0.5 outline-none focus:ring-1 focus:ring-primary-500"
                                                                            />
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleMenuItemToggle(mt.id, itemId)}
                                                                className="text-gray-300 hover:text-red-500 p-0.5 rounded flex-shrink-0"
                                                            >
                                                                <FaTimes size={12} />
                                                            </button>
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                <div className="flex justify-center mt-4">
                    <button
                        type="button"
                        onClick={handleAddMealType}
                        className="px-6 py-3 bg-primary-600 text-white rounded-xl hover:bg-primary-700 font-bold flex items-center gap-2 transition-all shadow-md active:scale-95"
                    >
                        <FaPlus /> Add Another Session
                    </button>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6">
                    <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                        <FaStore className="text-primary-500" /> Live Stalls & Extras
                    </h2>
                    <div className="flex flex-wrap items-center gap-2">
                        {stallTemplates.map(t => (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => handleAddStall(t.id)}
                                className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-bold border border-indigo-100 transition-all flex items-center gap-1 shadow-sm active:scale-95"
                            >
                                <FaPlus size={10} /> {t.name}
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={() => handleAddStall()}
                            className="bg-primary-600 hover:bg-primary-700 text-white px-3.5 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1 shadow-sm active:scale-95"
                        >
                            <FaPlus size={10} /> Blank Stall
                        </button>
                    </div>
                </div>

                {showStalls && (
                    <div className="space-y-8">
                        {formData.stalls.map((stall) => (
                            <div key={stall.id} className="relative p-6 bg-slate-50/50 rounded-2xl border border-slate-100 animate-in slide-in-from-top-4 duration-500 hover:shadow-lg hover:shadow-slate-100/50 transition-all group/stall">
                                <button
                                    type="button"
                                    onClick={() => handleRemoveStall(formData.stalls.findIndex(s => s.id === stall.id))}
                                    className="absolute -top-3 -right-3 w-8 h-8 bg-white text-slate-400 hover:text-red-500 rounded-full shadow-md border border-slate-100 flex items-center justify-center transition-all hover:scale-110 active:scale-95 z-10 opacity-0 group-hover/stall:opacity-100"
                                >
                                    <FaTrash size={12} />
                                </button>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 mb-2 uppercase tracking-widest">Stall Package / Category</label>
                                            <CustomSelect
                                                value={
                                                    STANDARD_STALL_CATEGORIES.includes(stall.category)
                                                        ? stall.category
                                                        : stall.category
                                                            ? 'Other (Custom Category)'
                                                            : ''
                                                }
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    if (val.startsWith('template:')) {
                                                        const templateId = val.replace('template:', '');
                                                        handleLoadStallTemplate(stall.id, templateId);
                                                    } else if (val === 'Other (Custom Category)') {
                                                        handleUpdateStall(stall.id, 'category', stall.category && !STANDARD_STALL_CATEGORIES.includes(stall.category) ? stall.category : '');
                                                    } else {
                                                        handleUpdateStall(stall.id, 'category', val);
                                                    }
                                                }}
                                                placeholder="Select stall package or category..."
                                                options={[
                                                    ...(stallTemplates.map(t => ({ value: `template:${t.id}`, label: `✨ Package: ${t.name}` }))),
                                                    ...STANDARD_STALL_CATEGORIES.map(cat => ({ value: cat, label: cat }))
                                                ]}
                                                className="w-full"
                                            />
                                            {(stall.category === 'Other (Custom Category)' || (!STANDARD_STALL_CATEGORIES.includes(stall.category) && stall.category !== '' && !stallTemplates.some(t => t.name === stall.category))) && (
                                                <input
                                                    type="text"
                                                    value={STANDARD_STALL_CATEGORIES.includes(stall.category) ? '' : stall.category}
                                                    onChange={(e) => handleUpdateStall(stall.id, 'category', e.target.value)}
                                                    placeholder="Enter custom stall name / category..."
                                                    className="w-full mt-2.5 px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-slate-700 focus:ring-2 focus:ring-primary-500 text-xs animate-fade-in"
                                                />
                                            )}
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-[10px] font-black text-slate-400 mb-2 uppercase tracking-widest uppercase">Stall Event Name</label>
                                                <input
                                                    type="text"
                                                    value={stall.eventName}
                                                    onChange={(e) => handleUpdateStall(stall.id, 'eventName', e.target.value)}
                                                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-slate-700 text-xs"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black text-slate-400 mb-2 uppercase tracking-widest uppercase">Stall Venue</label>
                                                <input
                                                    type="text"
                                                    value={stall.venue}
                                                    onChange={(e) => handleUpdateStall(stall.id, 'venue', e.target.value)}
                                                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-slate-700 text-xs"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-[10px] font-black text-slate-400 mb-2 uppercase tracking-widest">Date</label>
                                                <input
                                                    type="date"
                                                    value={stall.date}
                                                    onChange={(e) => handleUpdateStall(stall.id, 'date', e.target.value)}
                                                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none font-bold text-slate-700 text-xs"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black text-slate-400 mb-2 uppercase tracking-widest">Time</label>
                                                <CustomSelect
                                                    value={stall.time || ''}
                                                    onChange={(e) => handleUpdateStall(stall.id, 'time', e.target.value)}
                                                    placeholder="Select Time"
                                                    options={Array.from({ length: 48 }).map((_, i) => {
                                                        const hour24 = Math.floor(i / 2);
                                                        const minute = i % 2 === 0 ? '00' : '30';
                                                        const hour12 = hour24 === 0 ? 12 : (hour24 > 12 ? hour24 - 12 : hour24);
                                                        const ampm = hour24 >= 12 ? 'PM' : 'AM';
                                                        const timeValue = `${hour24.toString().padStart(2, '0')}:${minute}`;
                                                        const timeLabel = `${hour12.toString().padStart(2, '0')}:${minute} ${ampm}`;
                                                        return { value: timeValue, label: timeLabel };
                                                    })}
                                                    className="w-full bg-white border-slate-200 rounded-xl"
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 mb-2 uppercase tracking-widest">Description</label>
                                            <input
                                                type="text"
                                                value={stall.description}
                                                onChange={(e) => handleUpdateStall(stall.id, 'description', e.target.value)}
                                                placeholder="e.g., Live Jalebi Counter with 2 people"
                                                className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl outline-none font-bold text-slate-700 focus:ring-4 focus:ring-primary-500/10 focus:border-primary-500 transition-all text-sm placeholder:text-slate-300"
                                            />
                                        </div>
                                    </div>

                                    <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm space-y-4">
                                        <div className="flex items-center justify-between mb-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Pricing Structure</label>
                                            <div className="flex bg-slate-100 p-1 rounded-xl">
                                                <button
                                                    type="button"
                                                    onClick={() => handleUpdateStall(stall.id, 'pricingMethod', 'manual')}
                                                    className={`px-4 py-1.5 rounded-lg text-xs font-black transition-all ${stall.pricingMethod === 'manual' ? 'bg-white text-primary-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                                >
                                                    Manual
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleUpdateStall(stall.id, 'pricingMethod', 'plate-based')}
                                                    className={`px-4 py-1.5 rounded-lg text-xs font-black transition-all ${stall.pricingMethod === 'plate-based' ? 'bg-white text-primary-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                                >
                                                    Plate-wise
                                                </button>
                                            </div>
                                        </div>

                                        {stall.pricingMethod === 'plate-based' ? (
                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-[10px] font-black text-slate-400 mb-1.5 uppercase">Plates</label>
                                                    <input
                                                        type="number"
                                                        value={stall.numberOfPlates}
                                                        onChange={(e) => handleUpdateStall(stall.id, 'numberOfPlates', e.target.value)}
                                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-black text-slate-700 focus:ring-2 focus:ring-primary-500"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-black text-slate-400 mb-1.5 uppercase">Price / Plate</label>
                                                    <div className="relative">
                                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 font-bold">₹</span>
                                                        <input
                                                            type="number"
                                                            value={stall.platePrice}
                                                            onChange={(e) => handleUpdateStall(stall.id, 'platePrice', e.target.value)}
                                                            className="w-full pl-8 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none font-black text-primary-600 focus:ring-2 focus:ring-primary-500"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div>
                                                <label className="block text-[10px] font-black text-slate-400 mb-1.5 uppercase tracking-widest">Total Extras Amount</label>
                                                <div className="relative">
                                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 font-black text-lg">₹</span>
                                                    <input
                                                        type="number"
                                                        value={stall.manualAmount}
                                                        onChange={(e) => handleUpdateStall(stall.id, 'manualAmount', e.target.value)}
                                                        className="w-full pl-10 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-xl outline-none font-black text-2xl text-primary-600 focus:ring-2 focus:ring-primary-500 tracking-tight"
                                                        placeholder="0.00"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                        <div className="flex items-center gap-3 pt-2">
                                            <div className="flex-1">
                                                <label className="block text-[10px] font-black text-slate-400 mb-1.5 uppercase tracking-widest">Serving Members</label>
                                                <div className="relative">
                                                    <FaUsers className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={12} />
                                                    <input
                                                        type="number"
                                                        value={stall.numberOfMembers}
                                                        onChange={(e) => handleUpdateStall(stall.id, 'numberOfMembers', e.target.value)}
                                                        className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl outline-none font-bold text-slate-700"
                                                        placeholder="Qty"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Items selection for stalls - reusing the pattern from mealTypes */}
                                <div className="mt-8 pt-8 border-t border-slate-100">
                                    <div className="flex items-center justify-between mb-4">
                                        <h3 className="font-black text-slate-800 flex items-center gap-2 text-sm uppercase tracking-wider">
                                            <FaUtensils className="text-primary-500" size={14} /> Stall Menu Items
                                        </h3>
                                        <div className="flex items-center gap-3">
                                            <div className="relative group">
                                                <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary-500 transition-colors text-xs z-10 pointer-events-none" size={12} />
                                                <input
                                                    type="text"
                                                    placeholder="Search specialized stall items..."
                                                    value={menuItemSearch[stall.id] || ''}
                                                    onChange={(e) => setMenuItemSearch(p => ({ ...p, [stall.id]: e.target.value }))}
                                                    className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-4 focus:ring-primary-500/10 focus:border-primary-500 w-64 transition-all"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="min-h-[100px] mb-6">
                                        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 no-scrollbar">
                                            {FOOD_CATEGORIES.map(cat => {
                                                const isSelected = (selectedSubFilter[stall.id] || 'all') === cat.id;
                                                const Icon = cat.icon;
                                                return (
                                                    <button
                                                        key={cat.id}
                                                        type="button"
                                                        onClick={() => setSelectedSubFilter(p => ({ ...p, [stall.id]: cat.id }))}
                                                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${isSelected
                                                            ? 'bg-primary-600 text-white shadow-sm scale-[1.02]'
                                                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                                                            }`}
                                                    >
                                                        <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : cat.color}`} />
                                                        <span>{cat.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        {(menuItemSearch[stall.id] || stall.category || selectedSubFilter[stall.id]) && (() => {
                                            const activeSubCategory = selectedSubFilter[stall.id] || 'all';
                                            const search = (menuItemSearch[stall.id] || '').toLowerCase().trim();
                                            const matchingItems = menuItems.filter(item => {
                                                const matchesSearch = !search || item.name.toLowerCase().includes(search) || (item.nameTelugu && item.nameTelugu.toLowerCase().includes(search));
                                                const itemTypes = Array.isArray(item.type) ? item.type : [(item.type as any)];
                                                const matchesType = !stall.category || activeSubCategory !== 'all' || itemTypes.some((t: string) =>
                                                    t?.toLowerCase().includes('stall') ||
                                                    (stall.category && t?.toLowerCase() === stall.category.toLowerCase()) ||
                                                    t?.toLowerCase() === 'common' || t?.toLowerCase() === 'sweets' || t?.toLowerCase() === 'snacks'
                                                );
                                                const subCat = getItemSubCategory(item);
                                                const matchesSubCategory = activeSubCategory === 'all' || subCat === activeSubCategory;
                                                return matchesSearch && (matchesType || search.length > 0) && matchesSubCategory;
                                            });

                                            if (matchingItems.length === 0) {
                                                return (
                                                    <div className="mt-2 py-8 text-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                                                        <div className="text-xs font-bold text-slate-400">No stall items found in this category</div>
                                                    </div>
                                                );
                                            }

                                            return (
                                                <div className="mt-2 max-h-[350px] overflow-y-auto pr-1">
                                                    {activeSubCategory === 'all' ? (
                                                        <div className="space-y-4 pt-1">
                                                            {FOOD_CATEGORIES.filter(c => c.id !== 'all').map(cat => {
                                                                const catItems = matchingItems.filter(item => getItemSubCategory(item) === cat.id);
                                                                if (catItems.length === 0) return null;
                                                                return (
                                                                    <div key={cat.id} className="space-y-2">
                                                                        <div className="flex items-center justify-between border-b border-slate-100 pb-1 sticky top-0 bg-white/95 backdrop-blur-sm z-10">
                                                                            <span className="text-xs font-black text-primary-600 uppercase tracking-wider">{cat.label}</span>
                                                                            <span className="text-[10px] font-bold bg-primary-50 text-primary-600 px-2 py-0.5 rounded-full">{catItems.length}</span>
                                                                        </div>
                                                                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 pt-1">
                                                                            {catItems.map(item => (
                                                                                <button
                                                                                    key={item.id}
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        setFormData(prev => ({
                                                                                            ...prev,
                                                                                            stalls: prev.stalls.map(s => s.id === stall.id ? {
                                                                                                ...s,
                                                                                                selectedMenuItems: s.selectedMenuItems.includes(item.id)
                                                                                                    ? s.selectedMenuItems.filter(i => i !== item.id)
                                                                                                    : [...s.selectedMenuItems, item.id]
                                                                                            } : s)
                                                                                        }))
                                                                                    }}
                                                                                    className={`p-2.5 text-left rounded-xl border transition-all relative overflow-hidden ${stall.selectedMenuItems.includes(item.id)
                                                                                        ? 'bg-primary-600 border-primary-600 text-white font-black shadow-lg shadow-primary-200 scale-[1.02]'
                                                                                        : 'bg-white border-slate-100 text-slate-700 hover:border-primary-300 hover:bg-slate-50 font-bold'}`}
                                                                                >
                                                                                    <div className="text-[11px] font-black leading-tight mb-0.5 line-clamp-2">{item.name}</div>
                                                                                    {item.nameTelugu && (
                                                                                        <div className={`text-[10px] line-clamp-1 ${stall.selectedMenuItems.includes(item.id) ? 'text-primary-100 font-semibold' : 'text-slate-500 font-normal'}`}>
                                                                                            {item.nameTelugu}
                                                                                        </div>
                                                                                    )}
                                                                                    {stall.selectedMenuItems.includes(item.id) && (
                                                                                        <div className="absolute -top-1 -right-1 opacity-20">
                                                                                            <FaUtensils size={30} />
                                                                                        </div>
                                                                                    )}
                                                                                </button>
                                                                            ))}
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    ) : (
                                                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 pt-1">
                                                            {matchingItems.map(item => (
                                                                <button
                                                                    key={item.id}
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setFormData(prev => ({
                                                                            ...prev,
                                                                            stalls: prev.stalls.map(s => s.id === stall.id ? {
                                                                                ...s,
                                                                                selectedMenuItems: s.selectedMenuItems.includes(item.id)
                                                                                    ? s.selectedMenuItems.filter(i => i !== item.id)
                                                                                    : [...s.selectedMenuItems, item.id]
                                                                            } : s)
                                                                        }))
                                                                    }}
                                                                    className={`p-2.5 text-left rounded-xl border transition-all relative overflow-hidden ${stall.selectedMenuItems.includes(item.id)
                                                                        ? 'bg-primary-600 border-primary-600 text-white font-black shadow-lg shadow-primary-200 scale-[1.02]'
                                                                        : 'bg-white border-slate-100 text-slate-700 hover:border-primary-300 hover:bg-slate-50 font-bold'}`}
                                                                >
                                                                    <div className="text-[11px] font-black leading-tight mb-0.5 line-clamp-2">{item.name}</div>
                                                                    {item.nameTelugu && (
                                                                        <div className={`text-[10px] line-clamp-1 ${stall.selectedMenuItems.includes(item.id) ? 'text-primary-100 font-semibold' : 'text-slate-500 font-normal'}`}>
                                                                            {item.nameTelugu}
                                                                        </div>
                                                                    )}
                                                                    {stall.selectedMenuItems.includes(item.id) && (
                                                                        <div className="absolute -top-1 -right-1 opacity-20">
                                                                            <FaUtensils size={30} />
                                                                        </div>
                                                                    )}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })()}
                                    </div>

                                    {stall.selectedMenuItems.length > 0 && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                                            {stall.selectedMenuItems.map((itemId) => {
                                                const item = menuItems.find(m => m.id === itemId)
                                                if (!item) return null
                                                return (
                                                    <div key={itemId} className="flex items-center gap-3 p-2 bg-slate-50/50 border border-slate-100 rounded-xl group hover:border-primary-200 transition-all">
                                                        <div className="flex-1 min-w-0">
                                                            <div className="font-extrabold text-slate-800 text-[10px] truncate leading-tight uppercase tracking-tight">{item.name}</div>
                                                            <input
                                                                type="text"
                                                                placeholder="Note..."
                                                                value={stall.itemCustomizations[itemId] || ''}
                                                                onChange={(e) => {
                                                                    const val = e.target.value
                                                                    handleUpdateStall(stall.id, 'itemCustomizations', { ...stall.itemCustomizations, [itemId]: val })
                                                                }}
                                                                className="text-[9px] w-full mt-0.5 text-slate-500 bg-transparent border-b border-transparent focus:border-primary-300 outline-none placeholder:text-slate-300 font-bold"
                                                            />
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                handleUpdateStall(stall.id, 'selectedMenuItems', stall.selectedMenuItems.filter(i => i !== item.id))
                                                            }}
                                                            className="text-slate-300 hover:text-red-500 transition-colors"
                                                        >
                                                            <FaTimes size={12} />
                                                        </button>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {!showStalls && (
                    <div className="text-center py-6 border-2 border-dashed border-gray-50 rounded-xl">
                        <p className="text-gray-400 text-xs font-medium">No extra stalls or charges added yet.</p>
                    </div>
                )}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-2">
                    <FaCalculator className="text-primary-500" /> Payment & Costs
                </h2>

                {/* ── Editable Session-wise Amount Table ── */}
                {formData.mealTypes.length > 0 && (
                    <div className="mb-6 rounded-xl border border-gray-100 overflow-hidden">
                        <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
                            <span className="text-xs font-black text-gray-500 uppercase tracking-widest">Session-wise Amounts</span>
                        </div>
                        <div className="divide-y divide-gray-50">
                            {[...formData.mealTypes]
                                .sort((a, b) => {
                                    const da = a.date || '', db = b.date || ''
                                    if (da !== db) return da.localeCompare(db)
                                    const ta = a.time || '', tb = b.time || ''
                                    if (ta !== tb) return ta.localeCompare(tb)
                                    const mealOrder: Record<string, number> = { breakfast: 1, lunch: 2, snacks: 3, dinner: 4, sweets: 5, saree: 6, special_order: 7 }
                                    return (mealOrder[a.menuType] ?? 99) - (mealOrder[b.menuType] ?? 99)
                                })
                                .map((mt, i) => (
                                    <div key={mt.id} className="flex items-center gap-4 px-4 py-2.5 hover:bg-gray-50/60 transition-colors">
                                        <span className="w-5 h-5 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center text-[9px] font-black shrink-0">{i + 1}</span>
                                        <div className="flex-1 min-w-0">
                                            <span className="font-bold text-gray-800 text-sm">{mt.menuType ? sanitizeMealLabel(mt.menuType) : 'Session'}</span>
                                            {mt.date && <span className="ml-2 text-[11px] font-medium text-primary-700 bg-primary-50 px-1.5 py-0.5 rounded">{formatDate(mt.date)}</span>}
                                            {mt.time && <span className="ml-1 text-[11px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">{formatTime(mt.time)}</span>}
                                            {mt.eventName && <span className="ml-1 text-[10px] text-gray-400">({mt.eventName})</span>}
                                        </div>
                                        {mt.menuType === 'saree' ? (
                                            <span className="text-xs font-black text-primary-600 bg-primary-50 px-2 py-1 rounded">
                                                {formatCurrency(mt.selectedMenuItems.reduce((sum, itemId) => {
                                                    const price = parseFloat(mt.itemPrices?.[itemId] || '0') || 0
                                                    const qty = parseFloat(mt.itemQuantities[itemId] || '1') || 0
                                                    return sum + (price * qty)
                                                }, 0))}
                                                <span className="text-[9px] text-primary-400 ml-1">(itemized)</span>
                                            </span>
                                        ) : mt.pricingMethod === 'plate-based' ? (
                                            <div className="flex items-center gap-2 shrink-0">
                                                {/* Plates input */}
                                                <div className="relative w-20">
                                                    <input
                                                        type="number"
                                                        value={mt.numberOfPlates || mt.numberOfMembers}
                                                        onChange={(e) => handleUpdateMealType(mt.id, 'numberOfPlates', e.target.value)}
                                                        className="w-full px-2 py-1.5 bg-white border border-gray-200 rounded-lg outline-none text-sm font-bold text-gray-800 focus:ring-2 focus:ring-primary-400 text-center"
                                                        placeholder="Plates"
                                                    />
                                                    <span className="block text-center text-[9px] text-gray-400 mt-0.5">plates</span>
                                                </div>
                                                <span className="text-gray-300 text-xs font-bold">×</span>
                                                {/* Price per plate input */}
                                                <div className="relative w-24">
                                                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs">₹</span>
                                                    <input
                                                        type="number"
                                                        value={mt.platePrice}
                                                        onChange={(e) => handleUpdateMealType(mt.id, 'platePrice', e.target.value)}
                                                        className="w-full pl-6 pr-2 py-1.5 bg-white border border-gray-200 rounded-lg outline-none text-sm font-bold text-gray-800 focus:ring-2 focus:ring-primary-400"
                                                        placeholder="0"
                                                    />
                                                    <span className="block text-center text-[9px] text-gray-400 mt-0.5">per plate</span>
                                                </div>
                                                <span className="text-gray-300 text-xs font-bold">=</span>
                                                {/* Live total */}
                                                <span className="text-sm font-black text-primary-700 w-24 text-right">
                                                    {formatCurrency((parseFloat(mt.numberOfPlates) || parseFloat(mt.numberOfMembers) || 0) * (parseFloat(mt.platePrice) || 0))}
                                                </span>
                                            </div>
                                        ) : (
                                            <div className="relative w-36 shrink-0">
                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs">₹</span>
                                                <input
                                                    type="number"
                                                    value={mt.manualAmount}
                                                    onChange={(e) => handleUpdateMealType(mt.id, 'manualAmount', e.target.value)}
                                                    className="w-full pl-7 pr-3 py-1.5 bg-white border border-gray-200 rounded-lg outline-none text-sm font-bold text-gray-800 focus:ring-2 focus:ring-primary-400 focus:border-primary-400 transition-all"
                                                    placeholder="0"
                                                />
                                            </div>
                                        )}
                                    </div>
                                ))}
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Transport Cost</label>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">₹</span>
                            <input
                                type="number"
                                value={formData.transportCost}
                                onChange={(e) => setFormData(p => ({ ...p, transportCost: e.target.value }))}
                                className="w-full pl-8 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Service Cost</label>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">₹</span>
                            <input
                                type="number"
                                value={formData.serviceCost}
                                onChange={(e) => setFormData(p => ({ ...p, serviceCost: e.target.value }))}
                                className="w-full pl-8 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Water Bottles Cost</label>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">₹</span>
                            <input
                                type="number"
                                value={formData.waterBottlesCost}
                                onChange={(e) => setFormData(p => ({ ...p, waterBottlesCost: e.target.value }))}
                                className="w-full pl-8 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Total Discount</label>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">₹</span>
                            <input
                                type="number"
                                value={formData.discount}
                                onChange={(e) => setFormData(p => ({ ...p, discount: e.target.value }))}
                                className="w-full pl-8 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none text-red-600"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">{isEditMode ? "Additional Payment" : "Advance Paid"}</label>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">₹</span>
                            <input
                                type="number"
                                value={formData.advancePaid}
                                onChange={(e) => setFormData(p => ({ ...p, advancePaid: e.target.value }))}
                                className="w-full pl-8 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none text-green-600 font-bold"
                            />
                        </div>
                    </div>
                </div>

                <div className="mt-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Payment Notes / Internal Remarks</label>
                    <textarea
                        value={formData.paymentNotes}
                        onChange={(e) => setFormData(p => ({ ...p, paymentNotes: e.target.value }))}
                        className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none min-h-[80px]"
                        placeholder="Add any specific notes about the payment or order..."
                    />
                </div>


                <div className="mt-8 p-8 bg-white rounded-3xl border border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-8 shadow-xl shadow-gray-100/50">
                    <div className="text-center md:text-left space-y-1">
                        <div className="text-[10px] text-gray-400 uppercase tracking-widest font-black">Total Bill Amount</div>
                        <div className="text-4xl font-black text-gray-800 tracking-tight">{formatCurrency(totals.total)}</div>
                    </div>
                    <div className="text-center md:border-x border-gray-50 py-4 md:py-0 space-y-1">
                        <div className="text-[10px] text-green-500 uppercase tracking-widest font-black">Total Received</div>
                        <div className="text-4xl font-black text-green-600 tracking-tight">
                            {formatCurrency(isEditMode ? originalAdvancePaid + (parseFloat(formData.advancePaid) || 0) : (parseFloat(formData.advancePaid) || 0))}
                        </div>
                    </div>
                    <div className="text-center md:text-right space-y-1">
                        <div className="text-[10px] text-orange-500 uppercase tracking-widest font-black">Balance Due</div>
                        <div className="text-4xl font-black text-orange-600 tracking-tight">{formatCurrency(totals.balance)}</div>
                    </div>
                </div>
            </div>

            <div className={`fixed bottom-0 left-0 ${sidebarCollapsed ? 'lg:left-[4.75rem]' : 'lg:left-64 xl:left-72'} right-0 p-4 bg-white border-t border-gray-200 shadow-2xl z-40 flex justify-between items-center sm:px-20 transition-all duration-300`}>
                <button
                    type="button"
                    onClick={() => router.back()}
                    className="px-6 h-11 inline-flex items-center justify-center border border-primary-500 text-primary-600 rounded-xl font-bold hover:bg-primary-50 hover:border-primary-600 active:scale-95 transition-all shadow-sm"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={loading}
                    className="px-10 h-11 inline-flex items-center justify-center bg-primary-600 text-white rounded-xl hover:bg-primary-700 font-bold shadow-lg hover:shadow-primary-300 transition-all gap-2 active:scale-95 disabled:opacity-50"
                >
                    {loading ? 'Saving...' : isEditMode ? 'Update Order' : 'Create Order'}
                </button>
            </div>

            {showQuickAddModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 animate-in zoom-in-95 duration-200">
                        <h3 className="text-2xl font-black text-gray-800 mb-6">Quick Add Menu Item</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Item Name</label>
                                <input
                                    type="text"
                                    value={quickAddFormData.name}
                                    onChange={e => setQuickAddFormData(p => ({ ...p, name: e.target.value }))}
                                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-primary-500"
                                    autoFocus
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Description (Optional)</label>
                                <textarea
                                    value={quickAddFormData.description}
                                    onChange={e => setQuickAddFormData(p => ({ ...p, description: e.target.value }))}
                                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-primary-500 min-h-[100px]"
                                />
                            </div>
                        </div>
                        <div className="flex gap-4 mt-8">
                            <button
                                type="button"
                                onClick={() => setShowQuickAddModal(false)}
                                className="flex-1 py-3 border border-primary-500 text-primary-600 rounded-xl font-bold hover:bg-primary-50 hover:border-primary-600 active:scale-95 transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleQuickAddSubmit}
                                className="flex-1 py-3 bg-primary-600 text-white rounded-xl font-bold hover:bg-primary-700 shadow-lg shadow-primary-200"
                            >
                                Add Item
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showAddCustomerForm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-8">
                        <h3 className="text-2xl font-black text-gray-800 mb-6">New Customer</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Name</label>
                                <input
                                    type="text"
                                    value={newCustomerForm.name}
                                    onChange={e => setNewCustomerForm(p => ({ ...p, name: e.target.value }))}
                                    className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Phone</label>
                                <input
                                    type="text"
                                    value={newCustomerForm.phone}
                                    onChange={e => setNewCustomerForm(p => ({ ...p, phone: e.target.value }))}
                                    className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-sm font-bold text-gray-700 mb-2">Address</label>
                                <textarea
                                    value={newCustomerForm.address}
                                    onChange={e => setNewCustomerForm(p => ({ ...p, address: e.target.value }))}
                                    className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg"
                                />
                            </div>
                        </div>
                        <div className="flex gap-4 mt-8">
                            <button type="button" onClick={() => setShowAddCustomerForm(false)} className="flex-1 py-3 border border-primary-500 text-primary-600 rounded-xl font-bold hover:bg-primary-50 transition-colors">Cancel</button>
                            <button
                                type="button"
                                onClick={async () => {
                                    if (!newCustomerForm.name) return toast.error('Name required')
                                    setIsSavingCustomer(true)
                                    try {
                                        const c = await Storage.saveCustomer(newCustomerForm)
                                        setCustomers(prev => [...prev, c])
                                        setFormData(prev => ({ ...prev, customerId: c.id }))
                                        setCustomerSearchTerm(c.name)
                                        setShowAddCustomerForm(false)
                                        toast.success('Customer added')
                                    } finally { setIsSavingCustomer(false) }
                                }}
                                disabled={isSavingCustomer}
                                className="flex-1 py-3 bg-primary-600 text-white rounded-xl font-bold"
                            >
                                {isSavingCustomer ? 'Saving...' : 'Add Customer'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {confirmModal.isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-8 animate-in zoom-in-95 duration-200">
                        <h3 className="text-xl font-black text-gray-800 mb-2">{confirmModal.title}</h3>
                        <p className="text-gray-500 text-sm mb-8">{confirmModal.message}</p>
                        <div className="flex gap-4">
                            <button
                                type="button"
                                onClick={() => setConfirmModal(p => ({ ...p, isOpen: false }))}
                                className="flex-1 py-3 border border-primary-500 text-primary-600 rounded-xl font-bold text-sm hover:bg-primary-50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={confirmModal.onConfirm}
                                className="flex-1 py-3 bg-red-500 text-white rounded-xl font-bold text-sm hover:bg-red-600 shadow-lg shadow-red-100"
                            >
                                Confirm
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </form>
    )
}
