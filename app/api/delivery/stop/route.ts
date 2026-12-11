import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/require-auth'

export async function POST(req: NextRequest) {
  try {
    const { workforceId, token } = await req.json()

    if (!workforceId && !token) {
      return NextResponse.json({ error: 'Missing workforceId or token' }, { status: 400 })
    }

    // Admin-side stop (by workforceId) needs a login; the driver-side stop is authorised by the tracking token
    if (!token) {
      const auth = await requireAuth(req)
      if (auth.response) return auth.response
    }

    if (token) {
      // End session using the tracking token (from driver side)
      await (prisma as any).workforce.update({
        where: { trackingToken: token },
        data: { isTrackingActive: false }
      })
    } else {
      // End session using workforceId (from admin side)
      await (prisma as any).workforce.update({
        where: { id: workforceId },
        data: { isTrackingActive: false }
      })
    }

    // Also clear existing locations if you want a clean slate (optional)
    // To keep breadcrumbs of current session but stop future ones, we just update the flag.

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Stop Tracking API Error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
