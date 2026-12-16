import { loadRoute } from '../content/index.ts'
import type { Catalog, CatalogCity, Stop } from '../content/types.ts'
import { collection, stakeFor } from '../game/logic/collection.ts'
import { utcDateOf } from '../game/logic/daily.ts'
import type { GameQuestion, GameState } from '../game/logic/game.ts'
import { elsewhereTitleId, elsewhereWindow, pauseTitleId, pauseWindow, zoomTitleId, zoomWindow } from '../game/render/playDialogs.ts'
import { prefetchClips } from '../game/render/avatar.ts'
import { createPlayScreen, type FlightCity, type PlayHud, type PlayScene, type PlayStake } from '../game/render/playScreen.ts'
import { canUseSkip, currentStop, helpOffer, type QuestionHelp } from '../game/logic/run.ts'
import { ownsActiveGame, playerSaveKeys } from '../game/storage/playerSaveSchema.ts'
import { openDialog, topDialog, type OpenDialog } from '../ui/dialog.ts'
import { citiesView, project } from '../ui/europeMap.ts'
import { t } from '../i18n/index.ts'
import { createGameController, gameMode, type GameCompletion } from './gameController.ts'
import { rememberHint } from './settings.ts'
import { openHelp, type HelpWindow } from './help.ts'
import type { LifelineKind } from '../platform/types.ts'
import type { GameSession } from './start.ts'

/** The adapter's key for the active game, as `storage` events name it. */
export const activeGameStorageKey = `postcard-trail:${playerSaveKeys.activeGame}`
const fiftyFiftyHintId = 'fifty-fifty'
const hintMs = 1500
const skipHintId = 'skip-video'
const skipHintMs = 3000
const choiceKeys = ['1', '2', '3', '4']

export interface PlayOptions {
  session: GameSession
  catalog: Catalog
  /** The stops of every question of the game, from the loaded routes of its cities. */
  stops: ReadonlyMap<string, Stop>
  /** Stop IDs from `public/scenes/placeholders.json`, loaded with the routes so the caption band is there from the start. */
  placeholderSceneIds: ReadonlySet<string>
  /** A new game, or a restored one, which is always paused. */
  game: GameState
  /** Puts the game screen into the app's screen slot. */
  mount(screen: HTMLElement): void
  /** Opens settings over the pause; `returnFocusId` is the control focused when settings close. */
  openSettings(returnFocusId: string): void
  /** Back to the title: the app first calls `leave()` and then `dispose()`. */
  goHome(): void
  /** The game is completed: the app disposes the game screen and shows the summary. */
  finished(completion: GameCompletion): void
  /** The result of a video given up in a help window arrived; the game on screen by now may be another one. */
  portalFreed(): void
}

export interface PlaySession {
  /** Draws the screen and the open game windows again in the current language. */
  redraw(): void
  /** × and Home: saves the game paused and reports `game_left`; nothing happens after a finish or a takeover. */
  leave(): void
  /** A spot given up before this game has its result, so the portal takes signals again and hears of a running question. */
  portalFreed(): void
  dispose(): void
}

/**
 * The routes of the given cities, each its own chunk, loaded side by side; their stops by ID. A game draws only the
 * stops of its own questions, but dealing and checking a game needs every stop of its cities.
 */
export async function loadStops(cityIds: readonly string[]): Promise<Map<string, Stop>> {
  const routes = await Promise.all([...new Set(cityIds)].map((cityId) => loadRoute(cityId)))
  return new Map(routes.flatMap((route) => route.stops.map((stop) => [stop.id, stop] as const)))
}

let placeholderIds: Promise<ReadonlySet<string>> | undefined

/** Fetched once per page; a failed fetch is tried again with the next route. */
export function loadPlaceholderSceneIds(): Promise<ReadonlySet<string>> {
  if (placeholderIds) return placeholderIds
  const loading = fetch(`${import.meta.env.BASE_URL}scenes/placeholders.json`).then(async (response) => {
    if (!response.ok) throw new Error(`placeholders.json answered ${response.status}`)
    const list: { stopIds: string[] } = await response.json()
    return new Set(list.stopIds)
  })
  placeholderIds = loading
  loading.catch(() => {
    placeholderIds = undefined
  })
  return loading
}

function sceneUrl(stop: Stop): string {
  return `${import.meta.env.BASE_URL}${stop.sceneAsset}`
}

/** Settings ask for less motion, or the system does. */
export function reducedMotion(session: GameSession): boolean {
  return session.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * The game screen of one game: loads the scenes, turns input, time, page visibility and `storage` events into
 * controller calls, flies between the cities and opens the pause, zoom and "continues in another tab" windows.
 */
export function startPlay({ session, catalog, stops, placeholderSceneIds, game, mount, openSettings, goHome, finished, portalFreed }: PlayOptions): PlaySession {
  const listeners = new AbortController()
  let disposed = false
  let scene: PlayScene = { status: 'loading', image: null, placeholder: false }
  let loadedRound = 0
  let sceneWaitsForVisiblePage = false
  let tickTimer: ReturnType<typeof setTimeout> | undefined
  let hintTimer: ReturnType<typeof setTimeout> | undefined
  let hintVisible = false
  let skipHintTimer: ReturnType<typeof setTimeout> | undefined
  let skipHintVisible = false
  let helpWindow: HelpWindow | null = null
  let pauseDialog: OpenDialog | null = null
  let zoomDialog: OpenDialog | null = null
  let elsewhereDialog: OpenDialog | null = null
  let leaving = false
  let flying = false

  const citiesById = new Map(catalog.cities.map((city) => [city.id, city]))
  const cityOf = (question: GameQuestion): CatalogCity => citiesById.get(question.cityId) as CatalogCity
  const routeStop = (question: GameQuestion): Stop => stops.get(question.stopId) as Stop
  const stakeOf = (question: GameQuestion): PlayStake => ({ ...stakeFor(session.storage.loadProgress(), question, catalog), earnedNow: false })
  // The stake is read from the save once per question and once more with its result, not on every tick.
  let stake = stakeOf(currentStop(game))
  let stakeRound = game.round
  /** The totals of the bar, read with the stake: a new question and its result can change them, a tick cannot. */
  const hudOf = (): PlayHud => {
    const cards = collection(session.storage.loadProgress(), catalog)
    return {
      postcards: cards.filter((card) => card.pieces.postcard.earned).length,
      stamps: cards.reduce((sum, card) => sum + Number(card.pieces.silver.earned) + Number(card.pieces.gold.earned), 0),
      coins: session.storage.loadRewards().balance,
      rewardDays: session.storage.claimedRewardDays(utcDateOf(Date.now())),
    }
  }
  let hud = hudOf()
  let hudSpent = game.coinsSpent

  const appearance = session.storage.loadRewards().appearance

  const controller = createGameController({
    game,
    storage: session.storage,
    adapter: session.adapter,
    feedback: session.feedback,
    catalog,
    now: () => performance.now(),
    listener: {
      changed(changedRun) {
        updateStake(changedRun)
        // The label belongs to the open question: an answer, 50:50 or the next stop takes it away at once.
        if (changedRun.phase !== 'question' || changedRun.usedLifelines.includes('fiftyFifty')) hideFiftyFiftyHint()
        showFiftyFiftyHintOnce(changedRun)
        if (changedRun.phase !== 'question' || changedRun.paused) hideSkipHint()
        showSkipHintOnce(changedRun)
        // A new question starts with its own scene loading, so the previous image is never shown with the new question.
        if (changedRun.round !== loadedRound) void flyToNextQuestion()
        else render()
      },
      finished,
      ownerLost: showElsewhere,
      portalFreed,
    },
  })

  const screen = createPlayScreen(
    {
    onLeave: goHome,
    onPause: openPause,
    // The choice of the traveller is in settings, which open over the pause so the time stands.
    onAvatar: () => {
      openPause()
      if (pauseDialog) openSettings('pause-settings')
    },
    onZoom: openZoom,
    onRetry: () => void loadScene(),
    onChoose: (choiceId) => controller.choose(choiceId),
    onHelp: useHelp,
    onNext: () => controller.next(),
    onAvatarSlap: () => session.feedback.play('slap'),
    },
    citiesView(catalog.cities.map((city) => project(city.coordinates))),
    () => reducedMotion(session),
  )

  /** The first 50:50 and +10 s of a game are free and used at once; a paid one asks in the help window, where the time stands. */
  function useHelp(help: QuestionHelp): void {
    const offer = helpOffer(controller.game, help, 0)
    if (offer.status === 'free') return help === 'fiftyFifty' ? controller.useFiftyFifty() : controller.useExtraTime()
    if (offer.status === 'paid') openHelpWindow(help, help === 'fiftyFifty' ? 'lifeline-fifty' : 'lifeline-time')
  }

  /** A new question reads its stake; its result reads it again and tells whether this answer earned the piece. */
  function updateStake(changedGame: GameState): void {
    const question = currentStop(changedGame)
    // A paid help takes its coins from the balance in the bar at once.
    if (changedGame.coinsSpent !== hudSpent) {
      hudSpent = changedGame.coinsSpent
      hud = hudOf()
    }
    if (changedGame.round !== stakeRound) {
      stakeRound = changedGame.round
      stake = stakeOf(question)
      hud = hudOf()
    } else if (changedGame.phase === 'feedback' && changedGame.results.length === changedGame.stopIndex + 1) {
      const before = stake
      const after = stakeOf(question)
      hud = hudOf()
      stake = { ...after, earnedNow: before.earnedNow || (after.progress?.earned === true && before.progress?.earned === false) }
    }
  }

  function render(): void {
    if (disposed) return
    const question = currentStop(controller.game)
    screen.show({
      locale: session.settings.locale,
      game: controller.game,
      question,
      stop: routeStop(question),
      cityName: cityOf(question).name[session.settings.locale],
      stake,
      hud,
      scene,
      remainingMs: controller.remainingMs(),
      helpOffers: {
        // The price is all the buttons show; what is missing is told in the window, from a fresh balance.
        fiftyFifty: helpOffer(controller.game, 'fiftyFifty', 0),
        extraTime: helpOffer(controller.game, 'extraTime', 0),
      },
      appearance,
      fiftyFiftyHint: hintVisible,
      skipHint: skipHintVisible,
      traveller: session.settings.traveller,
    })
    scheduleTick()
  }

  /** A tick at every whole second of the countdown redraws the time and saves a checkpoint. */
  function scheduleTick(): void {
    clearTimeout(tickTimer)
    const current = controller.game
    if (flying || controller.stopped || current.phase !== 'question' || current.paused || current.untimed) return
    const untilNextSecond = controller.remainingMs() % 1000 || 1000
    tickTimer = setTimeout(() => controller.tick(), untilNextSecond)
  }

  /** Brief §6: on the second stop the label next to 50:50 shows once for 1 500 ms; the time keeps running. */
  function showFiftyFiftyHintOnce(changedRun: GameState): void {
    const shown = session.settings.shownHintIds.includes(fiftyFiftyHintId)
    if (shown || changedRun.stopIndex !== 1 || changedRun.phase !== 'question' || changedRun.paused) return
    if (changedRun.usedLifelines.includes('fiftyFifty')) return
    rememberHint(session, fiftyFiftyHintId)
    hintVisible = true
    hintTimer = setTimeout(() => {
      hintVisible = false
      render()
    }, hintMs)
  }

  function hideFiftyFiftyHint(): void {
    clearTimeout(hintTimer)
    hintVisible = false
  }

  /** Brief §6: the first time a question runs with a streak of 3, the pause button says once that the skip is inside. */
  function showSkipHintOnce(changedRun: GameState): void {
    if (session.settings.shownHintIds.includes(skipHintId) || changedRun.phase !== 'question' || changedRun.paused) return
    if (changedRun.streak < 3 || changedRun.usedLifelines.includes('skipVideo')) return
    rememberHint(session, skipHintId)
    skipHintVisible = true
    skipHintTimer = setTimeout(() => {
      skipHintVisible = false
      render()
    }, skipHintMs)
  }

  function hideSkipHint(): void {
    clearTimeout(skipHintTimer)
    skipHintVisible = false
  }

  /**
   * After Next the dot flies from the city just answered to the next one (to a question mark for a flag question)
   * while the next scene loads; the countdown starts once both are done. Less motion shows both cities still for a moment instead of the flight.
   */
  async function flyToNextQuestion(): Promise<void> {
    const previous = controller.game.stops[controller.game.stopIndex - 1]
    const next = currentStop(controller.game)
    const point = (question: GameQuestion): FlightCity => ({ name: cityOf(question).name[session.settings.locale], point: project(cityOf(question).coordinates) })
    // A flag question's city stays a question mark: its name is never shown before the answer.
    const flight = previous ? screen.fly(point(previous), next.hidesCityBeforeAnswer ? null : point(next), reducedMotion(session)) : Promise.resolve()
    flying = true
    const landed = flight.then(() => {
      flying = false
    })
    await loadScene(landed)
  }

  /** The music waits for the scene; the hold ends after `sceneShown()` has taken one for the next scene. */
  async function loadScene(landed: Promise<void> = Promise.resolve()): Promise<void> {
    const releaseMusicDownloads = session.feedback.holdMusicDownloads()
    try {
      await showLoadedScene(landed)
    } finally {
      releaseMusicDownloads()
    }
  }

  async function showLoadedScene(landed: Promise<void>): Promise<void> {
    const loadingRun = controller.game
    const stop = routeStop(currentStop(loadingRun))
    loadedRound = loadingRun.round
    scene = { status: 'loading', image: null, placeholder: placeholderSceneIds.has(stop.id) }
    render()
    const image = new Image()
    image.src = sceneUrl(stop)
    // Settled at once, so a scene that fails during the flight is not an unhandled rejection meanwhile.
    const decoded = image.decode().then(
      () => true,
      () => false,
    )
    await landed
    if (!(await decoded)) {
      // A failed scene stops nothing else: the error state offers "Try again" for the same asset.
      if (disposed || controller.game.round !== loadingRun.round) return
      scene = { ...scene, status: 'error' }
      render()
      return
    }
    if (disposed || controller.game.round !== loadingRun.round) return
    scene = { ...scene, status: 'ready', image }
    render()
    if (document.visibilityState === 'hidden') sceneWaitsForVisiblePage = true
    else sceneShown()
  }

  /** The music waits for the preloaded scene as well, so the next stop does not wait for the music. */
  function preloadScene(stop: Stop): void {
    const releaseMusicDownloads = session.feedback.holdMusicDownloads()
    const image = new Image()
    image.addEventListener('load', releaseMusicDownloads)
    image.addEventListener('error', releaseMusicDownloads)
    image.src = sceneUrl(stop)
  }

  /** The scene is decoded, the choices are drawn and the page is visible. */
  function sceneShown(): void {
    sceneWaitsForVisiblePage = false
    controller.sceneReady()
    const nextQuestion = controller.game.stops[controller.game.stopIndex + 1]
    if (nextQuestion) preloadScene(routeStop(nextQuestion))
    prefetchClips(session.settings.traveller)
    // A pause opened while the scene loaded offered no skip, since only a question can be skipped; now it can.
    if (pauseDialog) redrawPause()
    // A restored run comes back paused and waits in the pause window.
    else if (controller.game.paused) openPause()
  }

  // A window's `close` event arrives a task after `close()`, so the game acts at once and the event only covers Escape.
  function openPause(): void {
    if (controller.stopped || topDialog() || scene.status === 'error') return
    controller.pause()
    if (controller.stopped) return
    const dialog: OpenDialog = openDialog({
      labelledBy: pauseTitleId,
      content: pauseContent(),
      returnFocusId: 'play-pause',
      className: 'pause-window game-window',
      onClosed: () => {
        if (pauseDialog === dialog) continueFromPause()
      },
    })
    pauseDialog = dialog
  }

  function continueFromPause(): void {
    closePauseQuietly()
    controller.resume()
  }

  function closePauseQuietly(): void {
    const dialog = pauseDialog
    pauseDialog = null
    dialog?.close()
  }

  /** Draws the pause again and keeps the focus on the same control when it was inside. */
  function redrawPause(): void {
    const focused = document.activeElement instanceof HTMLElement && topDialog()?.contains(document.activeElement) ? document.activeElement.dataset.focusId : undefined
    pauseDialog?.replaceContent(pauseContent())
    if (focused) topDialog()?.querySelector<HTMLElement>(`[data-focus-id="${focused}"]`)?.focus()
  }

  function pauseContent(): HTMLElement[] {
    const game = controller.game
    const position = t(`pause.position.${gameMode(game)}`, { question: game.stopIndex + 1, total: game.stops.length })
    return pauseWindow({ position, onContinue: continueFromPause, onSettings: () => openSettings('pause-settings'), onHome: goHome, onSkip: canUseSkip(game) ? () => openHelpWindow('skipVideo', 'play-pause') : null })
  }

  /**
   * The help window of a paid help. The skip takes the place of the pause and × there opens the pause again; 50:50 and
   * +10 s open over the running question, which waits paused, and × resumes it.
   */
  function openHelpWindow(help: LifelineKind, returnFocusId: string): void {
    if (help === 'skipVideo') closePauseQuietly()
    else controller.pause()
    if (controller.stopped) return
    helpWindow = openHelp({
      controller,
      help,
      videoOffered: () => session.adapter.rewardedAdsOffered(),
      reducedMotion: reducedMotion(session),
      createAttemptId: () => crypto.randomUUID(),
      returnFocusId,
      closed: () => {
        helpWindow = null
      },
      backToGame: () => {
        if (help !== 'skipVideo') return controller.resume()
        openPause()
        topDialog()?.querySelector<HTMLElement>('[data-focus-id="pause-skip"]')?.focus()
      },
      helped: () => {
        if (help !== 'skipVideo') controller.resume()
      },
    })
  }

  function openZoom(returnFocusId: string): void {
    if (!scene.image || topDialog() || controller.stopped) return
    controller.zoomOpened()
    const dialog: OpenDialog = openDialog({
      labelledBy: zoomTitleId,
      content: zoomContent(scene.image),
      returnFocusId,
      className: 'zoom-window',
      onClosed: () => {
        if (zoomDialog === dialog) closeZoom(true)
      },
    })
    zoomDialog = dialog
  }

  /** `resumeQuestion` is false when the page was hidden: the pause then waits for "Continue". */
  function closeZoom(resumeQuestion: boolean): void {
    const dialog = zoomDialog
    zoomDialog = null
    dialog?.close()
    controller.zoomClosed(resumeQuestion)
  }

  function zoomContent(image: HTMLImageElement): HTMLElement[] {
    const stop = routeStop(currentStop(controller.game))
    const caption = scene.placeholder ? stop.sceneAlt[session.settings.locale] : null
    return zoomWindow({ image, caption, onClose: () => closeZoom(true), onHome: goHome })
  }

  /** Closes the game windows and settings without resuming the question. */
  function closeWindowsQuietly(): void {
    helpWindow?.close()
    closePauseQuietly()
    if (zoomDialog) closeZoom(false)
    for (let open = topDialog(); open; open = topDialog()) open.close()
  }

  function showElsewhere(): void {
    clearTimeout(tickTimer)
    if (leaving) return
    closeWindowsQuietly()
    render()
    elsewhereDialog = openDialog({
      labelledBy: elsewhereTitleId,
      content: elsewhereWindow({ onHome: () => elsewhereDialog?.close() }),
      returnFocusId: 'play-pause',
      className: 'elsewhere-window game-window',
      onClosed: () => {
        elsewhereDialog = null
        if (!disposed) goHome()
      },
    })
  }

  window.addEventListener(
    'keydown',
    (event) => {
      if (topDialog() || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'Escape') {
        // Without this the same Escape would close the pause window it has just opened.
        event.preventDefault()
        openPause()
        return
      }
      const index = choiceKeys.indexOf(event.key)
      if (index !== -1) controller.choose(currentStop(controller.game).choiceIds[index])
    },
    { signal: listeners.signal },
  )

  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.visibilityState === 'hidden') {
        clearTimeout(tickTimer)
        if (zoomDialog) closeZoom(false)
        controller.pageHidden()
        render()
        return
      }
      controller.ownershipChecked(session.storage.isActiveGameOwner())
      if (controller.stopped) return
      if (sceneWaitsForVisiblePage) sceneShown()
      else if (controller.game.paused) openPause()
    },
    { signal: listeners.signal },
  )

  window.addEventListener(
    'storage',
    (event) => {
      if (event.key === activeGameStorageKey) controller.ownershipChecked(ownsActiveGame(event.newValue, session.tabId))
    },
    { signal: listeners.signal },
  )

  mount(screen.element)
  void loadScene()

  return {
    redraw() {
      render()
      pauseDialog?.replaceContent(pauseContent())
      helpWindow?.redraw()
      if (zoomDialog && scene.image) zoomDialog.replaceContent(zoomContent(scene.image))
      elsewhereDialog?.replaceContent(elsewhereWindow({ onHome: () => elsewhereDialog?.close() }))
    },
    leave() {
      if (disposed) return
      leaving = true
      closeWindowsQuietly()
      controller.leave()
    },
    portalFreed: controller.signalGameplay,
    dispose() {
      disposed = true
      clearTimeout(tickTimer)
      clearTimeout(hintTimer)
      clearTimeout(skipHintTimer)
      listeners.abort()
    },
  }
}
