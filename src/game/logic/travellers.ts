/**
 * The travellers the player can choose as the avatar; each has its poster and its five clips in
 * `public/avatars/<id>/clips/`. The photographer is the default.
 */
export const travellers = ['fotografka', 'pilotka', 'batuzkar', 'profesor', 'dama-satek', 'cestovatel', 'strib-dama', 'trpaslik'] as const

export type TravellerId = (typeof travellers)[number]

export const defaultTraveller: TravellerId = 'fotografka'

export function isTraveller(value: unknown): value is TravellerId {
  return typeof value === 'string' && (travellers as readonly string[]).includes(value)
}
