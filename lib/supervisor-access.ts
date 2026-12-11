/**
 * Supervisor role: read-only access to order details and customer details. No money, ever.
 *
 * Enforced on the server (not just hidden in the app):
 *  - requireAuth() refuses every API call a supervisor makes except the read-only ones below
 *  - order responses are passed through redactFinancials() so prices/totals/payments never leave the server
 */

const SUPERVISOR_READ_ONLY_PATHS: RegExp[] = [
  /^\/api\/orders\/?$/,
  /^\/api\/orders\/[^/]+\/?$/,
  /^\/api\/customers\/?$/,
  /^\/api\/customers\/[^/]+\/?$/,
  /^\/api\/menu\/?$/,
]

// Own-account endpoints (profile + change own password); they only ever act on the logged-in user
const SUPERVISOR_SELF_PATHS: RegExp[] = [/^\/api\/auth\/me\/?$/, /^\/api\/auth\/change-password\/?$/]

export const isSupervisor = (role?: string | null) => (role || '').toLowerCase() === 'supervisor'

export function supervisorMayAccess(method: string, pathname: string): boolean {
  if (SUPERVISOR_SELF_PATHS.some((re) => re.test(pathname))) return true
  if (method.toUpperCase() !== 'GET') return false
  return SUPERVISOR_READ_ONLY_PATHS.some((re) => re.test(pathname))
}

// Any key holding money (order totals, session prices, stall costs, bills, payments, expenses)
const FINANCIAL_KEYS = new Set([
  'totalAmount', 'advancePaid', 'remainingAmount', 'transportCost', 'serviceCost', 'waterBottlesCost',
  'discount', 'bill', 'expenses', 'amount', 'platePrice', 'manualAmount', 'price', 'itemPrices',
  'cost', 'paidAmount', 'paymentHistory', 'pricePerPlate', 'pricingMethod', 'subtotal', 'grandTotal',
  'balance', 'payments', 'paymentStatus', 'paymentMethod',
])

/** Deep copy of `value` with every financial field removed. */
export function redactFinancials<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => redactFinancials(v)) as unknown as T
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FINANCIAL_KEYS.has(k)) continue
      out[k] = redactFinancials(v)
    }
    return out as T
  }
  return value
}
