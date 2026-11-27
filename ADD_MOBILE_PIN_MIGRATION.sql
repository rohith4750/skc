-- =====================================================
-- MOBILE PIN LOGIN MIGRATION
-- Mobile app signs in with a 6-digit PIN ONLY (no username/password).
-- Adds what POST /api/auth/pin-login and the optional "mobilePin"
-- field on POST/PUT /api/users need.
--
-- Safe to run more than once (IF NOT EXISTS) and does not touch
-- existing data: every existing user simply has no PIN until an
-- admin sets one.
-- =====================================================

-- HMAC of the PIN (not the PIN itself). UNIQUE because the PIN alone identifies the user.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mobilePinHash" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "users_mobilePinHash_key" ON "users"("mobilePinHash");

-- Throttle table for PIN guessing (per IP and global)
CREATE TABLE IF NOT EXISTS "pin_login_attempts" (
    "id" TEXT NOT NULL,
    "ipAddress" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pin_login_attempts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "pin_login_attempts_ipAddress_createdAt_idx" ON "pin_login_attempts"("ipAddress", "createdAt");
CREATE INDEX IF NOT EXISTS "pin_login_attempts_createdAt_idx" ON "pin_login_attempts"("createdAt");

-- =====================================================
-- INSTRUCTIONS:
-- 1. Run this script on each database (local, then Neon production)
--    BEFORE deploying the code that reads these columns.
-- 2. Then run `npx prisma generate` (done automatically by `npm run build`).
-- 3. PINs are keyed with PIN_SECRET (falls back to JWT_SECRET). Changing that
--    secret later invalidates every stored PIN.
-- =====================================================
