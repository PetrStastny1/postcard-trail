import { createAnalyticsRecorder } from './analytics.ts'
import { connectWithinLimit, createPortalSession } from './portal.ts'
import { loadScript } from './script.ts'
import { createLocalStorageStore } from './storage.ts'
import type { AnalyticsEvent, KeyValueStore, PlatformAdapter } from './types.ts'

export const CRAZYGAMES_SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'

export interface CrazyGamesAdError {
  code: string
  message?: string
}

export interface CrazyGamesSettings {
  muteAudio: boolean
  disableChat: boolean
}

/** The SDK v3 data module: synchronous, kept per CrazyGames account (or per browser for guests). */
export interface CrazyGamesDataModule {
  /** Throws `{ code: 'dataModuleDisabled' }` until the submission selects Progress Save. */
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/** The part of the CrazyGames SDK v3 the game uses. */
export interface CrazyGamesSdk {
  init(): Promise<unknown>
  /** In `disabled` every other call throws. */
  readonly environment: 'local' | 'crazygames' | 'disabled'
  readonly game: {
    loadingStart(): void
    loadingStop(): void
    gameplayStart(): void
    gameplayStop(): void
    /** A moment of joy: CrazyGames celebrates it on the portal. To be called rarely, on a real achievement. */
    happytime(): void
    /** Read after `init()` resolves; in the `local` environment `?muteAudio=true` forces the value. */
    readonly settings: CrazyGamesSettings
    /** Called on every settings change, also when only `disableChat` changes. */
    addSettingsChangeListener(listener: (settings: CrazyGamesSettings) => void): void
  }
  readonly data: CrazyGamesDataModule
  readonly ad: {
    requestAd(
      type: 'rewarded',
      callbacks: { adStarted(): void; adFinished(): void; adError(error: CrazyGamesAdError): void },
    ): void
  }
}

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSdk }
  }
}

export async function loadCrazyGamesSdk(): Promise<CrazyGamesSdk> {
  await loadScript(CRAZYGAMES_SDK_URL)
  const sdk = window.CrazyGames?.SDK
  if (!sdk) throw new Error('The CrazyGames SDK script did not define CrazyGames.SDK')
  return sdk
}

/** Basic Launch runs without ads; Full Launch offers the rewarded skip. */
export type CrazyGamesLaunch = 'basic' | 'full'

const DATA_KEY_PREFIX = 'postcard-trail:'

/**
 * The results worth a happytime: a level game with all three stars, a daily challenge with every answer right. The
 * adapter reads them from the events the game tracks, so the contract with the game needs no call of its own.
 */
export function isHappyMoment(event: AnalyticsEvent): boolean {
  if (event.name !== 'game_completed') return false
  return event.mode === 'daily' ? event.correct === 5 : event.stars === 3
}

/**
 * The data module once it answers a read. Without Progress Save it throws `dataModuleDisabled`; any failing read
 * leaves the saves in localStorage, because the save layer cannot use a module that does not answer.
 */
function dataModuleStore(data: CrazyGamesDataModule): KeyValueStore | null {
  try {
    data.getItem(DATA_KEY_PREFIX + 'settings')
  } catch {
    return null
  }
  return {
    read: (key) => data.getItem(DATA_KEY_PREFIX + key),
    write: (key, value) => data.setItem(DATA_KEY_PREFIX + key, value),
  }
}

export interface CrazyGamesAdapterOptions {
  /** `import.meta.env.DEV`. */
  development: boolean
  launch: CrazyGamesLaunch
  openStorage: () => Storage
  /** Injects the SDK script; called from `init()` only. */
  loadSdk: () => Promise<CrazyGamesSdk>
}

export function createCrazyGamesAdapter({ development, launch, openStorage, loadSdk }: CrazyGamesAdapterOptions): PlatformAdapter {
  const analytics = createAnalyticsRecorder(development)
  // The game reads the store only after init(), which may switch it to the data module.
  let store = createLocalStorageStore(openStorage)
  const session = createPortalSession<CrazyGamesSdk>()
  let adsOffered = false
  let loadingSignal: 'start' | 'stop' | null = null
  // The game reports the start of loading before `init()` (A1), while the SDK is not connected yet; it is sent on connect.
  let loadingStartPending = false
  let portalAudioMuted = false
  const portalAudioMutedListeners: ((muted: boolean) => void)[] = []

  function sendLoadingStart(): void {
    if (loadingSignal === 'start') return
    session.whenIdle((sdk) => {
      sdk.game.loadingStart()
      loadingSignal = 'start'
      loadingStartPending = false
    })
  }

  return {
    name: 'crazygames',
    store: {
      read: (key) => store.read(key),
      write: (key, value) => store.write(key, value),
    },
    async init() {
      const sdk = await connectWithinLimit(async (expired) => {
        try {
          const loaded = await loadSdk()
          if (expired()) return null
          await loaded.init()
          return loaded
        } catch {
          // A blocked or failing SDK is expected (ad blockers): the game runs without the portal.
          return null
        }
      })
      if (!sdk || sdk.environment === 'disabled') return
      adsOffered = launch === 'full'
      store = dataModuleStore(sdk.data) ?? store
      session.connect(sdk, sdk.game)
      if (loadingStartPending) sendLoadingStart()
      // Read before subscribing: an SDK that calls the listener on registration must not report the start value as a change.
      // Not routed through the session: the SDK calls the game here, so a running spot does not block it.
      try {
        portalAudioMuted = sdk.game.settings.muteAudio
        sdk.game.addSettingsChangeListener(({ muteAudio }) => {
          if (muteAudio === portalAudioMuted) return
          portalAudioMuted = muteAudio
          for (const listener of portalAudioMutedListeners) listener(muteAudio)
        })
      } catch {
        // A portal SDK without a working settings API must not fail init(): the game keeps its own sound setting.
        portalAudioMuted = false
      }
    },
    loadingStarted() {
      loadingStartPending = true
      sendLoadingStart()
    },
    loadingFinished() {
      // Loading that ends before the SDK is connected has nothing left to report.
      loadingStartPending = false
      if (loadingSignal === 'stop') return
      session.whenIdle((sdk) => {
        sdk.game.loadingStop()
        loadingSignal = 'stop'
      })
    },
    gameplayStart: session.gameplayStart,
    gameplayStop: session.gameplayStop,
    rewardedAdsOffered: () => adsOffered,
    requestRewardedAd(request) {
      session.requestRewardedAd(request, adsOffered, (sdk, spot) => {
        let started = false
        const callbacks = {
          adStarted() {
            started = true
            spot.started()
          },
          adFinished: () => spot.finished('completed'),
          adError(error: CrazyGamesAdError) {
            // Ads stay off for the whole session (Basic Launch, Kids mode, offline).
            if (error.code === 'adsDisabled') adsOffered = false
            spot.finished(started ? 'cancelled' : 'unavailable')
          },
        }
        try {
          sdk.ad.requestAd('rewarded', callbacks)
        } catch {
          // Without this result the spot would stay open and block every later gameplay signal.
          spot.finished('unavailable')
        }
      })
    },
    track(event) {
      analytics.record(event)
      // Not during an ad spot: the session runs it only when idle, and never before the SDK is connected.
      if (isHappyMoment(event)) session.whenIdle((sdk) => sdk.game.happytime())
    },
    recordedEvents: analytics.recordedEvents,
    portalAudioMuted: () => portalAudioMuted,
    onPortalAudioMutedChange(listener) {
      portalAudioMutedListeners.push(listener)
    },
  }
}
