/**
 * Safe user shape returned by the /api/users endpoints.
 * Never exposes passwordHash or mobilePinHash; only whether a mobile PIN is set.
 */

export const publicUserSelect = {
  id: true,
  username: true,
  email: true,
  role: true,
  isActive: true,
  mobilePinHash: true, // only used to derive hasMobilePin, stripped by toPublicUser
  createdAt: true,
  updatedAt: true,
} as const

export function toPublicUser<T extends { mobilePinHash: string | null }>(user: T) {
  const { mobilePinHash, ...rest } = user
  return { ...rest, hasMobilePin: !!mobilePinHash }
}
