import { timingSafeEqual } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { checkTomorrowOrders } from '@/lib/email-alerts'

/**
 * Cron job endpoint to check for tomorrow's orders and send email alerts
 * 
 * This should be called daily (preferably in the evening)
 * You can use:
 * 1. Vercel Cron Jobs (vercel.json)
 * 2. External cron service (cron-job.org, EasyCron)
 * 3. GitHub Actions scheduled workflow
 */
export async function GET(request: NextRequest) {
  try {
    // Vercel Cron sends `Authorization: Bearer $CRON_SECRET` automatically when CRON_SECRET is set.
    // The User-Agent header is NOT proof of anything (anyone can spoof it), so it is not accepted.
    const authHeader = request.headers.get('authorization') || ''
    const cronSecret = process.env.CRON_SECRET

    const expected = cronSecret ? `Bearer ${cronSecret}` : ''
    const isAuthorized =
      !!cronSecret &&
      authHeader.length === expected.length &&
      timingSafeEqual(Buffer.from(authHeader), Buffer.from(expected))

    if (!isAuthorized) {
      console.warn('[Cron] Unauthorized access attempt')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    console.log('[Cron] Checking tomorrow\'s orders...')
    
    await checkTomorrowOrders()
    
    return NextResponse.json({ 
      success: true, 
      message: 'Tomorrow orders check completed',
      timestamp: new Date().toISOString()
    })
  } catch (error: any) {
    console.error('[Cron] Error checking tomorrow orders:', error)
    return NextResponse.json(
      { error: 'Failed to check tomorrow orders' },
      { status: 500 }
    )
  }
}
