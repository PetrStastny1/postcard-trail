import type { KeyValueStore } from '../../platform/types.ts'

/**
 * The highest section version this build reads; each section key carries its own `{ version, data }`, where the version
 * is that of the section's format. A section is written with the version its format got last (`SectionStore`), so a
 * section whose format did not change stays readable by the build that introduced it.
 */
export const schemaVersion = 2

/**
 * `usable` is a section of the current version, `newer` one written by a newer build that must stay untouched,
 * `damaged` covers a missing, unparsable or unversioned value that falls back to the default and may be overwritten.
 */
export type DecodedSection = { status: 'usable'; data: unknown } | { status: 'newer' } | { status: 'damaged' }

export function encodeSection(data: unknown, version: number): string {
  return JSON.stringify({ version, data })
}

export function decodeSection(stored: string | null): DecodedSection {
  if (stored === null) return { status: 'damaged' }
  let parsed: unknown
  try {
    parsed = JSON.parse(stored)
  } catch {
    // Unparsable JSON is damaged data, which the section replaces with its default.
    return { status: 'damaged' }
  }
  if (typeof parsed !== 'object' || parsed === null || !('version' in parsed)) return { status: 'damaged' }
  const { version } = parsed
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return { status: 'damaged' }
  if (version > schemaVersion) return { status: 'newer' }
  return { status: 'usable', data: 'data' in parsed ? parsed.data : undefined }
}

/**
 * Versioned sections of one tab over a `KeyValueStore`. It never throws on storage failures: a section whose store
 * call failed, or that a newer build wrote, is kept in memory for the rest of the session and never written to the
 * store, and the unavailable-storage notice is offered once.
 */
export class SectionStore {
  readonly #store: KeyValueStore
  /** The format version of the sections whose format is not version 1. */
  readonly #formatVersions: Readonly<Record<string, number>>
  /** Last value read from or written for each section, used once the section is memory-only. */
  readonly #memory = new Map<string, string | null>()
  /** Why each section is memory-only: its store call threw, or a newer build wrote it. */
  readonly #memoryOnlyKeys = new Map<string, 'failed' | 'newer'>()
  #notice: 'none' | 'pending' | 'taken' = 'none'

  constructor(store: KeyValueStore, formatVersions: Readonly<Record<string, number>>) {
    this.#store = store
    this.#formatVersions = formatVersions
  }

  /** The data of a usable section, `undefined` when the section falls back to its default. */
  read(key: string): unknown {
    if (!this.#memoryOnlyKeys.has(key)) {
      try {
        const stored = this.#store.read(key)
        const section = decodeSection(stored)
        if (section.status !== 'newer') {
          this.#memory.set(key, stored)
          return section.status === 'usable' ? section.data : undefined
        }
        this.#keepInMemory(key, 'newer')
      } catch {
        // An unavailable store is expected (private mode, blocked storage); the session continues in memory.
        this.#keepInMemory(key, 'failed')
      }
    }
    const remembered = decodeSection(this.#memory.get(key) ?? null)
    return remembered.status === 'usable' ? remembered.data : undefined
  }

  write(key: string, data: unknown): void {
    // Reading first finds a section saved by a newer build, which must not be overwritten.
    this.read(key)
    const encoded = encodeSection(data, this.#formatVersions[key] ?? 1)
    this.#memory.set(key, encoded)
    if (this.#memoryOnlyKeys.has(key)) return
    try {
      this.#store.write(key, encoded)
    } catch {
      // A failed write (quota, blocked storage) keeps the section in memory, so the session reads its own data back.
      this.#keepInMemory(key, 'failed')
    }
  }

  /** The section's store call failed in this session, so what it holds may not have reached the store. */
  failed(key: string): boolean {
    return this.#memoryOnlyKeys.get(key) === 'failed'
  }

  /**
   * From now on the section is read and written only in this session's memory, as after a failed store call. It is read
   * first, so the session keeps what the store holds.
   */
  detach(key: string): void {
    if (this.#memoryOnlyKeys.has(key)) return
    this.read(key)
    if (!this.#memoryOnlyKeys.has(key)) this.#keepInMemory(key, 'failed')
  }

  /** `true` exactly once per session after the store failed or a newer section was found. */
  takeUnavailableNotice(): boolean {
    if (this.#notice !== 'pending') return false
    this.#notice = 'taken'
    return true
  }

  #keepInMemory(key: string, reason: 'failed' | 'newer'): void {
    this.#memoryOnlyKeys.set(key, reason)
    if (this.#notice === 'none') this.#notice = 'pending'
  }
}
