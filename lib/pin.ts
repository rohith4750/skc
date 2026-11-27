import { createHmac } from 'crypto'

/**
 * Keyed digest of a mobile PIN, stored in users.mobilePinHash (unique).
 *
 * PIN-only login needs to find the user from the PIN, so it can't be a per-user salted
 * hash. HMAC with a server-side secret gives a deterministic, indexable value that can't be
 * brute-forced from a leaked database alone. Rotating the secret invalidates all PINs.
 */
export function pinDigest(pin: string): string {
  const secret = process.env.PIN_SECRET || process.env.JWT_SECRET
  if (!secret || secret.length < 16) {
    throw new Error('PIN_SECRET (or JWT_SECRET) must be set and at least 16 characters')
  }
  return createHmac('sha256', secret).update(`mobile-pin:${pin}`).digest('hex')
}
