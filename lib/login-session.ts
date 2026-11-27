/**
 * Shared helpers for login endpoints that end in a full session
 * (access token + refresh token + cookies + permissions).
 *
 * NOTE: app/api/auth/login/route.ts still carries its own copy of this logic.
 * Keep the two in sync (or switch login/route.ts over to these helpers).
 */

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { createAccessToken, createRefreshToken } from '@/lib/jwt'
import { menuData } from '@/constants/menu'

const REFRESH_COOKIE_NAME = 'refreshToken'
const REFRESH_DAYS = 7
const REFRESH_DAYS_REMEMBER = 30

/** Parse user agent to get device info */
export function parseUserAgent(userAgent: string | null) {
  if (!userAgent) return { device: 'Unknown', browser: 'Unknown', os: 'Unknown' }

  // Detect device type
  let device = 'Desktop'
  if (/Mobile|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent)) {
    if (/iPad|Tablet/i.test(userAgent)) {
      device = 'Tablet'
    } else {
      device = 'Mobile'
    }
  }

  // Detect browser
  let browser = 'Unknown'
  if (userAgent.includes('Firefox')) browser = 'Firefox'
  else if (userAgent.includes('Edg')) browser = 'Edge'
  else if (userAgent.includes('Chrome')) browser = 'Chrome'
  else if (userAgent.includes('Safari')) browser = 'Safari'
  else if (userAgent.includes('Opera') || userAgent.includes('OPR')) browser = 'Opera'
  else if (userAgent.includes('MSIE') || userAgent.includes('Trident')) browser = 'Internet Explorer'

  // Detect OS
  let os = 'Unknown'
  if (userAgent.includes('Windows NT 10')) os = 'Windows 10/11'
  else if (userAgent.includes('Windows')) os = 'Windows'
  else if (userAgent.includes('Mac OS X')) os = 'macOS'
  else if (userAgent.includes('Android')) os = 'Android'
  else if (userAgent.includes('iPhone') || userAgent.includes('iPad')) os = 'iOS'
  else if (userAgent.includes('Linux')) os = 'Linux'

  return { device, browser, os }
}

interface SessionUser {
  id: string
  username: string
  email: string
  role: string | null
  permissions: string[] | null
}

/** Role permissions (DB override, else built-in defaults) merged with per-user permissions. */
async function resolvePermissions(role: string, userPermissions: string[]): Promise<string[]> {
  const rolePermissionsRec = await prisma.rolePermission.findUnique({
    where: { role: role as any },
  })

  let permissionsList: string[] = []
  if (rolePermissionsRec) {
    permissionsList = rolePermissionsRec.permissions
  } else if (role === 'super_admin') {
    permissionsList = menuData.map((m: any) => m.route)
  } else if (role === 'admin') {
    permissionsList = menuData
      .filter((m: any) => !['/expenses', '/expenses/store-calculator', '/workforce/outstanding', '/workforce', '/analytics', '/audit-logs', '/enquiries', '/stock', '/inventory'].includes(m.route))
      .map((m: any) => m.route)
  } else if (role === 'transport_admin') {
    permissionsList = ['/', '/alerts', '/admin/delivery-map', '/users', '/profile']
  } else if (role === 'transport') {
    permissionsList = ['/', '/admin/delivery-map', '/profile']
  } else if (role === 'chef' || role === 'supervisor') {
    permissionsList = ['/', '/reports/prep-list', '/profile']
  }

  return Array.from(new Set([...permissionsList, ...userPermissions]))
}

/**
 * Build the login success response: same JSON shape and cookies as
 * POST /api/auth/login (user, permissions, accessToken, refreshToken).
 */
export async function createSessionResponse(user: SessionUser, rememberMe: boolean) {
  const role = (user.role || 'admin') as string
  const permissions = await resolvePermissions(role, user.permissions || [])

  const accessToken = await createAccessToken({
    userId: user.id,
    username: user.username,
    role,
  })
  const refreshToken = await createRefreshToken(user.id, rememberMe)
  const maxAgeDays = rememberMe ? REFRESH_DAYS_REMEMBER : REFRESH_DAYS
  const maxAgeSeconds = maxAgeDays * 24 * 60 * 60

  const response = NextResponse.json({
    success: true,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role,
    },
    permissions,
    accessToken,
    refreshToken,
  })

  response.cookies.set('accessToken', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 2.5 * 60 * 60, // 2.5 hours
    path: '/',
  })

  response.cookies.set(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: maxAgeSeconds,
    path: '/',
  })

  return response
}
