// The mockup's rules of variant A (docs/game/NAVRH-MIX.md) on one shared state, without the DOM, so the screens of the
// mockup all read the same answers. Rounds, seeds and saving are simplified: games are picked deterministically, so
// every reload starts from the same state.
window.MockupModel = (() => {
  const data = window.MOCKUP_DATA
  const cityById = new Map(data.cities.map((city) => [city.id, city]))
  const stop = (id) => data.stops[id]

  const levels = {
    // `game` and `gameAccusative` decline the level with "hra": "Expertní hra dokončena", "začít lehkou hru".
    L: { name: 'Lehká', game: 'Lehká', gameAccusative: 'lehkou', time: 25, total: 80, stamp: 'bronze' },
    T: { name: 'Těžká', game: 'Těžká', gameAccusative: 'těžkou', time: 20, total: 80, stamp: 'silver' },
    E: { name: 'Expert', game: 'Expertní', gameAccusative: 'expertní', time: 18, total: 40, stamp: 'gold' },
  }
  const levelOrder = ['L', 'T', 'E']
  const stampOrder = ['bronze', 'silver', 'gold']
  const stampLevel = { bronze: 'L', silver: 'T', gold: 'E' }
  const gameLength = 10
  const neededPerStamp = 2
  const dailySlots = ['L', 'L', 'T', 'T', 'E']
  /** Correct answers a game needs to unlock the next level: 1 ★ for Těžká, 2 ★ for Expert. */
  const unlockScore = { L: 4, T: 7 }
  const unlockNext = { L: 'T', T: 'E' }

  const today = { label: '30. listopadu' }
  /** Today's daily challenge, the same for every player: five cities in the slots Lehká, Lehká, Těžká, Těžká, Expert. */
  const dailyToday = ['CPH02', 'LIS03', 'VIE06', 'HEL07', 'MAD09']
  /** The first Lehká game of a new player, with the flag question PAR02 as the third. */
  const firstEasyGame = ['ROM01', 'DUB02', 'PAR02', 'B04', 'WAW03', 'OSL02', 'P02', 'AMS02', 'REY02', 'MAD02']

  /** Flag questions: the city stays hidden until the result (NAVRH-MIX.md, Jedna hra). */
  const hidesCity = (id) => id === 'PAR02' || id === 'P01'

  function hash(text) {
    let value = 0x811c9dc5
    for (let index = 0; index < text.length; index++) {
      value ^= text.charCodeAt(index)
      value = Math.imul(value, 0x01000193) >>> 0
    }
    return value
  }

  function starsFor(score) {
    return score >= 9 ? 3 : score >= 7 ? 2 : score >= 4 ? 1 : 0
  }

  function createState() {
    return {
      correct: new Set(),
      played: new Set(),
      rounds: { L: { number: 1, done: new Set() }, T: { number: 1, done: new Set() }, E: { number: 1, done: new Set() } },
      stats: { L: { games: 0, best: null }, T: { games: 0, best: null }, E: { games: 0, best: null } },
      starsTotal: 0,
      unlocked: new Set(['L']),
      lastLevel: null,
      lastCityId: null,
      gamesStarted: 0,
      game: null,
      daily: { streak: 0, result: null, outcomes: null, game: null },
      lastSummary: null,
      /** "city:stamp" keys the last summary announced, marked as new on the map and in the collection. */
      fresh: new Set(),
    }
  }

  function cityProgress(state, cityId) {
    const byLevel = { L: 0, T: 0, E: 0 }
    for (const id of cityById.get(cityId).stops) if (state.correct.has(id)) byLevel[stop(id).level] += 1
    const has = (stamp) => byLevel[stampLevel[stamp]] >= neededPerStamp
    return {
      correct: byLevel.L + byLevel.T + byLevel.E,
      byLevel,
      bronze: has('bronze'),
      silver: has('silver'),
      gold: has('gold'),
      count: (stamp) => Math.min(byLevel[stampLevel[stamp]], neededPerStamp),
    }
  }

  function totals(state) {
    let postcards = 0
    let pieces = 0
    for (const city of data.cities) {
      const progress = cityProgress(state, city.id)
      if (progress.bronze) postcards += 1
      for (const stamp of stampOrder) if (progress[stamp]) pieces += 1
    }
    return { postcards, pieces, cities: data.cities.length, stars: state.starsTotal, streak: state.daily.streak }
  }

  function playableIds(cityId, level) {
    return cityById.get(cityId).stops.filter((id) => stop(id).level === level && !stop(id).leftOut)
  }

  /**
   * Ten different cities that still have a question in the level's round, the fullest first, one question each, in a
   * seeded order whose first city differs from the city of the last answered question.
   */
  function pickLevelGame(state, level) {
    const round = state.rounds[level]
    if (level === 'L' && state.stats.L.games === 0 && round.done.size === 0 && state.lastCityId === null) return [...firstEasyGame]
    const available = () =>
      data.cities.map((city) => ({ cityId: city.id, ids: playableIds(city.id, level).filter((id) => !round.done.has(id)) })).filter((entry) => entry.ids.length > 0)
    let entries = available()
    // Simplified end of a round: the mockup starts the next round instead of topping the game up from it.
    if (entries.length < gameLength) {
      round.number += 1
      round.done = new Set()
      entries = available()
    }
    const seed = `${level}:${state.gamesStarted}`
    entries.sort((first, second) => second.ids.length - first.ids.length || hash(seed + first.cityId) - hash(seed + second.cityId))
    const items = entries
      .slice(0, gameLength)
      .map((entry) => entry.ids[hash(`${seed}:${entry.cityId}`) % entry.ids.length])
      .sort((first, second) => hash(seed + first) - hash(seed + second))
    if (stop(items[0]).city === state.lastCityId) items.push(items.shift())
    return items
  }

  function newGame(kind, level, items) {
    return {
      kind,
      level,
      items,
      index: 0,
      phase: 'question',
      outcomes: [],
      choices: [],
      timeLeft: levels[stop(items[0]).level].time,
      fiftyUsed: false,
      extraTimeUsed: false,
      removed: [],
      streak: 0,
      bestStreak: 0,
      newItems: [],
      /** What the last answer added to the collection. */
      answerNews: [],
    }
  }

  function startLevelGame(state, level, items = pickLevelGame(state, level)) {
    state.gamesStarted += 1
    state.game = newGame('level', level, items)
    state.lastLevel = level
    return state.game
  }

  function startDaily(state) {
    state.daily.game = newGame('daily', null, [...dailyToday])
    return state.daily.game
  }

  function currentStop(game) {
    return stop(game.items[game.index])
  }

  /** `choice` is the index of the chosen option, `null` when the time ran out. */
  function answer(state, game, choice) {
    const current = currentStop(game)
    const before = cityProgress(state, current.city)
    const outcome = choice === null ? 'timeout' : choice === current.correct ? 'correct' : 'wrong'
    state.played.add(current.id)
    if (outcome === 'correct') state.correct.add(current.id)
    if (game.kind === 'level') state.rounds[current.level].done.add(current.id)
    state.lastCityId = current.city
    game.streak = outcome === 'correct' ? game.streak + 1 : 0
    game.bestStreak = Math.max(game.bestStreak, game.streak)
    const after = cityProgress(state, current.city)
    game.answerNews = stampOrder.filter((stamp) => !before[stamp] && after[stamp]).map((stamp) => ({ cityId: current.city, stamp }))
    game.newItems.push(...game.answerNews)
    game.outcomes.push(outcome)
    game.choices.push(choice)
    game.phase = 'result'
    return outcome
  }

  function useFifty(game) {
    const current = currentStop(game)
    const wrong = [0, 1, 2, 3].filter((index) => index !== current.correct)
    const kept = wrong[hash(current.id) % wrong.length]
    game.removed = wrong.filter((index) => index !== kept)
    game.fiftyUsed = true
  }

  function useExtraTime(game) {
    game.timeLeft += 10
    game.extraTimeUsed = true
  }

  /** Moves to the next question; returns the summary after the last one. */
  function next(state, game) {
    if (game.index < game.items.length - 1) {
      game.index += 1
      game.phase = 'question'
      game.removed = []
      game.timeLeft = levels[currentStop(game).level].time
      return null
    }
    return finish(state, game)
  }

  function nearestGoals(state) {
    const goals = []
    for (const stamp of stampOrder) {
      for (const city of data.cities) {
        const progress = cityProgress(state, city.id)
        if (!progress[stamp] && progress.count(stamp) === neededPerStamp - 1) goals.push({ cityId: city.id, stamp })
      }
    }
    return goals.slice(0, 3)
  }

  function finish(state, game) {
    const score = game.outcomes.filter((outcome) => outcome === 'correct').length
    const summary = {
      kind: game.kind,
      level: game.level,
      items: game.items,
      outcomes: game.outcomes,
      score,
      total: game.items.length,
      bestStreak: game.bestStreak,
      newItems: game.newItems,
      unlocked: null,
    }
    if (game.kind === 'level') {
      const stars = starsFor(score)
      const stats = state.stats[game.level]
      stats.games += 1
      if (!stats.best || score > stats.best.score) stats.best = { score, stars }
      state.starsTotal += stars
      summary.stars = stars
      const nextLevel = unlockNext[game.level]
      if (nextLevel && score >= unlockScore[game.level] && !state.unlocked.has(nextLevel)) {
        state.unlocked.add(nextLevel)
        summary.unlocked = nextLevel
      }
      state.game = null
    } else {
      state.daily.result = score
      state.daily.outcomes = game.outcomes
      state.daily.streak += 1
      state.daily.game = null
    }
    summary.goals = nearestGoals(state)
    state.lastSummary = summary
    state.fresh = new Set(game.newItems.map((item) => `${item.cityId}:${item.stamp}`))
    return summary
  }

  /** Plays a whole game with the given wrong positions, as the preset history does. */
  function playThrough(state, game, wrong = []) {
    let summary = null
    while (!summary) {
      const current = currentStop(game)
      answer(state, game, wrong.includes(game.index) ? (current.correct + 1) % 4 : current.correct)
      summary = next(state, game)
    }
    return summary
  }

  function newPlayer() {
    return createState()
  }

  /**
   * A player a few sessions in: four Lehká games, two Těžká (the second unlocks Expert), two Expert, three daily
   * challenges before today and a Těžká game saved at question 4. Built by playing the games through the same rules, so
   * every number on every screen agrees.
   */
  function returningPlayer() {
    const state = createState()
    const level = (code, wrong, items) => playThrough(state, startLevelGame(state, code, items), wrong)
    const daily = (items, wrong) => {
      state.daily.game = newGame('daily', null, items)
      playThrough(state, state.daily.game, wrong)
    }
    level('L', [2, 6])
    daily(['LON02', 'STO02', 'ROM06', 'ATH06', 'DUB09'], [3])
    level('L', [1, 4, 8])
    level('T', [0, 3, 5, 9])
    daily(['REY03', 'BRA02', 'LON05', 'ROM07', 'DUB10'], [2])
    level('L', [5])
    level('T', [6, 8])
    daily(['OSL04', 'B03', 'MAD06', 'P06', 'ROM10'], [1, 3])
    level('E', [1, 4, 7, 9])
    level('L', [0, 3, 7])
    // Picked by hand, so London keeps its Expert postcard stop LON10 unplayed.
    level('E', [5, 6, 8], ['OSL09', 'LIS09', 'ROM09', 'BRU09', 'AMS10', 'DUB10', 'LON09', 'VIE09', 'WAW09', 'BRA09'])
    const saved = startLevelGame(state, 'T')
    for (const position of [0, 1, 2]) {
      answer(state, saved, position === 1 ? (currentStop(saved).correct + 1) % 4 : currentStop(saved).correct)
      next(state, saved)
    }
    state.daily.result = null
    state.daily.outcomes = null
    state.lastSummary = null
    state.fresh = new Set()
    return state
  }

  return {
    data,
    levels,
    levelOrder,
    stampOrder,
    dailySlots,
    dailyToday,
    today,
    cityById,
    stop,
    hidesCity,
    cityProgress,
    totals,
    startLevelGame,
    startDaily,
    currentStop,
    answer,
    useFifty,
    useExtraTime,
    next,
    playThrough,
    pickLevelGame,
    newPlayer,
    returningPlayer,
  }
})()
