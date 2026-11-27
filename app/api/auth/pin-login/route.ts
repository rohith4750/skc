import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { isMobilePin } from '@/lib/validation'
import { pinDigest } from '@/lib/pin'
import { publishNotification } from '@/lib/notifications'
import { parseUserAgent, createSessionResponse } from '@/lib/login-session'

/**
 * POST /api/auth/pin-login
 * Body: { pin, rememberMe? }      pin = the 6-digit PIN an admin set for the user
 *
 * PIN-only login for the mobile app: the PIN identifies the user (PINs are unique).
 * Returns the same payload as POST /api/auth/login.
 *
 * Because there is no username to narrow guesses, throttling is per IP and global:
 * every attempt is recorded BEFORE the PIN is checked (so parallel guesses can't beat the
 * limit) and removed again on success. Failures therefore count for WINDOW_MS.
 */

const WINDOW_MS = 15 * 60 * 1000
const MAX_FAILURES_PER_IP = 5
const MAX_FAILURES_GLOBAL = 30

function throttledResponse(retryAfterSeconds: number) {
  const minutes = Math.ceil(retryAfterSeconds / 60)
  return NextResponse.json(
    {
      error: `Too many incorrect PIN attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
      retryAfterSeconds,
    },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } }
  )
}

export async function POST(request: NextRequest) {
  const userAgent = request.headers.get('user-agent')
  const forwardedFor = request.headers.get('x-forwarded-for')
  const realIp = request.headers.get('x-real-ip')
  const ipAddress = forwardedFor?.split(',')[0]?.trim() || realIp || 'Unknown'
  const { device, browser, os } = parseUserAgent(userAgent)

  try {
    const { pin, rememberMe } = await request.json()

    if (!isMobilePin(pin)) {
      return NextResponse.json({ error: 'A 6-digit PIN is required' }, { status: 400 })
    }

    const since = new Date(Date.now() - WINDOW_MS)

    // Record this attempt first, then count (including concurrent ones)
    const attempt = await prisma.pinLoginAttempt.create({ data: { ipAddress } })
    const [ipCount, globalCount] = await Promise.all([
      prisma.pinLoginAttempt.count({ where: { ipAddress, createdAt: { gte: since } } }),
      prisma.pinLoginAttempt.count({ where: { createdAt: { gte: since } } }),
    ])

    const ipExceeded = ipCount > MAX_FAILURES_PER_IP
    const globalExceeded = globalCount > MAX_FAILURES_GLOBAL
    if (ipExceeded || globalExceeded) {
      // Don't let refused requests extend the lock
      await prisma.pinLoginAttempt.delete({ where: { id: attempt.id } }).catch(() => {})
      const oldest = await prisma.pinLoginAttempt.findFirst({
        where: { createdAt: { gte: since }, ...(ipExceeded ? { ipAddress } : {}) },
        orderBy: { createdAt: 'asc' },
        select: { createdAt: true },
      })
      const unlockAt = (oldest?.createdAt.getTime() ?? Date.now()) + WINDOW_MS
      if (globalExceeded) console.warn('PIN login: global failure limit reached, possible PIN guessing')
      return throttledResponse(Math.max(1, Math.ceil((unlockAt - Date.now()) / 1000)))
    }

    const user = await prisma.user.findFirst({
      where: { mobilePinHash: pinDigest(pin), isActive: true },
    })

    if (!user) {
      // The recorded attempt stays and counts as a failure. Prune old rows now and then.
      prisma.pinLoginAttempt
        .deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } })
        .catch(() => {})
      return NextResponse.json({ error: 'Incorrect PIN' }, { status: 401 })
    }

    // Success: this attempt doesn't count against the limits
    await prisma.pinLoginAttempt.delete({ where: { id: attempt.id } }).catch(() => {})

    try {
      await (prisma as any).loginAuditLog.create({
        data: {
          userId: user.id,
          username: user.username,
          ipAddress,
          userAgent,
          device,
          browser,
          os,
          success: true,
        },
      })
    } catch {
      // Ignore if the audit table doesn't exist yet
    }

    publishNotification({
      type: 'auth',
      title: 'User login',
      message: `${user.username} logged in with PIN from ${device} (${browser} on ${os})`,
      entityId: user.id,
      severity: 'info',
    })

    return await createSessionResponse(user, !!rememberMe)
  } catch (error: any) {
    console.error('PIN login error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
