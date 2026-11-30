import { createAnalyticsRecorder } from './analytics.ts'
import { connectWithinLimit, createPortalSession } from './portal.ts'
import { loadScript } from './script.ts'
import { createLocalStorageStore } from './storage.ts'
import type { AnalyticsEvent, PlatformAdapter } from './types.ts'

export const POKI_SDK_URL = 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js'

/** The part of the Poki SDK v2 the game uses. */
export interface PokiSdk {
  init(): Promise<unknown>
  gameLoadingFinished(): void
  gameplayStart(): void
  gameplayStop(): void
  rewardedBreak(onStart: () => void): Promise<boolean>
  measure(category: string, what: string, action: string): void
}

declare global {
  interface Window {
    PokiSDK?: PokiSdk
  }
}

export async function loadPokiSdk(): Promise<PokiSdk> {
  await loadScript(POKI_SDK_URL)
  if (!window.PokiSDK) throw new Error('The Poki SDK script did not define PokiSDK')
  return window.PokiSDK
}

type Measurement = [category: string, what: string, action: string]

/** Spec S7.1 and docs/plan/API.md. Poki measures ads itself and daily runs are covered by `route_completed` or `game_completed`. */
function pokiMeasurement(event: AnalyticsEvent): Measurement | null {
  switch (event.name) {
    case 'route_started':
      return [event.mode, event.cityId, event.resumed ? 'resume' : 'start']
    case 'route_completed':
      return [event.mode, event.cityId, 'complete']
    case 'question_resolved':
      return [`${event.mode}-stop`, String(event.index), event.outcome]
    case 'route_left':
      return [`${event.mode}-stop`, String(event.index), `left-${event.reason}`]
    case 'lifeline_used':
      return ['lifeline', event.lifeline, 'used']
    case 'postcard_unlocked':
      return ['postcard', event.cityId, 'unlocked']
    case 'game_started':
      return ['game', event.mode, event.resumed ? 'resume' : 'start']
    case 'game_completed':
      return ['game', event.mode, 'complete']
    case 'game_left':
      return [`${event.mode}-stop`, String(event.index), `left-${event.reason}`]
    case 'stamp_earned':
      return ['stamp', event.cityId, event.stamp]
    case 'level_unlocked':
      return ['level', event.level, 'unlocked']
    case 'rewarded_ad_outcome':
    case 'daily_completed':
      return null
  }
}

export interface PokiAdapterOptions {
  /** `import.meta.env.DEV`. */
  development: boolean
  openStorage: () => Storage
  /** Injects the SDK script; called from `init()` only. */
  loadSdk: () => Promise<PokiSdk>
}

export function createPokiAdapter({ development, openStorage, loadSdk }: PokiAdapterOptions): PlatformAdapter {
  const analytics = createAnalyticsRecorder(development)
  const session = createPortalSession<PokiSdk>()
  let adsOffered = false
  let loadingFinishedSent = false

  return {
    name: 'poki',
    store: createLocalStorageStore(openStorage),
    async init() {
      const connection = await connectWithinLimit(async (expired) => {
        let sdk: PokiSdk
        try {
          sdk = await loadSdk()
        } catch {
          // A blocked SDK is expected (ad blockers): the game runs without the portal.
          return null
        }
        if (expired()) return null
        try {
          await sdk.init()
          return { sdk, adsOffered: true }
        } catch {
          // Poki asks games to continue after a failed init; the SDK still takes signals, only ads are off.
          return { sdk, adsOffered: false }
        }
      })
      if (!connection) return
      adsOffered = connection.adsOffered
      session.connect(connection.sdk, connection.sdk)
    },
    loadingStarted() {},
    loadingFinished() {
      if (loadingFinishedSent) return
      session.whenIdle((sdk) => {
        sdk.gameLoadingFinished()
        loadingFinishedSent = true
      })
    },
    gameplayStart: session.gameplayStart,
    gameplayStop: session.gameplayStop,
    rewardedAdsOffered: () => adsOffered,
    requestRewardedAd(request) {
      session.requestRewardedAd(request, adsOffered, (sdk, spot) => {
        let started = false
        let rewardedBreak: Promise<boolean>
        try {
          rewardedBreak = sdk.rewardedBreak(() => {
            started = true
            spot.started()
          })
        } catch {
          // Without this result the spot would stay open and block every later gameplay signal.
          spot.finished('unavailable')
          return
        }
        rewardedBreak.then(
          (rewarded) => spot.finished(rewarded ? 'completed' : started ? 'cancelled' : 'unavailable'),
          () => spot.finished('unavailable'),
        )
      })
    },
    track(event) {
      analytics.record(event)
      const measurement = pokiMeasurement(event)
      if (measurement) session.whenIdle((sdk) => sdk.measure(...measurement))
    },
    recordedEvents: analytics.recordedEvents,
    portalAudioMuted: () => false,
    onPortalAudioMutedChange() {},
  }
}
