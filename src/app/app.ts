import type { Catalog, CatalogCity, Difficulty, Stop } from '../content/types.ts'
import { collection, earnedPieces, titleTotals } from '../game/logic/collection.ts'
import { dailyStreak, hasDailyResult, utcDateOf } from '../game/logic/daily.ts'
import { dailyChallenge, startDailyGame, type DailyChallenge, type DailyScore } from '../game/logic/dailyChallenge.ts'
import { levelIsTimed, levelTimeLimitMs, startLevelGame, type GameState } from '../game/logic/game.ts'
import { dealLevelGame, levelRoundProgress, levels } from '../game/logic/levelRounds.ts'
import { firstGameOpener, isLevelUnlocked, levelStats, starsFor } from '../game/logic/playerProgress.ts'
import { dailyRewardSeries, type DailyRewardOffer } from '../game/logic/rewards.ts'
import { routeErrorScreen } from '../game/render/playScreen.ts'
import { plural, setLocale, t, type MessageKey } from '../i18n/index.ts'
import type { GameMode } from '../platform/types.ts'
import { collectionScreen, postcardTitleId, postcardWindow } from '../ui/collection.ts'
import { coinCard, type CoinCard } from '../ui/coinCard.ts'
import { dailyRewardTitleId, dailyRewardWindow, type DailyRewardWindow } from '../ui/dailyReward.ts'
import { dailyScreen, type DailyCity, type DailyOverviewState } from '../ui/daily.ts'
import { openDialog, topDialog, type OpenDialog } from '../ui/dialog.ts'
import { element } from '../ui/element.ts'
import { gameChangeTitleId, gameChangeWindow } from '../ui/gameChange.ts'
import { coinRunUpDelayMs, gameSummaryScreen } from '../ui/gameSummary.ts'
import { levelsScreen } from '../ui/levels.ts'
import { cityDetailTitleId, cityDetailWindow, mapCities, mapScreen, questionReviewTitleId, questionReviewWindow, type QuestionReviewState } from '../ui/map.ts'
import { markMoreContent } from '../ui/moreContent.ts'
import { settingsTitleId, settingsWindow } from '../ui/settings.ts'
import { shopScreen, type Shop, type ShopState } from '../ui/shop.ts'
import { storageNotice } from '../ui/storageNotice.ts'
import { drawShopButton, titleScreen } from '../ui/title.ts'
import { gameMode, type GameCompletion } from './gameController.ts'
import { completeFinishedGame, doubleOffer, gameMatchesStops, nextGameStart, requestDouble, summaryCoins, type DoubleResult } from './games.ts'
import { buyCosmetic, claimDaily, requestDailyVideo, useCosmetic, type DailyResult } from './rewardActions.ts'
import { createVideoWait } from './rewardedVideo.ts'
import { activeGameStorageKey, loadPlaceholderSceneIds, loadStops, reducedMotion, startPlay, type PlaySession } from './play.ts'
import { loadPremiumArt } from './premiumArt.ts'
import { changeSettings, type SettingsChange } from './settings.ts'
import type { GameSession } from './start.ts'

/** Bars above the screen; each shows at most once per session. */
const notices = {
  storage: { message: 'storage.notice', focusId: 'storage-dismiss' },
  gameRemoved: { message: 'storage.gameRemoved', focusId: 'game-removed-dismiss' },
  format: { message: 'storage.newFormat', focusId: 'format-dismiss' },
} as const
type Notice = keyof typeof notices

const dayMs = 86_400_000

/** How long the daily reward says an amount other than the one on its button, before the window closes by itself. */
const unexpectedClaimMs = 3_000

/** How long a line for a screen reader stays on the page. */
const announcementMs = 5_000

/** What a game start shows once its routes have loaded: the game to play, or another screen when it cannot begin. */
type GameStart = GameState | (() => void)

/** The name of a saved game on a button: its level, or the daily challenge. */
function gameName(mode: GameMode): string {
  return mode === 'daily' ? t('title.daily') : t(`play.difficulty.${mode}`)
}

/**
 * Screens switch in memory without touching the URL, because the game runs inside a portal frame.
 * Each screen is a render function, so a language change can draw the current one again.
 */
export function mountApp(root: HTMLElement, session: GameSession, catalog: Catalog): void {
  loadPremiumArt()
  const screenSlot = element('div', { class: 'screen' })
  const noticeSlot = element('div', { class: 'notice-slot' })
  const renderTitle = () => {
    titlePlayText = playText()
    titleCoins = session.storage.loadRewards().balance
    return titleScreen({
      totals: titleTotals(session.storage.loadProgress(), session.storage.loadDailyScores(), catalog, utcDateOf(Date.now())),
      playText: titlePlayText,
      onPlay: playOrContinue,
      onOpenLevels: openLevels,
      onOpenDaily: openDaily,
      onOpenMap: openMap,
      onOpenCollection: openCollection,
      onOpenSettings: () => openSettings('title-settings'),
      coins: titleCoins,
      onOpenShop: () => openShop(null, null),
      still: reducedMotion(session),
      traveller: session.settings.traveller,
    })
  }
  let renderScreen = renderTitle
  // What the title's Play says, so a game started, played or finished in another tab redraws it only when that changes.
  let titlePlayText = ''
  let titleCoins = 0
  let settingsDialog: OpenDialog | null = null
  let settingsClosedWaiters: (() => void)[] = []
  const openNotices = new Set<Notice>()
  let gameRemovedNoticeShown = false
  let activePlay: PlaySession | null = null
  // The summary on screen: its coin card, which a doubling updates in place, and whether its numbers still have to run up.
  let summaryCard: CoinCard | null = null
  let summaryEntering = false
  const portalFreed = (): void => activePlay?.portalFreed()
  const videoWait = createVideoWait(root, portalFreed)
  // The shop on screen and the item in its preview.
  let shop: Shop | null = null
  let shopSelected = ''
  let dailyRewardOpen = false
  let announcer: HTMLElement | null = null
  // Counts the screens shown, so routes that finish loading after the player has left do not start their game.
  let shownScreens = 0
  // Game starts still loading their routes, cancelled ones included; the app is busy until each has been handled.
  let loadingRoutes = 0
  // The fade alone: the game has its own bars and a ring would stand over them.
  markMoreContent(screenSlot, { ring: false })

  // Capturing on window runs before any other handler, so a cue played by that handler can already sound, and the
  // handler already works with the stored state settled.
  for (const input of ['click', 'keydown'] as const) {
    window.addEventListener(
      input,
      () => {
        session.feedback.unlock()
        completeGameFinishedElsewhere()
      },
      { capture: true },
    )
  }
  // A hidden page has no music; the game pauses there as well.
  document.addEventListener('visibilitychange', () => session.feedback.setPageHidden(document.visibilityState === 'hidden'))
  session.feedback.setPageHidden(document.visibilityState === 'hidden')
  // Escape works like × on a window screen and on the route load error as well; a dialog closes itself on Escape and
  // the game has its own keys.
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || activePlay || topDialog()) return
    screenSlot
      .querySelector<HTMLElement>('.window-screen > .window-bar [data-focus-id="window-close"], .summary-screen > .summary-bar [data-focus-id="window-close"], .route-error-screen > .play-bar [data-focus-id="play-leave"]')
      ?.click()
  })

  /**
   * Besides the save's own completion when it opens, the one place where a game left in its summary phase is completed:
   * another tab failed to store its rewards. It runs whenever the stored state can have changed under this tab: on a
   * `storage` event, before every click and key, and when routes have loaded. Everything else then reads the stored game,
   * progress and daily scores as they are, and never offers a finished game to continue or to discard.
   */
  function completeGameFinishedElsewhere(): boolean {
    // The tab that owns the stored game plays it and completes it itself. A tab whose game another tab took over (the
    // "Game paused" window) does not own it, so it completes a game the other tab left finished.
    if (session.storage.isActiveGameOwner()) return false
    return completeFinishedGame(session.storage)
  }

  // A game another tab finished or started changes what this tab shows. The title redraws only when its Play changes,
  // since another tab saves its game every second.
  window.addEventListener('storage', (event) => {
    // Another tab bought or earned: the shop on screen and the title's Shop button show how the save stands now.
    shop?.update(shopState(), { animate: false })
    showTitleCoins()
    if (event.key !== activeGameStorageKey) return
    const completed = completeGameFinishedElsewhere()
    const titleChanged = renderScreen === renderTitle && playText() !== titlePlayText
    if (completed || titleChanged) redraw()
  })

  /**
   * Says to a screen reader what a window that went too fast said, since its own line left the page with it. The line
   * comes in empty and is filled in the next frame, so the reader hears it as a change, and leaves after a while.
   */
  function announce(message: string): void {
    announcer?.remove()
    const line = element('p', { class: 'visually-hidden', role: 'status' })
    announcer = line
    root.append(line)
    requestAnimationFrame(() => (line.textContent = message))
    setTimeout(() => line.remove(), announcementMs)
  }

  /** The balance on the title's Shop button, drawn only when it changed. */
  function showTitleCoins(): void {
    const coins = session.storage.loadRewards().balance
    const button = screenSlot.querySelector<HTMLElement>('.title-shop')
    if (button === null || coins === titleCoins) return
    titleCoins = coins
    drawShopButton(button, coins)
  }

  function applySettings(): void {
    setLocale(session.settings.locale)
    document.documentElement.lang = session.settings.locale
    document.documentElement.dataset.reducedMotion = String(session.settings.reducedMotion)
  }

  function showScreen(render: () => HTMLElement): void {
    summaryCard?.stopNumbers()
    summaryCard = null
    shop?.stopNumbers()
    shop = null
    announcer?.remove()
    renderScreen = render
    shownScreens++
    // A route still loading for the screen the player has left is no longer awaited.
    root.removeAttribute('aria-busy')
    screenSlot.replaceChildren(render())
    // Every screen after the first fades in out of the sandstone; the class is set anew so the fade starts again.
    screenSlot.classList.remove('is-entering')
    if (shownScreens > 1) {
      void screenSlot.offsetWidth
      screenSlot.classList.add('is-entering')
    }
  }

  /** Draws everything again in the current language and keeps focus on the same control. */
  function redraw(): void {
    const focusId = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.focusId : undefined
    if (activePlay) activePlay.redraw()
    else screenSlot.replaceChildren(renderScreen())
    if (openNotices.size > 0) renderNotices()
    settingsDialog?.replaceContent(settingsContent())
    // Windows share the IDs of their bar buttons, so the control is looked up in the window that has focus.
    const layer: ParentNode = topDialog() ?? root
    if (focusId) layer.querySelector<HTMLElement>(`[data-focus-id="${focusId}"]`)?.focus()
  }

  function renderNotices(): void {
    noticeSlot.replaceChildren(
      ...[...openNotices].map((notice) =>
        storageNotice(notices[notice].message, notices[notice].focusId, () => {
          if (notice === 'format') session.storage.confirmFormatNotice()
          openNotices.delete(notice)
          renderNotices()
          // The title's main action, not its first button (the traveller's medal stands before it).
          const first = screenSlot.querySelector<HTMLElement>('[data-focus-id="title-play"]') ?? screenSlot.querySelector<HTMLElement>('button')
          first?.focus()
        }),
      ),
    )
  }

  function showStorageNoticeOnce(): void {
    // `takeUnavailableNotice` answers true once per session, so the notice never comes back after it is closed.
    if (!session.storage.takeUnavailableNotice()) return
    openNotices.add('storage')
    renderNotices()
  }

  function showGameRemovedNoticeOnce(): void {
    if (gameRemovedNoticeShown) return
    gameRemovedNoticeShown = true
    openNotices.add('gameRemoved')
    renderNotices()
  }

  /** "The game has a new format…" after the migration discarded a route in progress, until the player closes it. */
  function showFormatNotice(): void {
    if (!session.storage.formatNoticePending()) return
    openNotices.add('format')
    renderNotices()
  }

  function settingsContent(): HTMLElement[] {
    return settingsWindow({
      settings: session.settings,
      onChange: updateSettings,
      reducedMotion: () => reducedMotion(session),
      onClose: () => settingsDialog?.close(),
      onHome: () => {
        settingsDialog?.close()
        goHome()
      },
    })
  }

  function updateSettings(change: SettingsChange): void {
    changeSettings(session, change)
    applySettings()
    redraw()
    showStorageNoticeOnce()
  }

  /** Settings open over the title or over the pause; `returnFocusId` is the opener in that parent. */
  function openSettings(returnFocusId: string): void {
    settingsDialog = openDialog({
      labelledBy: settingsTitleId,
      content: settingsContent(),
      returnFocusId,
      className: 'settings-window',
      onClosed: () => {
        settingsDialog = null
        for (const settingsClosed of settingsClosedWaiters) settingsClosed()
        settingsClosedWaiters = []
      },
    })
  }

  /** Brief §3: open settings hold the time, so a game whose routes load under them waits until they close. */
  function settingsClosed(): Promise<void> {
    return new Promise((closed) => settingsClosedWaiters.push(closed))
  }

  /** A window screen takes the focus on its first control, so the keyboard continues where the eye goes. */
  function showWindow(render: () => HTMLElement, focusIds: string[]): void {
    showScreen(render)
    session.feedback.setMusicTrack('menu')
    for (const focusId of focusIds) {
      const control = screenSlot.querySelector<HTMLElement>(`[data-focus-id="${focusId}"]`)
      if (control) return control.focus()
    }
  }

  function showTitle(focusId?: string): void {
    activePlay?.dispose()
    activePlay = null
    showScreen(renderTitle)
    session.feedback.setMusicTrack('menu')
    if (focusId) screenSlot.querySelector<HTMLElement>(`[data-focus-id="${focusId}"]`)?.focus()
    openDailyReward()
  }

  // `close()` takes the `open` state away at once, so the next window below is found right away.
  function closeDialogs(): void {
    for (let open = topDialog(); open; open = topDialog()) open.close()
  }

  /** Home in a window over a screen: the windows close and the title shows; a saved game stays. */
  function homeFromDialog(): void {
    closeDialogs()
    goHome()
  }

  /** Leaving the game saves it first; the title then offers "Continue". */
  function goHome(): void {
    activePlay?.leave()
    showTitle()
    screenSlot.querySelector<HTMLElement>('[data-focus-id="title-play"]')?.focus()
  }

  /** The level Play starts: the last played one, else Easy. */
  function playLevel(): Difficulty {
    return session.storage.loadProgress().lastPlayedLevel?.level ?? 'easy'
  }

  /** "Play · Easy", or "Continue · Hard 4/10" while a game is saved. */
  function playText(): string {
    const active = session.storage.loadActiveGame()
    if (active === null) return t('title.play', { level: t(`play.difficulty.${playLevel()}`) })
    return t('title.continue', { game: gameName(gameMode(active)), question: active.stopIndex + 1, total: active.stops.length })
  }

  function playOrContinue(): void {
    if (session.storage.loadActiveGame() !== null) return continueGame()
    startLevel(playLevel(), null)
  }

  /**
   * One saved game per device. Choosing another one asks first; Keep and × return to the window the choice came from
   * (`returnFocusId` is its control). `start` gets the ID of the game the player agreed to discard, so a game another tab
   * starts meanwhile is never discarded with it.
   */
  function changeGame(returnFocusId: string, newMode: GameMode, start: (discardGameId: string | null) => void): void {
    const confirmed = session.storage.loadActiveGame()
    if (confirmed === null) return start(null)
    const dialog = openDialog({
      labelledBy: gameChangeTitleId,
      className: 'window-narrow',
      content: gameChangeWindow({
        savedMode: gameMode(confirmed),
        savedQuestion: confirmed.stopIndex + 1,
        savedTotal: confirmed.stops.length,
        newMode,
        onKeep: () => dialog.close(),
        onDiscard: () => {
          closeDialogs()
          start(confirmed.gameId)
        },
        onHome: homeFromDialog,
      }),
      returnFocusId,
      onClosed: () => undefined,
    })
  }

  /**
   * Called once the routes have loaded, right before the new game is saved. Only the game the player agreed to discard
   * goes; another tab may have started a different one meanwhile, and that one stays (the title then offers
   * "Continue"). The answers already given count; the rest of its questions go back to their round. Returns whether the
   * new game may begin.
   */
  function makeRoomForNewGame(discardGameId: string | null): boolean {
    const active = session.storage.loadActiveGame()
    if (active === null) return true
    if (active.gameId !== discardGameId) return false
    // Only the owner tab may remove the game, so it is taken over first.
    const game = session.storage.resumeGame()
    if (game === null) return true
    session.storage.discardGame(game)
    session.adapter.track({ name: 'game_left', mode: gameMode(game), index: game.stopIndex + 1, reason: 'abandoned' })
    return true
  }

  const titleOnPlay = () => showTitle('title-play')

  /** A new level game: ten questions from ten cities of the level's round. The old game goes only once the routes loaded. */
  function startLevel(level: Difficulty, discardGameId: string | null): void {
    const dealtFrom = session.storage.loadProgress()
    const deal = dealLevelGame({
      level,
      round: dealtFrom.levelRounds[level],
      catalog,
      lastPlayedCityId: dealtFrom.lastPlayedCity?.cityId ?? null,
      random: Math.random,
      opener: firstGameOpener(dealtFrom, level),
    })
    void openGame(
      deal.questions.map((question) => question.cityId),
      (stops) => {
        if (!makeRoomForNewGame(discardGameId)) return titleOnPlay
        const progress = session.storage.loadProgress()
        // The round may have ended meanwhile (in another tab, or with the answers of the game just discarded); a game
        // dealt from the old round would count nothing, so it is dealt again from the new one, with its own routes. The
        // same when the last played city changed, so the new game does not open with the city just played.
        const roundEnded = progress.levelRounds[level].number !== dealtFrom.levelRounds[level].number
        const lastCityChanged = (progress.lastPlayedCity?.cityId ?? null) !== (dealtFrom.lastPlayedCity?.cityId ?? null)
        if (roundEnded || lastCityChanged) return () => startLevel(level, null)
        const game = startLevelGame({
          deal,
          stops: [...stops.values()],
          gameId: crypto.randomUUID(),
          startedAtMs: nextGameStart(progress, Date.now()),
          progress,
          catalog,
          // Easy has no countdown; Hard and Expert follow the setting.
          untimed: session.settings.untimed || !levelIsTimed(level),
          random: Math.random,
        })
        return beginGame(game)
      },
    )
  }

  function startDaily(discardGameId: string | null): void {
    const challenge = dailyChallenge(catalog, utcDateOf(Date.now()))
    // Another tab may have finished today's challenge since the overview was drawn, or while the routes load.
    const doneToday = () => challenge !== null && hasDailyResult(session.storage.loadDailyScores(), challenge.utcDate)
    if (challenge === null || doneToday()) return openDaily()
    void openGame(
      challenge.slots.map((slot) => slot.cityId),
      (stops) => {
        if (doneToday()) return openDaily
        if (!makeRoomForNewGame(discardGameId)) return titleOnPlay
        const progress = session.storage.loadProgress()
        const game = startDailyGame({
          challenge,
          stops: [...stops.values()],
          gameId: crypto.randomUUID(),
          startedAtMs: nextGameStart(progress, Date.now()),
          progress,
          catalog,
          untimed: session.settings.untimed,
        })
        return beginGame(game)
      },
    )
  }

  /** Saves the new game, which counts its start, and reports a new game, not a restored one. */
  function beginGame(game: GameState): GameState {
    session.storage.startGame(game)
    session.adapter.track({ name: 'game_started', mode: gameMode(game), resumed: false })
    return game
  }

  function openLevels(): void {
    showWindow(renderLevels, ['level-easy', 'window-close'])
  }

  function renderLevels(): HTMLElement {
    const progress = session.storage.loadProgress()
    const active = session.storage.loadActiveGame()
    return levelsScreen({
      levels: levels.map((level) => {
        const stats = levelStats(progress, level)
        return {
          level,
          unlocked: isLevelUnlocked(progress, level),
          timeLimitSeconds: levelIsTimed(level) ? levelTimeLimitMs(level) / 1000 : null,
          round: levelRoundProgress(progress.levelRounds[level], level, catalog),
          stats,
          bestStars: stats.bestCorrect === null ? null : starsFor(stats.bestCorrect),
          continueQuestion: active?.kind === 'level' && active.level === level ? active.stopIndex + 1 : null,
        }
      }),
      hasActiveGame: active !== null,
      onPlay: (level, returnFocusId) => changeGame(returnFocusId, level, (discardGameId) => startLevel(level, discardGameId)),
      onContinue: continueGame,
      onClose: () => showTitle('title-levels'),
      onHome: goHome,
    })
  }

  function openMap(): void {
    showWindow(renderMap, ['window-close'])
  }

  function renderMap(): HTMLElement {
    const progress = session.storage.loadProgress()
    return mapScreen({
      cities: mapCities(progress, catalog),
      // A player with a postcard from the previous version has already filled a city.
      isNewPlayer: progress.playedQuestionIds.length === 0 && earnedPieces(progress, catalog).length === 0,
      locale: session.settings.locale,
      onOpenCity: openCityDetail,
      onClose: () => showTitle('title-map'),
      onHome: goHome,
    })
  }

  function openCityDetail(cityId: string, returnFocusId: string): void {
    const entry = mapCities(session.storage.loadProgress(), catalog).find(({ city }) => city.id === cityId)
    if (!entry) return
    const dialog = openDialog({
      labelledBy: cityDetailTitleId,
      content: cityDetailWindow({
        entry,
        locale: session.settings.locale,
        onOpenQuestion: (questionId, tileFocusId) => openQuestionReview(cityId, questionId, tileFocusId),
        onClose: () => dialog.close(),
        onHome: homeFromDialog,
      }),
      returnFocusId,
      onClosed: () => undefined,
    })
  }

  /** A played question over the city detail. Its route loads first; a failed load can be tried again. */
  function openQuestionReview(cityId: string, questionId: string, returnFocusId: string): void {
    const city = catalog.cities.find((candidate) => candidate.id === cityId)
    const level = levels.find((candidate) => city?.questionIds[candidate].includes(questionId))
    if (!city || !level) return
    const correct = session.storage.loadProgress().correctQuestionIds.includes(questionId)
    const content = (state: QuestionReviewState) =>
      questionReviewWindow({ city, level, correct, state, locale: session.settings.locale, onRetry: load, onClose: () => dialog.close(), onHome: homeFromDialog })
    const dialog = openDialog({ labelledBy: questionReviewTitleId, content: content({ status: 'loading' }), returnFocusId, onClosed: () => undefined })
    function load(): void {
      dialog.replaceContent(content({ status: 'loading' }))
      Promise.all([loadStops([cityId]), loadPlaceholderSceneIds()]).then(
        ([stops, placeholderSceneIds]) => {
          const stop = stops.get(questionId)
          dialog.replaceContent(content(stop ? { status: 'ready', stop, placeholder: placeholderSceneIds.has(questionId) } : { status: 'error' }))
        },
        () => dialog.replaceContent(content({ status: 'error' })),
      )
    }
    load()
  }

  function openCollection(): void {
    showWindow(renderCollection, ['window-close'])
  }

  function renderCollection(): HTMLElement {
    const progress = session.storage.loadProgress()
    return collectionScreen({
      catalog,
      cards: collection(progress, catalog),
      totals: titleTotals(progress, session.storage.loadDailyScores(), catalog, utcDateOf(Date.now())),
      locale: session.settings.locale,
      onOpenCard: openPostcard,
      onClose: () => showTitle('title-collection'),
      onHome: goHome,
    })
  }

  function openPostcard(cityId: string, returnFocusId: string): void {
    const city = catalog.cities.find((candidate) => candidate.id === cityId)
    const card = collection(session.storage.loadProgress(), catalog).find((candidate) => candidate.cityId === cityId)
    if (!city || !card) return
    const dialog = openDialog({
      labelledBy: postcardTitleId,
      content: postcardWindow({ city, card, locale: session.settings.locale, onClose: () => dialog.close(), onHome: homeFromDialog }),
      returnFocusId,
      onClosed: () => undefined,
    })
  }

  const rewardServices = { storage: session.storage, adapter: session.adapter, feedback: session.feedback }

  function shopState(): ShopState {
    const rewards = session.storage.loadRewards()
    return { balance: rewards.balance, ownedIds: rewards.ownedItemIds, used: rewards.appearance }
  }

  /**
   * The shop opens from the title, or from the summary's row toward the next reward with that item in the preview; × goes
   * back to where it came from.
   */
  function openShop(itemId: string | null, from: GameCompletion | null): void {
    const state = shopState()
    shopSelected = itemId ?? session.storage.loadRewards().goal?.itemId ?? state.used.marker
    showWindow(() => renderShop(from), [`shop-${shopSelected}`, 'window-close'])
  }

  function renderShop(from: GameCompletion | null): HTMLElement {
    shop?.stopNumbers()
    const next = shopScreen({
      ...shopState(),
      selectedId: shopSelected,
      sceneSrc: `${import.meta.env.BASE_URL}scenes/PAR05.webp`,
      onChoose: (chosen) => {
        shopSelected = chosen
        session.feedback.play('choice')
      },
      onBuy: (bought) => {
        const outcome = buyCosmetic(rewardServices, bought)
        const state = shopState()
        const item = t(`appearance.${bought}` as MessageKey)
        // A purchase another tab made or a balance that fell meanwhile leaves the shop showing the real state.
        const announce = outcome.status === 'bought' ? `${t('shop.bought', { item })} ${plural('summary.balanceSpoken', state.balance)}` : t('shop.refreshed')
        shop?.update(state, { announce, boughtId: outcome.status === 'bought' ? bought : undefined, animate: !reducedMotion(session) })
        showStorageNoticeOnce()
      },
      onUse: (chosen) => {
        const used = useCosmetic(rewardServices, chosen)
        shop?.update(shopState(), { announce: used ? t('shop.nowUsing', { item: t(`appearance.${chosen}` as MessageKey) }) : t('shop.refreshed'), animate: false })
        showStorageNoticeOnce()
      },
      onClose: () => (from ? showWindow(() => renderSummary(from), ['summary-shop', 'summary-next']) : showTitle('title-shop')),
    })
    shop = next
    return next.element
  }

  /**
   * The window of the daily reward over the title, the first time the title shows on a new UTC day from the second day
   * of playing. "Claim", × and Escape take the base through the save, which claims a day once whatever tab asks; the video
   * pays double instead. The day is read again when the claim is made, so a day that turned under the window is the day
   * that is claimed, and the window says what the save paid. A window whose day turned draws the new offer, and a video
   * asked for the old one does not start, so nobody watches it for another amount than the button said.
   */
  function openDailyReward(): void {
    if (dailyRewardOpen || topDialog() !== null) return
    const offer = session.storage.dailyRewardOffer(utcDateOf(Date.now()))
    if (offer === null) return
    dailyRewardOpen = true
    const videoOffered = session.adapter.rewardedAdsOffered()
    let claimed = false
    let view: DailyRewardWindow | null = null
    let dialog: OpenDialog | null = null
    let closing: ReturnType<typeof setTimeout> | undefined
    const keys = new AbortController()

    const today = (): string => utcDateOf(Date.now())
    let shownOffer = offer
    /** Draws today's offer when it is not the one on screen; `null` when the day is claimed already. */
    const showTodaysOffer = (): DailyRewardOffer | null => {
      const current = session.storage.dailyRewardOffer(today())
      if (current !== null && current.day !== shownOffer.day) {
        shownOffer = current
        view?.showOffer(current, session.storage.loadRewards().balance)
      }
      return current
    }
    /** The day of the series claimed today, which the offer of tomorrow follows; a reward claimed in another tab has no other trace here. */
    const claimedDay = (): number => {
      const tomorrow = session.storage.dailyRewardOffer(utcDateOf(Date.now() + dayMs))
      return tomorrow === null ? shownOffer.day : tomorrow.day === 1 ? dailyRewardSeries.length : tomorrow.day - 1
    }
    let message = ''
    let messageRead = false
    /** `promised` is the amount on the button; a claim that paid another one stays on screen long enough to be read. */
    const finish = (result: DailyResult, promised: number): void => {
      claimed = true
      const { balance } = session.storage.loadRewards()
      message = `${result.status === 'claimed' ? t('dailyReward.claimed', { coins: result.coins }) : t('dailyReward.claimedElsewhere')} ${plural('summary.balanceSpoken', balance)}`
      view?.showClaimed({ day: result.status === 'claimed' ? result.day : claimedDay(), balance, message }, !reducedMotion(session))
      showStorageNoticeOnce()
      const asPromised = result.status === 'claimed' && result.coins === promised
      closing = setTimeout(
        () => {
          messageRead = !asPromised
          dialog?.close()
        },
        !asPromised ? unexpectedClaimMs : reducedMotion(session) ? 100 : 800,
      )
    }
    const claimBase = (): void => {
      if (claimed || videoWait.active) return
      const promised = shownOffer.coins
      showTodaysOffer()
      finish(claimDaily(rewardServices, today(), 'coins'), promised)
    }
    const closeOrClaim = (): void => {
      if (claimed) dialog?.close()
      else claimBase()
    }
    const claimWithVideo = (): void => {
      if (claimed) return
      const asked = shownOffer
      // Another tab may have claimed the day since the window opened; a video would then pay nothing.
      if (showTodaysOffer() === null) return finish({ status: 'settled' }, asked.videoCoins)
      if (shownOffer !== asked) return
      videoWait.play<DailyResult>({
        returnFocusId: 'daily-video',
        unavailableText: 'dailyReward.unavailable.text',
        request: (handlers) => requestDailyVideo({ ...rewardServices, today, attemptId: crypto.randomUUID(), ...handlers }),
        done: (result) => finish(result, asked.videoCoins),
        notPlayed: () => {
          if (session.adapter.rewardedAdsOffered()) return
          view?.withdrawVideo()
          topDialog()?.querySelector<HTMLElement>('[data-focus-id="daily-claim"]')?.focus()
        },
      })
    }

    view = dailyRewardWindow({ offer, balance: session.storage.loadRewards().balance, videoOffered, onClaim: claimBase, onClose: closeOrClaim, onVideo: claimWithVideo })
    const midnight = setTimeout(() => {
      if (!claimed) showTodaysOffer()
    }, dayMs - (Date.now() % dayMs))
    // Escape claims the base like ×; the window of a video in progress has its own blocked keys on top.
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || topDialog()?.getAttribute('aria-labelledby') !== dailyRewardTitleId) return
        event.preventDefault()
        event.stopImmediatePropagation()
        if (!event.repeat) closeOrClaim()
      },
      { capture: true, signal: keys.signal },
    )
    dialog = openDialog({
      labelledBy: dailyRewardTitleId,
      content: view.content,
      returnFocusId: 'title-play',
      className: 'help-window game-window daily-reward-window',
      // A Back gesture during a video may close this window together with the one of the wait.
      holdsOpen: () => videoWait.active,
      onClosed: () => {
        keys.abort()
        clearTimeout(midnight)
        dialog = null
        dailyRewardOpen = false
        // The browser closed the window itself (the Back gesture of a phone): the base is claimed, nothing is lost.
        if (!claimed) finish(claimDaily(rewardServices, today(), 'coins'), shownOffer.coins)
        view?.stopNumbers()
        clearTimeout(closing)
        if (!messageRead) announce(message)
        showStorageNoticeOnce()
        showTitleCoins()
      },
    })
    // The window opens by itself, so the main button has the focus without a ring until a key moves it.
    const main = topDialog()?.querySelector<HTMLElement>('[data-focus-id="daily-claim"]')
    main?.blur()
    main?.focus({ focusVisible: false })
    if (videoOffered) session.adapter.track({ name: 'rewarded_ad_offered', placement: 'daily' })
  }

  function openDaily(): void {
    showWindow(renderDaily, ['daily-start', 'window-close'])
  }

  /** The UTC date is taken when the overview is drawn and again at Start. */
  function renderDaily(): HTMLElement {
    const utcDate = utcDateOf(Date.now())
    const scores = session.storage.loadDailyScores()
    const active = session.storage.loadActiveGame()
    const challenge = dailyChallenge(catalog, utcDate)
    let state: DailyOverviewState
    if (challenge === null) state = { status: 'notOffered', firstUtcDate: catalog.versions[0].effectiveUtcDate }
    // A daily game belongs to the day it started, so it is continued whatever today's date.
    else if (active?.kind === 'daily') state = { status: 'inProgress', question: active.stopIndex + 1 }
    else if (hasDailyResult(scores, utcDate)) {
      const score = scores[utcDate]
      const cities = score.questionCount === challenge.slots.length ? (playedDailyCities(score) ?? dailyCities(challenge, score.correct)) : null
      state = { status: 'done', correct: score.correct, questionCount: score.questionCount, cities }
    } else state = { status: 'available' }
    return dailyScreen({
      utcDate,
      state,
      streak: dailyStreak(scores, utcDate),
      locale: session.settings.locale,
      playText: playText(),
      onStart: () => changeGame('daily-start', 'daily', startDaily),
      onContinue: continueGame,
      onPlay: playOrContinue,
      onClose: () => showTitle('title-daily'),
      onHome: goHome,
    })
  }

  /**
   * The cities of the day's game right and wrong as saved with its score. `null` for a score saved without its slot
   * results, or naming a city this catalog does not have, which `dailyCities` then infers from the progress.
   */
  function playedDailyCities(score: DailyScore): DailyCity[] | null {
    if (score.questions === undefined) return null
    const cities: DailyCity[] = []
    for (const { cityId, outcome } of score.questions) {
      const city = catalog.cities.find((candidate) => candidate.id === cityId)
      if (city === undefined) return null
      cities.push({ name: city.name[session.settings.locale], correct: outcome === 'correct' })
    }
    return cities
  }

  /**
   * Today's cities right and wrong for a score saved without its slot results, as far as the progress can tell: the
   * verdicts come from the questions ever answered right, and only a certain one is shown.
   * - As many ever right as today's score: exactly those were right today, the rest wrong.
   * - More ever right: a question right in an earlier game may have been wrong today, so those have no verdict; one
   *   never answered right was wrong today.
   * - Fewer ever right, or a question of today's slots never played (a damaged progress section, or a schedule that
   *   changed since the day was played): nothing is certain, so no city has a verdict.
   */
  function dailyCities(challenge: DailyChallenge, correctToday: number): DailyCity[] {
    const progress = session.storage.loadProgress()
    const everRight = new Set(progress.correctQuestionIds)
    const played = new Set(progress.playedQuestionIds)
    const everRightCount = challenge.slots.filter((slot) => everRight.has(slot.questionId)).length
    const allPlayed = challenge.slots.every((slot) => played.has(slot.questionId))
    const verdict = (questionId: string): boolean | null => {
      if (!allPlayed || everRightCount < correctToday) return null
      if (everRight.has(questionId)) return everRightCount === correctToday ? true : null
      return false
    }
    return challenge.slots.map((slot) => ({
      name: (catalog.cities.find((city) => city.id === slot.cityId) as CatalogCity).name[session.settings.locale],
      correct: verdict(slot.questionId),
    }))
  }

  /** The end of a game: the game screen goes and the summary shows what the completion saved. */
  function finishGame(completion: GameCompletion): void {
    activePlay?.dispose()
    activePlay = null
    summaryEntering = true
    showWindow(() => renderSummary(completion), ['summary-next'])
    if (doubleOffer(session.storage, session.adapter, completion.game.gameId) > 0) session.adapter.track({ name: 'rewarded_ad_offered', placement: 'double' })
    // Rewards that did not reach the store are kept for this session only, so the player hears about it here.
    showStorageNoticeOnce()
  }

  /**
   * The coins and the balance are read from the save, not from the completion: another tab may have doubled the game, or
   * the store may have failed, and the summary tells what the player really has.
   */
  function renderSummary(completion: GameCompletion): HTMLElement {
    const { game, summary } = completion
    const level = summary.level
    const rewards = session.storage.loadRewards()
    const entering = summaryEntering && !reducedMotion(session)
    summaryEntering = false
    const card = coinCard({
      coins: summaryCoins(session.storage, game.gameId, summary.coins),
      balance: rewards.balance,
      goal: rewards.goal,
      doubleBonus: doubleOffer(session.storage, session.adapter, game.gameId),
      sceneSrc: `${import.meta.env.BASE_URL}scenes/${summary.questions[summary.questions.length - 1].questionId}.webp`,
      runUp: entering ? { delayMs: coinRunUpDelayMs(summary.stars) } : null,
      onDouble: () => startDouble(completion),
      onShop: (itemId) => openShop(itemId, completion),
    })
    summaryCard?.stopNumbers()
    summaryCard = card
    return gameSummaryScreen({
      summary,
      catalog,
      dailyStreak: dailyStreak(session.storage.loadDailyScores(), utcDateOf(Date.now())),
      locale: session.settings.locale,
      nextText: level === null ? playText() : t('summary.nextGame', { level: t(`play.difficulty.${level}`) }),
      coinCard: card.element,
      onNext: () =>
        level === null ? playOrContinue() : changeGame('summary-next', level, (discardGameId) => startLevel(level, discardGameId)),
      onLevels: openLevels,
      onCollection: openCollection,
      onClose: () => showTitle('title-play'),
    })
  }

  /** "Double" asks for the rewarded video over a blocked summary; the offer stays after a video that was not played. */
  function startDouble(completion: GameCompletion): void {
    const { gameId } = completion.game
    // Another tab may have doubled the game since the summary was drawn; a video would then add nothing.
    if (session.storage.loadGameCoins(gameId)?.doubled) return showDoubled(completion, false)
    videoWait.play<DoubleResult>({
      returnFocusId: 'summary-double',
      unavailableText: 'summary.unavailable.text',
      request: (handlers) => requestDouble({ storage: session.storage, adapter: session.adapter, feedback: session.feedback, gameId, attemptId: crypto.randomUUID(), ...handlers }),
      done: (result) => showDoubled(completion, result.status === 'doubled'),
      notPlayed: () => {
        if (session.adapter.rewardedAdsOffered()) return
        summaryCard?.withdrawDouble()
        screenSlot.querySelector<HTMLElement>('[data-focus-id="summary-next"]')?.focus()
      },
    })
  }

  /** The summary after a doubling: the stored coins and balance, and the focus on "Next game". */
  function showDoubled(completion: GameCompletion, animate: boolean): void {
    const rewards = session.storage.loadRewards()
    summaryCard?.showDoubled(
      { coins: summaryCoins(session.storage, completion.game.gameId, completion.summary.coins), balance: rewards.balance, goal: rewards.goal },
      animate && !reducedMotion(session),
    )
    screenSlot.querySelector<HTMLElement>('[data-focus-id="summary-next"]')?.focus()
    // A bonus that did not reach the store is kept for this session only.
    showStorageNoticeOnce()
  }

  function continueGame(): void {
    const stored = session.storage.loadActiveGame()
    if (stored === null) return showTitle('title-play')
    const cityIds = stored.stops.map((question) => question.cityId)
    if (!cityIds.every((cityId) => catalog.cities.some((city) => city.id === cityId))) return removeMismatchedGame()
    void openGame(cityIds, (stops) => {
      // While the routes loaded, the game may have been finished, discarded or replaced in another tab.
      const active = session.storage.loadActiveGame()
      if (active?.gameId !== stored.gameId) return titleOnPlay
      if (!gameMatchesStops(active, stops)) return removeMismatchedGame
      const game = session.storage.resumeGame()
      if (game === null) return titleOnPlay
      session.adapter.track({ name: 'game_started', mode: gameMode(game), resumed: true })
      return game
    })
  }

  /**
   * A saved game that names a city, stop or choice this build does not have cannot be played. Only that game goes,
   * without `game_left`, since the player never left it; progress and daily scores stay, and the player hears why once.
   */
  function removeMismatchedGame(): void {
    const game = session.storage.resumeGame()
    if (game !== null) session.storage.discardGame(game)
    showTitle('title-play')
    showGameRemovedNoticeOnce()
  }

  /**
   * Routes load only when a game starts or continues, so the title never downloads one: the routes of the game's cities,
   * each its own chunk. Leaving the screen while they load (×, Escape, Home) cancels the start. Of two starts made while
   * loading, the first to load shows its screen and so cancels the other, so only one game begins.
   */
  async function openGame(cityIds: readonly string[], begin: (stops: ReadonlyMap<string, Stop>) => GameStart): Promise<void> {
    // No game may start under the video that doubles the last one.
    if (videoWait.active) return
    // The game or the error screen replaces the screen below, so no window may stay open over it.
    closeDialogs()
    const shownBefore = shownScreens
    let stops: ReadonlyMap<string, Stop>
    let placeholderSceneIds: ReadonlySet<string>
    // The routes and then the first scene come before any music. Unless the route fails or settings keep the start
    // waiting, the hold ends only after the game screen has taken its own for the first scene, so no music request
    // starts in between.
    const releaseMusicDownloads = session.feedback.holdMusicDownloads()
    // The title's music plays on while the route loads; the game track is the first to download after the scene.
    session.feedback.prefetchMusicTrack('game')
    try {
      setRouteLoading(1)
      try {
        ;[stops, placeholderSceneIds] = await Promise.all([loadStops(cityIds), loadPlaceholderSceneIds()])
      } catch {
        releaseMusicDownloads()
        // The error screen, like the game, waits for settings opened while the route loaded, so no window stays over it.
        if (settingsDialog) await settingsClosed()
        setRouteLoading(-1)
        if (shownScreens !== shownBefore) return
        // The player sees the failure and can try again; the game, if any, stays saved as it was.
        showScreen(() => routeErrorScreen({ onRetry: () => void openGame(cityIds, begin), onHome: goHome }))
        screenSlot.querySelector<HTMLElement>('[data-focus-id="route-retry"]')?.focus()
        return
      }
      // Settings opened over the title while the route loaded; Home there leaves the screen and so cancels the start.
      // Nothing loads while they stay open, so the music may.
      if (settingsDialog) {
        releaseMusicDownloads()
        await settingsClosed()
      }
      setRouteLoading(-1)
      if (shownScreens !== shownBefore) return
      // Another tab may have left a finished game while the routes loaded; it is completed, never discarded or continued.
      completeGameFinishedElsewhere()
      const start = begin(stops)
      showStorageNoticeOnce()
      if (typeof start === 'function') return start()
      activePlay = startPlay({
        session,
        catalog,
        stops,
        placeholderSceneIds,
        game: start,
        mount: (screen) => showScreen(() => screen),
        openSettings,
        goHome,
        finished: finishGame,
        portalFreed,
      })
      // Every screen of the game (question, result, scene loading and error, pause, zoom, skip) plays the game track.
      session.feedback.setMusicTrack('game')
    } finally {
      releaseMusicDownloads()
    }
  }

  /**
   * `aria-busy` tells assistive technology that the screen waits for a route; leaving the screen ends that. Tests see
   * from `data-route-loading` when every started load, cancelled ones included, has been handled.
   */
  function setRouteLoading(change: 1 | -1): void {
    loadingRoutes += change
    root.toggleAttribute('data-route-loading', loadingRoutes > 0)
    if (change === 1) root.setAttribute('aria-busy', 'true')
    else if (loadingRoutes === 0) root.removeAttribute('aria-busy')
  }

  completeGameFinishedElsewhere()
  applySettings()
  root.replaceChildren(noticeSlot, screenSlot)
  showTitle()
  showFormatNotice()
  showStorageNoticeOnce()
}
