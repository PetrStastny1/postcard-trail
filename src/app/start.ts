import type { Catalog, Locale } from '../content/types.ts'
import type { Feedback, FeedbackSettings } from '../game/feedback/index.ts'
import { PlayerSave } from '../game/storage/playerSave.ts'
import type { Settings } from '../game/storage/playerSaveSchema.ts'
import type { PlatformAdapter } from '../platform/types.ts'

/** Everything the screens share for one page load. */
export interface GameSession {
  adapter: PlatformAdapter
  storage: PlayerSave
  /** Created once per page load; the active game names the tab that owns it. */
  tabId: string
  feedback: Feedback
  settings: Settings
}

export interface StartOptions {
  /** The released catalog the save migrates and counts games against. */
  catalog: Catalog
  createAdapter(): PlatformAdapter
  /** `navigator.languages`; the language of a player who has not chosen one. */
  browserLanguages: readonly string[]
  /** Called once per page load, so a reload is a new tab owner. */
  createTabId(): string
  createFeedback(settings: FeedbackSettings): Feedback
  /** Renders the title screen; loading is reported finished right after it returns. */
  showTitle(session: GameSession): void
  /** Turns the static loading screen into its error state with "Try again". */
  showLoadError(): void
}

/** The first browser language the game has (`cs-CZ` counts as `cs`), otherwise English. */
function localeForLanguages(languages: readonly string[]): Locale {
  for (const language of languages) {
    const primary = language.toLowerCase().split('-')[0]
    if (primary === 'en' || primary === 'cs') return primary
  }
  return 'en'
}

/** Every step runs inside the promise, so a failure anywhere, even a synchronous one, ends in the error state. */
export async function startGame(options: StartOptions): Promise<GameSession> {
  try {
    return await launch(options)
  } catch (error) {
    options.showLoadError()
    throw error
  }
}

async function launch({ catalog, createAdapter, browserLanguages, createTabId, createFeedback, showTitle }: StartOptions): Promise<GameSession> {
  const adapter = createAdapter()
  adapter.loadingStarted()
  await adapter.init()
  const tabId = createTabId()
  const storage = new PlayerSave(adapter.store, tabId, catalog)
  const settings = storage.loadSettings(localeForLanguages(browserLanguages))
  const feedback = createFeedback({ sound: settings.soundEnabled, music: settings.musicEnabled, vibration: settings.vibrationEnabled })
  feedback.setPortalMuted(adapter.portalAudioMuted())
  adapter.onPortalAudioMutedChange((muted) => feedback.setPortalMuted(muted))
  const session: GameSession = { adapter, storage, tabId, feedback, settings }
  showTitle(session)
  adapter.loadingFinished()
  return session
}
