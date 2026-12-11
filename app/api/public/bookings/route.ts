import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { publishNotification } from '@/lib/notifications'
import { sendOrderCreatedAlert } from '@/lib/email-alerts'
import { isEmail, isNonEmptyString } from '@/lib/validation'

/**
 * Public booking endpoint used by the customer website (skconline.in/booking).
 *
 * No customer login: the customer picks a package + dishes and leaves contact
 * details. We save it as a `pending` order (orderSource CUSTOMER) with a zero
 * amount, so it shows up in the Order Hub for staff to call, price and confirm.
 * The bill is created later by the normal order-update flow once a price is set.
 */

const ALLOWED_ORIGINS = new Set([
  'https://www.skconline.in',
  'https://skconline.in',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
])

const PACKAGES = ['Standard', 'Traditional', 'Economic'] as const
const MEAL_TIMES = ['Breakfast', 'Lunch', 'Dinner', 'Evening Snacks'] as const
const EVENT_TYPES = [
  'Wedding',
  'Engagement',
  'Reception',
  'Housewarming',
  'Birthday',
  'Upanayanam',
  'Puja / Vratham',
  'Corporate Event',
  'Get-together',
  'Other',
] as const

const MAX_BOOKINGS_PER_PHONE_PER_DAY = 3
// Global circuit breaker: the website never gets near this, a spam script using many phone numbers will
const MAX_ONLINE_BOOKINGS_PER_HOUR = 30
const MAX_DISHES = 150
const MAX_SELECTION_GROUPS = 30

const corsHeaders = (origin: string | null): Record<string, string> | null => {
  if (!origin || !ALLOWED_ORIGINS.has(origin)) return null
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

const reply = (body: unknown, status: number, headers: Record<string, string> | null) =>
  NextResponse.json(body, { status, headers: headers ?? undefined })

/** Trimmed string capped at `max` chars, or '' */
const clean = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : ''

/** Indian mobile: keep digits, drop a leading 91 / 0, expect 10 digits starting 6-9 */
const normalizePhone = (value: unknown): string | null => {
  if (typeof value !== 'string') return null
  let digits = value.replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2)
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1)
  return /^[6-9]\d{9}$/.test(digits) ? digits : null
}

/** Letters only, lower-case — so "Gutthi Vankaaya Curry" matches "gutthi vankaaya  curry" */
const dishKey = (name: string) => name.toLowerCase().replace(/[^a-z]/g, '')

const parseEventDate = (value: unknown): Date | null => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime())) return null

  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  const maxDate = new Date(today)
  maxDate.setUTCFullYear(maxDate.getUTCFullYear() + 2)
  if (date < today || date > maxDate) return null
  return date
}

export async function OPTIONS(req: NextRequest) {
  const headers = corsHeaders(req.headers.get('origin'))
  if (!headers) return new NextResponse(null, { status: 403 })
  return new NextResponse(null, { status: 204, headers })
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin')
  const headers = corsHeaders(origin)
  // Browsers always send Origin on cross-site POSTs; refuse unknown sites and requests with no Origin at all
  // (the booking form only ever runs in a browser on the allowed sites)
  if (!headers) return reply({ error: 'Origin not allowed' }, 403, null)

  let body: any
  try {
    body = await req.json()
  } catch {
    return reply({ error: 'Invalid request body' }, 400, headers)
  }
  if (!body || typeof body !== 'object') return reply({ error: 'Invalid request body' }, 400, headers)

  // Honeypot: real users never see or fill this field
  if (isNonEmptyString(body.website)) {
    return reply({ success: true, bookingNumber: null }, 201, headers)
  }

  // ---------- Validate ----------
  const name = clean(body.name, 80)
  const phone = normalizePhone(body.phone)
  const email = clean(body.email, 120)
  const eventType = clean(body.eventType, 40)
  const mealTime = clean(body.mealTime, 30)
  const menuPackage = clean(body.menuPackage, 30)
  const venue = clean(body.venue, 300)
  const city = clean(body.city, 60) || 'Hyderabad'
  const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 1000) : ''
  const guests = Number(body.guests)
  const eventDate = parseEventDate(body.eventDate)
  const dishes: string[] = Array.isArray(body.dishes)
    ? Array.from(new Set(body.dishes.map((d: unknown) => clean(d, 80)).filter(Boolean))).slice(0, MAX_DISHES) as string[]
    : []

  // Dishes grouped by course ("Sweets" -> [...]) so staff see the menu the way it was chosen
  const selections: { category: string; items: string[] }[] = Array.isArray(body.selections)
    ? body.selections
        .slice(0, MAX_SELECTION_GROUPS)
        .map((g: any) => ({
          category: clean(g?.category, 60),
          items: Array.isArray(g?.items)
            ? (g.items.map((i: unknown) => clean(i, 80)).filter(Boolean).slice(0, 40) as string[])
            : [],
        }))
        .filter((g: { category: string; items: string[] }) => g.category && g.items.length)
    : []

  const errors: Record<string, string> = {}
  if (name.length < 2) errors.name = 'Please enter your name'
  if (!phone) errors.phone = 'Please enter a valid 10-digit mobile number'
  if (email && !isEmail(email)) errors.email = 'Please enter a valid email'
  if (!eventDate) errors.eventDate = 'Please choose a date from today onwards'
  if (!Number.isInteger(guests) || guests < 10 || guests > 10000) errors.guests = 'Guests must be between 10 and 10,000'
  if (!(EVENT_TYPES as readonly string[]).includes(eventType)) errors.eventType = 'Please choose the occasion'
  if (!(MEAL_TIMES as readonly string[]).includes(mealTime)) errors.mealTime = 'Please choose a meal time'
  if (!(PACKAGES as readonly string[]).includes(menuPackage)) errors.menuPackage = 'Please choose a menu package'
  if (venue.length < 3) errors.venue = 'Please enter the venue or area'

  if (Object.keys(errors).length > 0) {
    return reply({ error: 'Please check the highlighted fields', fields: errors }, 400, headers)
  }

  try {
    // ---------- Basic abuse protection ----------
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const recent = await prisma.order.count({
      where: { customerContactPhone: phone!, orderSource: 'CUSTOMER', createdAt: { gte: since } },
    })
    if (recent >= MAX_BOOKINGS_PER_PHONE_PER_DAY) {
      return reply(
        { error: 'We have already received your booking requests today. Our team will call you shortly.' },
        429,
        headers,
      )
    }

    const lastHour = new Date(Date.now() - 60 * 60 * 1000)
    const hourly = await prisma.order.count({
      where: { orderSource: 'CUSTOMER', sourceDomain: 'skconline.in', createdAt: { gte: lastHour } },
    })
    if (hourly >= MAX_ONLINE_BOOKINGS_PER_HOUR) {
      return reply({ error: 'We are receiving a lot of requests right now. Please call us to book.' }, 429, headers)
    }

    // ---------- Match dishes to menu items ----------
    const menuItems = dishes.length
      ? await prisma.menuItem.findMany({ where: { isActive: true }, select: { id: true, name: true } })
      : []
    const byKey = new Map<string, string>()
    menuItems.forEach((m) => {
      const k = dishKey(m.name)
      if (k && !byKey.has(k)) byKey.set(k, m.id)
    })
    const matchedIds = new Set<string>()
    const unmatched: string[] = []
    dishes.forEach((d) => {
      const id = byKey.get(dishKey(d))
      if (id) matchedIds.add(id)
      else unmatched.push(d)
    })

    const sessionKey = `session_${mealTime.split(' ')[0].toUpperCase()}_web`
    const isoDate = eventDate!.toISOString().split('T')[0]

    // Readable menu for staff, grouped by course
    const menuLines = selections.length
      ? selections.map((g) => `• ${g.category}: ${g.items.join(', ')}`)
      : dishes.length
        ? [`• Dishes: ${dishes.join(', ')}`]
        : []
    const staffNote = [
      'Online booking request: call the customer to confirm menu and price.',
      menuLines.length ? `\nMenu chosen (${menuPackage}):\n${menuLines.join('\n')}` : '',
      unmatched.length ? `\nNot in admin menu items (add manually): ${unmatched.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('\n')

    const order = await prisma.$transaction(async (tx) => {
      // Re-use the customer record if this phone number has booked before
      const existing = await tx.customer.findFirst({
        where: { phone: { contains: phone! } },
        orderBy: { createdAt: 'desc' },
      })
      const customer =
        existing ??
        (await tx.customer.create({
          data: {
            name,
            phone: phone!,
            email: email || '',
            address: [venue, city].filter(Boolean).join(', '),
            message: 'Booked online via skconline.in',
          },
        }))

      return tx.order.create({
        data: {
          customerId: customer.id,
          orderType: 'EVENT',
          orderSource: 'CUSTOMER',
          status: 'pending',
          sourceDomain: 'skconline.in',
          eventName: `${eventType} — ${name}`,
          eventType,
          eventDate: eventDate!,
          timeSlot: mealTime,
          venue,
          venueAddress: venue,
          city,
          menuPackage,
          numberOfMembers: guests,
          specialRequests: notes || null,
          internalNote: staffNote,
          customerContactName: name,
          customerContactPhone: phone!,
          customerContactEmail: email || null,
          totalAmount: 0,
          advancePaid: 0,
          remainingAmount: 0,
          // Same session shape the admin order form uses, so the Order Hub groups dishes correctly
          mealTypeAmounts: {
            [sessionKey]: { menuType: mealTime, date: isoDate, numberOfMembers: guests, amount: 0 },
          },
          events: {
            [sessionKey]: { menuType: mealTime, date: isoDate, numberOfMembers: guests, amount: 0 },
          },
          items: {
            create: Array.from(matchedIds).map((menuItemId) => ({
              menuItemId,
              quantity: 1,
              mealType: sessionKey,
            })),
          },
        },
        select: { id: true, serialNumber: true },
      })
    })

    publishNotification({
      type: 'orders',
      title: 'New online booking',
      message: `${name} · ${eventType} · ${guests} guests · ${isoDate}`,
      entityId: order.id,
      severity: 'info',
    })
    sendOrderCreatedAlert(order.id).catch((error) => {
      console.error('Failed to send online booking alert:', error)
    })

    return reply(
      { success: true, bookingNumber: `SKC-${order.serialNumber}` },
      201,
      headers,
    )
  } catch (error) {
    console.error('Error creating online booking:', error)
    return reply({ error: 'Could not save your booking. Please call us instead.' }, 500, headers)
  }
}
