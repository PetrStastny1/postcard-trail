// Screens of the clickable mockup. Every screen is drawn from the shared state of model.js, so an answer given in a game
// or in the daily challenge shows on the levels, the map, the city detail, the collection and the title alike.
;(() => {
  const M = window.MockupModel
  const Europe = window.MockupEurope
  const { data, levels, stop, cityById } = M

  const device = document.getElementById('device')
  const gameRoot = document.getElementById('game')
  const live = document.getElementById('game-live')
  const panel = document.getElementById('mockup-panel')
  const sceneSrc = (id) => `../../../public/scenes/${id}.webp`
  const flightDuration = 400

  let state = M.newPlayer()
  let preset = 'new'
  let screen = { name: 'title' }
  /** Windows over the screen, the last one on top; each remembers the control that opened it. */
  let windows = []
  let flight = null
  let focusAfterRender = null
  let toastTimer = 0
  const options = { reducedMotion: false, clockStopped: false }

  /**
   * The cut of Europe around the 20 cities with a margin, in the whole outline's aspect ratio: without the empty
   * Atlantic and Russia the map and the flight have more room for the cities. The same cut for every flight, so it
   * never hints where a flag question's city lies.
   */
  const overviewView = (() => {
    const full = Europe.fullMapView
    const points = data.cities.map((city) => Europe.project(city))
    const margin = 16
    const xs = points.map((point) => point.x)
    const ys = points.map((point) => point.y)
    const aspect = full.width / full.height
    const height = Math.max((Math.max(...xs) - Math.min(...xs) + 2 * margin) / aspect, Math.max(...ys) - Math.min(...ys) + 2 * margin)
    const width = height * aspect
    const clamp = (value, size, limit) => Math.min(Math.max(value, 0), limit - size)
    return {
      x: clamp((Math.max(...xs) + Math.min(...xs)) / 2 - width / 2, width, full.width),
      y: clamp((Math.max(...ys) + Math.min(...ys)) / 2 - height / 2, height, full.height),
      width,
      height,
    }
  })()

  const icons = {
    close: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12" /></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M9 5v14M15 5v14" /></svg>',
    enlarge: '<svg viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M10 2h4" /></svg>',
    postcard: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>',
    seal: '<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="6" /><path d="m8.5 13.9-1.5 7.1 5-3 5 3-1.5-7.1" /></svg>',
  }

  const stampNames = { bronze: 'Pohlednice', silver: 'Stříbrné razítko', gold: 'Zlaté razítko' }
  const stampShort = { bronze: 'pohlednice', silver: 'stříbro', gold: 'zlato' }
  const stampNew = { bronze: 'Nová pohlednice', silver: 'Nové stříbrné razítko', gold: 'Nové zlaté razítko' }
  const stampCondition = { bronze: '2 lehké otázky správně', silver: '2 těžké otázky správně', gold: 'obě expertní otázky správně' }

  const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character])
  const icon = (name, className = '') => `<span class="icon ${className}" aria-hidden="true">${icons[name]}</span>`
  const cityName = (cityId) => cityById.get(cityId).name
  const levelName = (code) => levels[code].name
  const hidden = (text) => `<span class="visually-hidden">${escapeHtml(text)}</span>`
  const stars = (count) => `<span class="star-rating"><span aria-hidden="true">${'★'.repeat(count)}${'☆'.repeat(3 - count)}</span>${hidden(`${count} ze 3 hvězd`)}</span>`
  const reducedMotion = () => options.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches

  function plural(count, one, few, many) {
    return count === 1 ? one : count >= 2 && count <= 4 ? few : many
  }

  /** Pohlednice and the two stamps with their conditions and state, the same in the city detail and the card detail. */
  function stampLines(progress) {
    const lines = M.stampOrder.map((stamp) => {
      const status = progress[stamp] ? 'získáno' : `${progress.count(stamp)}/2`
      return `<li class="stamp-line" data-earned="${progress[stamp]}">${stampBadge(stamp, progress[stamp])}<span class="stamp-line-text"><span class="stamp-line-name">${stampNames[stamp]}</span><span class="stamp-line-condition">${stampCondition[stamp]}</span></span><span class="stamp-line-count">${hidden(', ')}${status}</span></li>`
    })
    return `<ul class="stamp-lines">${lines.join('')}</ul>`
  }

  /** Title and level screens offer the same next game: the saved one, else the last played level, else Lehká. */
  function playButton(focusId, className = 'primary') {
    const game = state.game
    return game
      ? `<button class="${className}" type="button" data-action="continue" data-focus-id="${focusId}">Pokračovat · ${levelName(game.level)} ${game.index + 1}/${game.items.length}</button>`
      : `<button class="${className}" type="button" data-action="play" data-focus-id="${focusId}">Hrát · ${levelName(state.lastLevel ?? 'L')}</button>`
  }

  function stampBadge(stamp, earned) {
    return `<span class="stamp" data-stamp="${stamp}" data-earned="${earned}">${icon(stamp === 'bronze' ? 'postcard' : 'seal')}</span>`
  }

  /** The three stamps of a city as symbols for the eye and as words for a screen reader. */
  function stampRow(progress) {
    const spoken = M.stampOrder.filter((stamp) => progress[stamp]).map((stamp) => stampShort[stamp])
    return `<span class="stamp-row"><span class="stamp-row-icons" aria-hidden="true">${M.stampOrder.map((stamp) => stampBadge(stamp, progress[stamp])).join('')}</span>${hidden(spoken.length ? `má: ${spoken.join(', ')}` : 'zatím bez pohlednice a razítek')}</span>`
  }

  /**
   * Today's bar on every window (src/ui/windowBar.ts): × on the left, the name, "Úvod" on the right. × goes back one
   * level (to the title from a screen, to the screen under a window, to the question from the pause); "Úvod" always
   * goes to the title, and from a game that keeps the game saved.
   */
  function windowBar(title, { closeAction = 'home', closeLabel = 'Zavřít', titleId = 'window-title' } = {}) {
    const close = `<button class="icon-button" type="button" data-action="${closeAction}" aria-label="${escapeHtml(closeLabel)}" data-focus-id="bar-close">${icons.close}</button>`
    const home = '<button class="window-home" type="button" data-action="home" data-focus-id="bar-home">Úvod</button>'
    return `<header class="window-bar">${close}<h2 class="window-title" id="${titleId}" tabindex="-1">${escapeHtml(title)}</h2>${home}</header>`
  }

  function windowScreen(className, title, content) {
    return `<div class="window-screen ${className}">${windowBar(title)}<div class="window-body">${content}</div></div>`
  }

  // ---------------------------------------------------------------- title

  const titleArt = `
<svg class="title-art" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <linearGradient id="title-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" class="title-sky-top" /><stop offset="0.6" class="title-sky-middle" /><stop offset="1" class="title-sky-bottom" />
    </linearGradient>
  </defs>
  <rect class="title-sky" width="1280" height="640" />
  <circle class="title-sun" cx="300" cy="230" r="70" />
  <path class="title-far" d="M0 560 L90 530 L170 545 L260 500 L360 530 L470 505 L560 540 L700 520 L760 545 L1060 520 L1160 540 L1280 515 V640 H0 Z" />
  <g class="title-tower">
    <path d="M815 600 L848 600 L886 440 L866 440 Z M985 600 L952 600 L914 440 L934 440 Z" />
    <path d="M868 432 L932 432 L916 300 L884 300 Z M886 292 L914 292 L904 150 L896 150 Z" />
    <rect x="856" y="428" width="88" height="14" /><rect x="874" y="290" width="52" height="10" /><rect x="889" y="140" width="22" height="10" />
    <path class="title-tower-line" d="M900 140 V100 M856 600 Q900 500 944 600" />
  </g>
  <path class="title-trees" d="M0 600 Q30 540 70 570 Q110 520 150 565 Q190 530 230 575 Q260 560 280 600 Z M1090 600 Q1120 550 1160 575 Q1200 535 1240 570 Q1265 555 1280 565 V600 Z" />
  <rect class="title-quay" y="600" width="1280" height="40" />
  <path class="title-quay-edge" d="M0 640 H1280" />
  <rect class="title-water" y="640" width="1280" height="160" />
  <g class="title-reflections">
    <path class="title-tower-reflection" d="M866 646 L934 646 L914 720 L886 720 Z M893 724 L907 724 L902 780 L898 780 Z" />
    <path class="title-shimmer" d="M120 670 H380 M560 700 H760 M840 668 H1020 M980 740 H1200 M200 760 H460" />
    <path class="title-shimmer title-shimmer-late" d="M60 720 H240 M460 664 H600 M700 760 H900 M1080 690 H1240" />
  </g>
  <g class="title-boat"><g class="title-boat-bob">
    <path class="title-boat-hull" d="M280 690 L500 690 L478 722 L300 722 Z" />
    <rect class="title-boat-cabin" x="320" y="662" width="140" height="28" rx="6" />
    <path class="title-boat-windows" d="M340 676 H360 M380 676 H400 M420 676 H440" />
    <path class="title-boat-wake" d="M250 728 H300 M480 728 H520" />
  </g></g>
</svg>`

  function titleScreen() {
    const totals = M.totals(state)
    const play = playButton('title-play', 'primary title-play')
    const tile = (action, label) => `<button class="secondary" type="button" data-action="${action}" data-focus-id="title-${action}">${label}</button>`
    const days = plural(totals.streak, 'den', 'dny', 'dní')
    return `<main class="title">
      <h1 class="logo"><svg class="logo-arc" viewBox="0 0 240 60" aria-hidden="true"><path d="M12 56 Q120 -22 228 56" /></svg><span class="logo-line">Postcard</span> <span class="logo-line">Trail</span></h1>
      <figure class="title-scene" role="img" aria-label="Loď na široké řece pod železnou příhradovou věží za soumraku">${titleArt}</figure>
      <div class="title-panel">
        ${play}
        <div class="title-menu">${tile('levels', 'Úrovně')}${tile('daily', 'Denní výzva')}${tile('map', 'Mapa')}${tile('collection', 'Sbírka')}${tile('settings', 'Nastavení')}</div>
        <ul class="title-progress" aria-label="Tvůj postup">
          <li><span aria-hidden="true">pohlednice ${totals.postcards}/${totals.cities}</span>${hidden(`Pohlednice ${totals.postcards} z ${totals.cities}`)}</li>
          <li><span aria-hidden="true">sbírka ${totals.pieces}/${totals.cities * 3}</span>${hidden(`Sbírka ${totals.pieces} z ${totals.cities * 3}`)}</li>
          <li><span aria-hidden="true">★ ${totals.stars}</span>${hidden(`${totals.stars} hvězd celkem`)}</li>
          <li>série ${totals.streak} ${days}</li>
        </ul>
      </div>
    </main>`
  }

  // ---------------------------------------------------------------- levels

  function levelsScreen() {
    const lockText = { T: 'Odemkne se za Lehkou hru s 1 ★', E: 'Odemkne se za Těžkou hru se 2 ★' }
    const cards = M.levelOrder.map((code) => {
      const level = levels[code]
      const round = state.rounds[code]
      const stats = state.stats[code]
      const open = state.unlocked.has(code)
      const best = stats.best ? `<span class="level-best"><span>nejlepší ${stats.best.score}/10</span>${stars(stats.best.stars)}</span>` : '<span class="level-best">zatím nehráno</span>'
      const games = stats.games ? ` · ${stats.games} ${plural(stats.games, 'hra', 'hry', 'her')}` : ''
      let action = ''
      if (open) {
        const here = state.game && state.game.level === code
        action = here
          ? `<button class="primary level-play" type="button" data-action="continue" data-focus-id="level-${code}">Pokračovat ${state.game.index + 1}/10</button>`
          : `<button class="${state.game ? 'secondary' : 'primary'} level-play" type="button" data-action="level-play" data-level="${code}" data-focus-id="level-${code}">Hrát</button>`
      }
      return `<li class="level-card" data-locked="${!open}">
        <div class="level-head">
          <h3 class="level-name">${open ? '' : icon('lock', 'level-lock')}${level.name}</h3>
          ${open ? best : ''}
        </div>
        <p class="level-facts">${level.time} s na otázku · kolo ${round.number} · ${round.done.size} z ${level.total}${games}</p>
        ${open ? action : `<p class="level-condition">${lockText[code]}</p>`}
      </li>`
    })
    return windowScreen('levels-screen', 'Úrovně', `<div class="levels"><p class="levels-intro">Každá hra má 10 otázek z 10 různých měst. Otázky se neopakují, dokud neprojdeš celé kolo úrovně.</p><ol class="level-list">${cards.join('')}</ol></div>`)
  }

  // ---------------------------------------------------------------- play

  function activeGame() {
    return screen.kind === 'daily' ? state.daily.game : state.game
  }

  function stakeText(game, current) {
    const stamp = levels[current.level].stamp
    const progress = M.cityProgress(state, current.city)
    if (game.phase === 'result' && game.answerNews.some((item) => item.stamp === stamp)) return { stamp, text: `${stampNew[stamp]}!`, done: true }
    if (progress[stamp]) return { stamp, text: `${stampNames[stamp]} už máš`, done: true }
    return { stamp, text: `${stampNames[stamp]} ${progress.count(stamp)}/2`, done: false }
  }

  function playScreen() {
    const game = activeGame()
    const current = M.currentStop(game)
    const total = game.items.length
    const position = game.index + 1
    const result = game.phase === 'result'
    const outcome = result ? game.outcomes[game.index] : null
    const choice = result ? game.choices[game.index] : null
    const cityHidden = M.hidesCity(current.id) && !result
    const heading = cityHidden ? `${position}/${total}` : `${cityName(current.city)} · ${position}/${total}`
    const trail = game.items
      .map((_id, index) => `<li class="${index < game.index ? 'done' : index === game.index ? 'current' : ''}"${index === game.index ? ' aria-current="step"' : ''}></li>`)
      .join('')
    const stake = stakeText(game, current)
    const choices = current.choices
      .map((label, index) => {
        const classes = ['choice']
        let mark = ''
        if (result && index === current.correct) {
          classes.push('is-correct')
          mark = `<span class="choice-mark" aria-hidden="true">${icons.check}</span>${hidden('Správná odpověď')}`
        } else if (result && index === choice) {
          classes.push('is-wrong')
          mark = `<span class="choice-mark" aria-hidden="true">${icons.close}</span>${hidden('Tvoje volba')}`
        }
        if (game.removed.includes(index)) classes.push('is-removed')
        const disabled = result || game.removed.includes(index) ? ' disabled' : ''
        return `<li><button class="${classes.join(' ')}" type="button" data-action="choose" data-choice="${index}"${disabled}><span class="choice-key" aria-hidden="true">${index + 1}</span><span class="choice-label">${escapeHtml(label)}</span>${mark}</button></li>`
      })
      .join('')
    const verdicts = {
      correct: ['Správně!', 'check'],
      wrong: ['Tentokrát ne', 'close'],
      timeout: ['Čas vypršel', 'clock'],
    }
    const time = levels[current.level].time
    const actions = result
      ? `<div class="result" data-verdict="${outcome}">
          <p class="result-verdict">${icon(verdicts[outcome][1], 'result-icon')}<span>${verdicts[outcome][0]}</span></p>
          <p class="result-sentence">${escapeHtml(current.sentence)}</p>
          <button class="result-zoom" type="button" data-action="zoom" aria-label="Zvětšit scénu">${icons.enlarge}</button>
          <button class="primary next" type="button" data-action="next" data-focus-id="next">Další</button>
        </div>`
      : `<div class="timer" role="timer" aria-label="Zbývající čas">${icon('clock', 'timer-icon')}<span class="timer-seconds">${Math.ceil(game.timeLeft)} s</span><span class="timer-track" aria-hidden="true"><span class="timer-fill" style="width:${Math.min(100, (game.timeLeft / time) * 100)}%"></span></span></div>
         <div class="lifelines" role="group" aria-label="Žolíky">
           <button class="lifeline${game.fiftyUsed ? ' is-used' : ''}" type="button" data-action="fifty" aria-label="50:50, odebere dvě volby"${game.fiftyUsed ? ' disabled' : ''}>50:50</button>
           <button class="lifeline${game.extraTimeUsed ? ' is-used' : ''}" type="button" data-action="extra" aria-label="Plus 10 sekund"${game.extraTimeUsed ? ' disabled' : ''}>+10 s</button>
         </div>`
    const caption = current.placeholder ? `<figcaption class="scene-caption"><span class="scene-caption-text">${escapeHtml(current.scene)}</span></figcaption>` : ''
    return `<div class="play" data-state="${game.phase}" data-streak="${game.streak >= 2 ? 'shown' : 'hidden'}">
      <header class="play-bar">
        <button class="icon-button" type="button" data-action="leave" aria-label="Uložit a přejít na úvod" data-focus-id="play-leave">${icons.close}</button>
        <p class="play-title">${escapeHtml(heading)}</p>
        <button class="icon-button pause-button" type="button" data-action="pause" aria-label="Pauza" data-focus-id="play-pause">${icons.pause}</button>
      </header>
      <main class="play-main" aria-labelledby="question"${flight ? ' inert' : ''}>
        <div class="trail-row">
          <ol class="trail" aria-label="Otázka ${position} z ${total}">${trail}</ol>
          <p class="difficulty">${levelName(current.level)}</p>
          <p class="streak">Série <span class="streak-count">${game.streak}</span></p>
        </div>
        <section class="scene" aria-label="Scéna">
          <div class="scene-box">
            <figure class="scene-frame${caption ? ' has-caption' : ''}">
              <img class="scene-art" src="${sceneSrc(current.id)}" alt="${escapeHtml(current.scene)}" />
              <button class="zoom-button" type="button" data-action="zoom" aria-label="Zvětšit scénu">${icons.enlarge}</button>
            </figure>
            ${caption}
          </div>
        </section>
        <section class="panel">
          <h2 class="question" id="question" tabindex="-1">${escapeHtml(current.question)}</h2>
          <p class="stake" data-stamp="${stake.stamp}" data-done="${stake.done}">${stampBadge(stake.stamp, stake.done)}<span>${hidden('V sázce: ')}${escapeHtml(stake.text)}</span></p>
          <ol class="choices">${choices}</ol>
          <div class="action-row">${actions}</div>
        </section>
      </main>
      ${flight ? flightLayer() : ''}
    </div>`
  }

  /**
   * The flight always shows the same cut of Europe, the one around all 20 cities, so the cut never hints where a flag
   * question's city lies. Marks and names are drawn in user units with `data-r` and `data-dy` in screen pixels;
   * sizeFlight converts them once the map has its size, so names keep --text-small at every frame size.
   */
  function flightLayer() {
    const view = overviewView
    const from = Europe.project(cityById.get(flight.from))
    const to = flight.to ? Europe.project(cityById.get(flight.to)) : { x: Europe.fullMapView.width / 2, y: Europe.fullMapView.height / 2 }
    const land = Europe.landPaths.map((path) => `<path class="map-land" d="${path}" />`).join('')
    const name = (point, dy, text) => `<text class="flight-name" x="${point.x}" y="${point.y}" data-x="${point.x}" data-y="${point.y}" data-dy="${dy}" text-anchor="middle">${escapeHtml(text)}</text>`
    const target = flight.to ? `<circle class="flight-city" cx="${to.x}" cy="${to.y}" r="6" data-r="6" />${name(to, -12, cityName(flight.to))}` : ''
    // Drawn over the dot, so the flight to a flag question ends at the question mark.
    const unknown = flight.to
      ? ''
      : `<g class="flight-unknown"><circle cx="${to.x}" cy="${to.y}" r="16" data-r="16" /><text x="${to.x}" y="${to.y}" data-y="${to.y}" data-dy="8" text-anchor="middle">?</text></g>`
    return `<div class="flight" aria-hidden="true">
      <svg viewBox="${view.x} ${view.y} ${view.width} ${view.height}" preserveAspectRatio="xMidYMid meet">
        ${land}
        <path class="flight-line" d="M${from.x} ${from.y}L${to.x} ${to.y}" />
        <circle class="flight-city" cx="${from.x}" cy="${from.y}" r="6" data-r="6" />
        ${name(from, 24, cityName(flight.from))}
        ${target}
        <circle class="flight-dot" cx="${from.x}" cy="${from.y}" r="9" data-r="9" data-from="${from.x} ${from.y}" data-to="${to.x} ${to.y}" />
        ${unknown}
      </svg>
    </div>`
  }

  function sizeFlight() {
    const svg = gameRoot.querySelector('.flight svg')
    if (!svg || svg.clientWidth === 0) return
    const unit = 1 / Math.min(svg.clientWidth / overviewView.width, svg.clientHeight / overviewView.height)
    svg.style.setProperty('--unit', String(unit))
    for (const mark of svg.querySelectorAll('[data-r]')) mark.setAttribute('r', String(Number(mark.dataset.r) * unit))
    for (const text of svg.querySelectorAll('[data-dy]')) text.setAttribute('y', String(Number(text.dataset.y) + Number(text.dataset.dy) * unit))
    // A name centred on a city at the edge of the cut (Reykjavík, Helsinky) moves inward to stay whole with its halo.
    // The rectangles are on screen, smaller than the layout by the frame's scale (fitDevice).
    const area = svg.getBoundingClientRect()
    for (const text of svg.querySelectorAll('.flight-name')) {
      text.setAttribute('x', text.dataset.x)
      const label = text.getBoundingClientRect()
      const shift = Math.max(0, area.left - label.left) - Math.max(0, label.right - area.right)
      text.setAttribute('x', String(Number(text.dataset.x) + (shift / frameScale) * unit))
    }
  }

  function runFlight() {
    const dot = gameRoot.querySelector('.flight-dot')
    const [fromX, fromY] = dot.dataset.from.split(' ').map(Number)
    const [toX, toY] = dot.dataset.to.split(' ').map(Number)
    const start = performance.now()
    const step = (now) => {
      const progress = Math.min(1, (now - start) / flightDuration)
      const eased = 1 - (1 - progress) ** 3
      dot.setAttribute('cx', fromX + (toX - fromX) * eased)
      dot.setAttribute('cy', fromY + (toY - fromY) * eased)
      if (progress < 1) requestAnimationFrame(step)
      else {
        flight = null
        focusAfterRender = '#question'
        render()
      }
    }
    requestAnimationFrame(step)
  }

  // ---------------------------------------------------------------- summaries

  function cityResults(summary) {
    return summary.items
      .map((id, index) => {
        const right = summary.outcomes[index] === 'correct'
        return `<li class="result-city" data-correct="${right}">${icon(right ? 'check' : 'close', 'result-city-icon')}<span>${escapeHtml(cityName(stop(id).city))}</span>${hidden(right ? ', správně' : ', chybně')}</li>`
      })
      .join('')
  }

  /** New pieces as a row of thumbnails under the score, so the score stays the largest thing on the screen. */
  function newItemsBlock(summary) {
    if (summary.newItems.length === 0) return '<p class="summary-nothing">Tentokrát nic nového do sbírky.</p>'
    const items = summary.newItems.map(({ cityId, stamp }) => {
      const art = stamp === 'bronze' ? `<img class="postcard-art" src="${sceneSrc(cityById.get(cityId).postcard)}" alt="" />` : stampBadge(stamp, true)
      return `<li class="new-item" data-stamp="${stamp}">${art}<span class="new-item-city">${escapeHtml(cityName(cityId))}</span><span class="new-item-kind"><span aria-hidden="true">${stampShort[stamp]}</span>${hidden(stampNew[stamp])}</span></li>`
    })
    return `<ul class="new-items">${items.join('')}</ul>`
  }

  function goalsBlock(summary) {
    if (summary.goals.length === 0) return ''
    const goals = summary.goals.map(({ cityId, stamp }) => `<li>${escapeHtml(cityName(cityId))} · ${stampShort[stamp]} 1/2</li>`).join('')
    return `<div class="summary-goals"><h3 class="section-title">Nejbližší cíle sbírky</h3><ul class="goal-list">${goals}</ul></div>`
  }

  function summaryScreen() {
    const summary = state.lastSummary
    const unlocked = summary.unlocked
      ? `<p class="summary-unlocked"><span class="summary-unlocked-text"><span>${icon('check', 'summary-unlocked-icon')}Odemčeno: ${levelName(summary.unlocked)}</span> <span>(${levels[summary.unlocked].time} s na otázku)</span></span></p>`
      : ''
    const content = `<div class="summary">
      <div class="summary-result">
        <p class="summary-score"><span class="summary-score-value">${summary.score}/10</span> ${stars(summary.stars)}</p>
        <dl class="summary-stats"><div><dt>Úroveň</dt><dd>${levelName(summary.level)}</dd></div><div><dt>Nejlepší série odpovědí</dt><dd>${summary.bestStreak}</dd></div></dl>
        ${unlocked}
      </div>
      <ol class="result-cities" aria-label="Města této hry">${cityResults(summary)}</ol>
      <div class="summary-news"><h3 class="section-title">Nově ve sbírce</h3>${newItemsBlock(summary)}</div>
      ${goalsBlock(summary)}
      <div class="window-actions is-pinned">
        <button class="primary" type="button" data-action="next-game" data-focus-id="summary-next">Další hra</button>
        <button class="secondary" type="button" data-action="levels" data-focus-id="summary-levels">Jiná úroveň</button>
        <button class="secondary" type="button" data-action="collection" data-focus-id="summary-collection">Sbírka</button>
      </div>
    </div>`
    return windowScreen('summary-screen', 'Hra dokončena', content)
  }

  function dailySummaryScreen() {
    const summary = state.lastSummary
    const days = state.daily.streak
    const content = `<div class="summary">
      <div class="summary-result">
        <p class="summary-score"><span class="summary-score-value">${summary.score}/5</span></p>
        <dl class="summary-stats"><div><dt>Série dnů</dt><dd>${days} ${plural(days, 'den', 'dny', 'dní')}</dd></div><div><dt>Nejlepší série odpovědí</dt><dd>${summary.bestStreak}</dd></div></dl>
        <p class="summary-note">Denní výzva nepřidává hvězdy. Správné odpovědi se počítají do sbírky.</p>
      </div>
      <ol class="result-cities" aria-label="Města dnešní výzvy">${cityResults(summary)}</ol>
      <div class="summary-news"><h3 class="section-title">Nově ve sbírce</h3>${newItemsBlock(summary)}</div>
      <div class="window-actions is-pinned">
        ${playButton('daily-play')}
        <button class="secondary" type="button" data-action="collection" data-focus-id="daily-collection">Sbírka</button>
      </div>
    </div>`
    return windowScreen('summary-screen', 'Denní výzva hotová', content)
  }

  // ---------------------------------------------------------------- daily

  function dailyScreen() {
    const done = state.daily.result !== null
    const inProgress = state.daily.game !== null
    const days = state.daily.streak
    const slots = M.dailySlots.map((code, index) => `<li><span class="slot-number" aria-hidden="true">${index + 1}</span><span class="slot-level">${levelName(code)}</span><span class="slot-time">${levels[code].time} s</span></li>`).join('')
    const status = done ? 'Dnešní výzva je hotová. Nová bude zítra.' : inProgress ? 'Denní výzvu máš rozehranou.' : 'Stejné otázky dnes dostanou všichni hráči.'
    // Done today: the five cities with the answers given, and the way on to a game instead of a dead end.
    const action = done
      ? `<div class="window-actions is-pinned">${playButton('daily-play')}</div>`
      : `<div class="window-actions is-pinned"><button class="primary" type="button" data-action="daily-start" data-focus-id="daily-start">${inProgress ? `Pokračovat ${state.daily.game.index + 1}/5` : 'Start'}</button></div>`
    const todayCities = done ? `<ol class="result-cities" aria-label="Města dnešní výzvy">${cityResults({ items: M.dailyToday, outcomes: state.daily.outcomes })}</ol>` : ''
    const content = `<div class="daily">
      <div class="daily-head"><p class="daily-date">Dnes, ${M.today.label}</p><h3 class="daily-title">5 otázek · 5 měst</h3></div>
      ${done ? todayCities : `<ol class="daily-slots" aria-label="Pořadí otázek">${slots}</ol>`}
      <p class="daily-state">${status}</p>
      <dl class="summary-stats">
        <div><dt>Dnešní skóre</dt><dd>${done ? `${state.daily.result}/5` : inProgress ? 'rozehráno' : 'zatím nehráno'}</dd></div>
        <div><dt>Série dnů</dt><dd>${days} ${plural(days, 'den', 'dny', 'dní')}</dd></div>
      </dl>
      ${action}
    </div>`
    return windowScreen('daily-screen', 'Denní výzva', content)
  }

  // ---------------------------------------------------------------- map

  function mapScreen() {
    const rows = data.cities
      .map((city) => {
        const progress = M.cityProgress(state, city.id)
        const fresh = M.stampOrder.some((stamp) => state.fresh.has(`${city.id}:${stamp}`))
        return `<li><button class="city-row" type="button" data-action="city" data-city="${city.id}" data-focus-id="row-${city.id}">
          <span class="city-name">${escapeHtml(city.name)}${fresh ? '<span class="fresh-tag">nové</span>' : ''}</span>
          <span class="city-state"><span class="city-count"><span aria-hidden="true">${progress.correct}/10</span>${hidden(`${progress.correct} z 10 správně`)}</span>${stampRow(progress)}</span>
        </button></li>`
      })
      .join('')
    const pips = (earned) => `<span class="map-pips">${M.stampOrder.map((stamp, index) => `<span class="map-pip" data-stamp="${stamp}" data-earned="${index < earned}"></span>`).join('')}</span>`
    const empty = state.played.size === 0 ? '<p class="map-empty">Zahraj první hru a města se začnou plnit.</p>' : ''
    const content = `<div class="map-layout">
      <div class="map-column">
        <div class="map-frame" id="map-frame">
          <div class="map-art" role="img" aria-label="Mapa Evropy"><svg viewBox="${overviewView.x} ${overviewView.y} ${overviewView.width} ${overviewView.height}" aria-hidden="true">${Europe.landPaths.map((path) => `<path class="map-land" d="${path}" />`).join('')}</svg></div>
          <div class="map-points"></div>
        </div>
      </div>
      <section class="map-list" aria-labelledby="map-list-title">
        <div class="map-tools"></div>
        ${empty}
        <ul class="map-key" aria-label="Legenda mapy">
          <li><span class="map-key-mark" aria-hidden="true"><span class="map-dot">3</span></span><span>Otázky města, které jsi zodpověděl správně, z 10</span></li>
          <li><span class="map-key-mark" aria-hidden="true">${pips(1)}</span><span>Pohlednice, stříbrné a zlaté razítko. Plná tečka je získaná.</span></li>
          <li><span class="map-key-mark" aria-hidden="true"><span class="map-group">4 města</span></span><span>Blízká města pohromadě, klepnutím se přiblíží</span></li>
        </ul>
        <h3 class="section-title" id="map-list-title">Města</h3>
        <ol class="city-list">${rows}</ol>
      </section>
    </div>`
    return windowScreen('map-screen', 'Mapa', content)
  }

  let mapView = overviewView

  /** Visible marks in px, which the groups are made by: a city's number over its three stamp dots, a group in words. */
  const cityMark = { width: 28, height: 34 }
  const groupMark = { width: 72, height: 28 }
  const markGap = 2
  const hitTarget = 44

  /**
   * Cities whose visible marks would touch join into a group. Grouping by the small marks instead of the 44 px targets
   * leaves most cities on their own; overlapping targets go to the mark nearest the tap (nearestMapPoint).
   */
  function clusterMap(view, frame) {
    const scale = frame.width / view.width
    const inView = data.cities
      .map((city) => ({ cityId: city.id, ...Europe.project(city) }))
      .filter(({ x, y }) => x >= view.x && x <= view.x + view.width && y >= view.y && y <= view.y + view.height)
    const place = (group) => {
      const mark = group.length > 1 ? groupMark : cityMark
      const clamp = (value, size, room) => Math.min(Math.max(value, Math.max(size, hitTarget) / 2), room - Math.max(size, hitTarget) / 2)
      const mean = (axis) => group.reduce((sum, city) => sum + city[axis], 0) / group.length
      return { x: clamp((mean('x') - view.x) * scale, mark.width, frame.width), y: clamp((mean('y') - view.y) * scale, mark.height, frame.height), mark }
    }
    let groups = inView.map((city) => [city])
    for (let merged = true; merged; ) {
      merged = false
      const places = groups.map(place)
      search: for (let first = 0; first < groups.length; first++) {
        for (let second = first + 1; second < groups.length; second++) {
          const [a, b] = [places[first], places[second]]
          if (Math.abs(a.x - b.x) < (a.mark.width + b.mark.width) / 2 + markGap && Math.abs(a.y - b.y) < (a.mark.height + b.mark.height) / 2 + markGap) {
            const joined = [...groups[first], ...groups[second]]
            groups = groups.filter((_group, index) => index !== second).map((group, index) => (index === first ? joined : group))
            merged = true
            break search
          }
        }
      }
    }
    return groups.map((group) => {
      const { x, y } = place(group)
      return { x, y, cityIds: group.map((city) => city.cityId) }
    })
  }

  function drawMap(focusCityId) {
    const frame = gameRoot.querySelector('#map-frame')
    if (!frame || frame.clientWidth === 0) return
    const points = frame.querySelector('.map-points')
    const svg = frame.querySelector('svg')
    const clusters = clusterMap(mapView, { width: frame.clientWidth, height: frame.clientHeight })
    svg.setAttribute('viewBox', `${mapView.x} ${mapView.y} ${mapView.width} ${mapView.height}`)
    points.innerHTML = clusters
      .map((cluster) => {
        const style = `left:${cluster.x}px;top:${cluster.y}px`
        if (cluster.cityIds.length > 1) {
          const count = cluster.cityIds.length
          const words = `${count} ${plural(count, 'město', 'města', 'měst')}`
          const names = cluster.cityIds.map(cityName).join(', ')
          return `<button class="map-point map-cluster" type="button" data-action="zoom-map" data-cities="${cluster.cityIds.join(' ')}" style="${style}" aria-label="${words}: ${escapeHtml(names)}. Přiblížit"><span class="map-group" aria-hidden="true">${words}</span></button>`
        }
        const cityId = cluster.cityIds[0]
        const progress = M.cityProgress(state, cityId)
        const owned = M.stampOrder.filter((stamp) => progress[stamp]).map((stamp) => stampShort[stamp])
        const label = `${cityName(cityId)}: ${progress.correct} z 10 správně, ${owned.length ? owned.join(', ') : 'bez pohlednice'}`
        const pips = M.stampOrder.map((stamp) => `<span class="map-pip" data-stamp="${stamp}" data-earned="${progress[stamp]}"></span>`).join('')
        return `<button class="map-point" type="button" data-action="city" data-city="${cityId}" data-focus-id="point-${cityId}" style="${style}" aria-label="${escapeHtml(label)}"><span class="map-dot" aria-hidden="true">${progress.correct}</span><span class="map-pips" aria-hidden="true">${pips}</span></button>`
      })
      .join('')
    const zoomed = mapView !== overviewView
    if (zoomed) labelMap(points, clusters)
    gameRoot.querySelector('.map-tools').innerHTML = zoomed ? '<button class="secondary map-zoom-out" type="button" data-action="zoom-out" data-focus-id="map-zoom-out">Oddálit</button>' : ''
    if (focusCityId) points.querySelector(`[data-city="${focusCityId}"], [data-cities~="${focusCityId}"]`)?.focus()
  }

  /** The 44 px targets of close cities overlap; a tap goes to the city whose mark is nearest to it. */
  function nearestMapPoint(event) {
    let nearest = null
    let distance = Infinity
    for (const point of gameRoot.querySelectorAll('.map-point')) {
      const mark = point.firstElementChild.getBoundingClientRect()
      const away = Math.hypot(event.clientX - (mark.left + mark.width / 2), event.clientY - (mark.top + mark.height / 2))
      if (away < distance) [nearest, distance] = [point, away]
    }
    return nearest
  }

  /** Zoomed in, each single city gets its name beside its point where it fits, as on today's map. */
  function labelMap(points, clusters) {
    const origin = points.getBoundingClientRect()
    const scale = origin.width / points.offsetWidth
    const relative = (rect) => ({ left: (rect.left - origin.left) / scale, top: (rect.top - origin.top) / scale, right: (rect.right - origin.left) / scale, bottom: (rect.bottom - origin.top) / scale })
    const taken = [...points.querySelectorAll('.map-dot, .map-pips, .map-group')].map((mark) => relative(mark.getBoundingClientRect()))
    for (const cluster of clusters) {
      if (cluster.cityIds.length > 1) continue
      const label = document.createElement('span')
      label.className = 'map-label'
      label.setAttribute('aria-hidden', 'true')
      label.textContent = cityName(cluster.cityIds[0])
      points.append(label)
      const width = label.offsetWidth
      const height = label.offsetHeight
      const offset = 22
      const spot = [
        { left: cluster.x + offset, top: cluster.y - height / 2 },
        { left: cluster.x - offset - width, top: cluster.y - height / 2 },
        { left: cluster.x - width / 2, top: cluster.y + offset },
        { left: cluster.x - width / 2, top: cluster.y - offset - height },
      ]
        .map(({ left, top }) => ({ left, top, right: left + width, bottom: top + height }))
        .find(
          (box) =>
            box.left >= 0 &&
            box.top >= 0 &&
            box.right <= points.offsetWidth &&
            box.bottom <= points.offsetHeight &&
            taken.every((other) => box.right <= other.left || box.left >= other.right || box.bottom <= other.top || box.top >= other.bottom),
        )
      if (!spot) {
        label.remove()
        continue
      }
      label.style.left = `${spot.left}px`
      label.style.top = `${spot.top}px`
      taken.push(spot)
    }
  }

  // ---------------------------------------------------------------- windows over a screen

  function cityDetailWindow({ cityId }) {
    const city = cityById.get(cityId)
    const progress = M.cityProgress(state, cityId)
    const art = progress.bronze
      ? `<img class="postcard-art" src="${sceneSrc(city.postcard)}" alt="Pohlednice ${escapeHtml(city.name)}" />`
      : `<span class="postcard-blank-large">${icon('postcard', 'postcard-blank-icon')}<span>Pohlednice zatím chybí</span></span>`
    const tiles = M.levelOrder
      .map((code) => {
        const ids = city.stops.filter((id) => stop(id).level === code)
        const buttons = ids
          .map((id, index) => {
            const number = index + 1
            if (!state.played.has(id)) return `<li><span class="tile" data-tile="unplayed"><span aria-hidden="true">?</span>${hidden(`${levelName(code)} ${number}, ještě nehraná`)}</span></li>`
            const right = state.correct.has(id)
            return `<li><button class="tile" type="button" data-tile="${right ? 'correct' : 'wrong'}" data-action="review" data-stop="${id}" data-focus-id="tile-${id}">${icon(right ? 'check' : 'close')}${hidden(`${levelName(code)} ${number}, ${right ? 'správně' : 'zatím ne správně'}`)}</button></li>`
          })
          .join('')
        return `<div class="tile-group"><h4 class="tile-level">${levelName(code)}</h4><ol class="tile-row">${buttons}</ol></div>`
      })
      .join('')
    const body = `<div class="city-detail">
      <div class="city-detail-card">${art}${stampLines(progress)}</div>
      <div class="city-detail-info">
        <p class="city-score"><strong>${progress.correct}/10</strong> správně</p>
        <div class="tiles">${tiles}</div>
        <p class="tile-legend"><span>${icon('check')} správně</span><span>${icon('close')} zatím ne</span><span><span class="tile-legend-unknown" aria-hidden="true">?</span> ještě nehraná</span></p>
        <p class="tile-hint">Klepnutím na odehranou otázku uvidíš scénu, otázku, správnou odpověď a větu po odpovědi. Z mapy se nehraje.</p>
      </div>
    </div>`
    return { title: city.name, closeLabel: 'Zpět na mapu', body }
  }

  function reviewWindow({ stopId }) {
    const current = stop(stopId)
    const caption = current.placeholder ? `<figcaption class="scene-caption">${escapeHtml(current.scene)}</figcaption>` : ''
    const right = state.correct.has(stopId)
    const body = `<div class="review">
      <figure class="review-scene"><img class="postcard-art${caption ? ' has-caption' : ''}" src="${sceneSrc(stopId)}" alt="${escapeHtml(current.scene)}" />${caption}</figure>
      <div class="review-info">
        <p class="review-status" data-correct="${right}">${icon(right ? 'check' : 'close')}${right ? 'Zodpovězeno správně' : 'Zatím ne správně'}</p>
        <h3 class="review-question">${escapeHtml(current.question)}</h3>
        <p class="review-answer"><span>Správná odpověď</span><strong>${escapeHtml(current.choices[current.correct])}</strong></p>
        <p class="review-sentence">${escapeHtml(current.sentence)}</p>
      </div>
    </div>`
    return { title: `${cityName(current.city)} · ${levelName(current.level)}`, closeLabel: `Zpět na ${cityName(current.city)}`, body }
  }

  function collectionScreen() {
    const totals = M.totals(state)
    const cards = data.cities
      .map((city) => {
        const progress = M.cityProgress(state, city.id)
        const waiting = !progress.bronze && (progress.silver || progress.gold)
        const fresh = M.stampOrder.some((stamp) => state.fresh.has(`${city.id}:${stamp}`))
        const art = progress.bronze ? `<img class="postcard-art" src="${sceneSrc(city.postcard)}" alt="" />` : '<span class="postcard-blank" aria-hidden="true"></span>'
        const cardState = progress.bronze ? (progress.silver && progress.gold ? 'hotová karta' : 'pohlednice získaná') : waiting ? 'čeká na pohlednici' : 'zatím nezískaná'
        return `<li class="postcard-slot"><button class="postcard-card" type="button" data-action="card" data-city="${city.id}" data-focus-id="card-${city.id}" data-earned="${progress.bronze}">
          ${art}
          <span class="postcard-name">${escapeHtml(city.name)}${hidden(`, ${cardState}`)}</span>
          ${stampRow(progress)}
          ${waiting ? `<span class="card-tag" aria-hidden="true">čeká na ${stampBadge('bronze', false)}</span>` : ''}
          ${fresh ? '<span class="fresh-tag" aria-hidden="true">nové</span>' : ''}
        </button></li>`
      })
      .join('')
    const content = `<div class="collection">
      <div class="collection-head">
        <p class="collection-count">Pohlednice ${totals.postcards}/${totals.cities} · sbírka ${totals.pieces}/${totals.cities * 3}</p>
        <p class="collection-rules">${stampBadge('bronze', true)} Pohlednice za 2 lehké otázky města správně, ${stampBadge('silver', true)} stříbro za 2 těžké, ${stampBadge('gold', true)} zlato za obě expertní.</p>
      </div>
      <ul class="postcard-grid">${cards}</ul>
    </div>`
    return windowScreen('collection-screen', 'Sbírka', content)
  }

  function cardWindow({ cityId }) {
    const city = cityById.get(cityId)
    const progress = M.cityProgress(state, cityId)
    const art = progress.bronze
      ? `<img class="postcard-art" src="${sceneSrc(city.postcard)}" alt="Pohlednice ${escapeHtml(city.name)}" />`
      : `<span class="postcard-blank-large">${icon('postcard', 'postcard-blank-icon')}<span>Pohlednice zatím chybí</span></span>`
    let sentence = ''
    if (progress.bronze) {
      sentence = state.played.has(city.postcard)
        ? `<p class="postcard-sentence">${escapeHtml(stop(city.postcard).sentence)}</p>`
        : '<p class="postcard-sentence is-waiting">Tahle zastávka tě ještě čeká.</p>'
    } else if (progress.silver || progress.gold) {
      sentence = '<p class="postcard-sentence is-waiting">Razítko je otištěné. Karta čeká na pohlednici za 2 lehké otázky.</p>'
    }
    const body = `<div class="card-detail"><figure class="card-figure">${art}${sentence}</figure>${stampLines(progress)}</div>`
    return { title: city.name, closeLabel: 'Zpět do sbírky', body }
  }

  function pauseWindow() {
    const game = activeGame()
    const kind = game.kind === 'daily' ? 'Denní výzva' : `${levels[game.level].game} hra`
    const body = `<div class="pause-actions">
      <p class="pause-position">${kind} · otázka ${game.index + 1} z ${game.items.length}</p>
      <button class="primary" type="button" data-action="close-window" data-focus-id="pause-continue">Pokračovat</button>
      <button class="secondary" type="button" data-action="settings" data-focus-id="pause-settings">Nastavení</button>
    </div>`
    // As in today's game, × and Escape go back to the same question like "Pokračovat"; "Úvod" saves the game and leaves.
    return { title: 'Pauza', body, narrow: true, closeLabel: 'Pokračovat ve hře' }
  }

  function discardWindow({ level }) {
    const game = state.game
    const body = `<div class="confirm">
      <p class="confirm-title">Zahodit rozehranou hru?</p>
      <p>Máš rozehranou ${levels[game.level].gameAccusative} hru na otázce ${game.index + 1} z 10. Odpovědi, které už padly, se počítají. Nezodpovězené otázky se vrátí do kola.</p>
      <div class="window-actions">
        <button class="primary" type="button" data-action="close-window" data-focus-id="confirm-keep">Ponechat rozehranou hru</button>
        <button class="secondary" type="button" data-action="discard-start" data-level="${level}" data-focus-id="confirm-discard">Zahodit a začít ${levels[level].gameAccusative} hru</button>
      </div>
    </div>`
    return { title: 'Nová hra', body, narrow: true }
  }

  function zoomWindow() {
    const current = M.currentStop(activeGame())
    const caption = current.placeholder ? `<figcaption class="scene-caption">${escapeHtml(current.scene)}</figcaption>` : ''
    return { title: 'Scéna', body: `<figure class="zoom-scene"><img class="zoom-art" src="${sceneSrc(current.id)}" alt="${escapeHtml(current.scene)}" />${caption}</figure>`, zoom: true }
  }

  const windowKinds = { city: cityDetailWindow, review: reviewWindow, card: cardWindow, pause: pauseWindow, discard: discardWindow, zoom: zoomWindow }

  function windowMarkup(entry, index) {
    const { title, body, narrow, zoom, closeLabel = 'Zavřít' } = windowKinds[entry.kind](entry)
    const top = index === windows.length - 1
    const titleId = `window-title-${index}`
    const bar = windowBar(title, { closeAction: 'close-window', closeLabel, titleId })
    return `<div class="sheet-layer${zoom ? ' is-zoom' : ''}"${top ? '' : ' inert'}><div class="sheet${narrow ? ' is-narrow' : ''}" role="dialog" aria-modal="true" aria-labelledby="${titleId}">${bar}<div class="window-body">${body}</div></div></div>`
  }

  // ---------------------------------------------------------------- rendering and actions

  const screens = { title: titleScreen, levels: levelsScreen, play: playScreen, summary: summaryScreen, dailySummary: dailySummaryScreen, daily: dailyScreen, map: mapScreen, collection: collectionScreen }

  function render() {
    const covered = windows.length > 0
    gameRoot.innerHTML = `<div class="screen"${covered ? ' inert' : ''}>${screens[screen.name]()}</div>${windows.map(windowMarkup).join('')}`
    if (screen.name === 'map') drawMap()
    if (screen.name === 'play') stackChoices()
    if (flight) {
      sizeFlight()
      runFlight()
    }
    const target = focusAfterRender
    focusAfterRender = null
    if (target) (gameRoot.querySelector(target) ?? gameRoot.querySelector('h2'))?.focus()
    // After the focus, which would otherwise scroll Next into view on its own terms.
    if (screen.name === 'play') showResult()
    markPinnedRows()
    syncPanel()
  }

  /**
   * After an answer the marked choices (with their ✓ and × badges), the verdict and Next have to be in view together.
   * Portrait pins the result in the row under the scroller, which stops at the top of the choices. Landscape scrolls
   * the result with the choices: the panel goes to the end of the result, but never past the top of the highest marked
   * choice, and never so little that the verdict or Next stay under the edge; the end of the sentence may then
   * continue under the bottom edge, with the has-more shade (markPinnedRows).
   */
  function showResult() {
    if (screen.name !== 'play' || activeGame()?.phase !== 'result') return
    const choices = gameRoot.querySelector('.choices')
    const result = gameRoot.querySelector('.result')
    const pinned = getComputedStyle(gameRoot.querySelector('.action-row')).position === 'sticky'
    const marked = [...gameRoot.querySelectorAll('.choice.is-correct, .choice.is-wrong')]
    // The ✓ and × badges sit on the corner of a choice, up to 6 px above it.
    const markRoom = 8
    for (const scroller of gameRoot.querySelectorAll('.play-main, .panel')) {
      const offset = (node) => (node.getBoundingClientRect().top - scroller.getBoundingClientRect().top) / frameScale + scroller.scrollTop
      const end = (node) => offset(node) + node.offsetHeight - scroller.clientHeight
      if (pinned) {
        scroller.scrollTo(0, Math.max(end(result), Math.min(scroller.scrollHeight, offset(choices) - markRoom)))
        continue
      }
      const actionsEnd = Math.max(end(result.querySelector('.result-verdict')), end(result.querySelector('.next')))
      // Up to a whole pixel: WebKit rounds a fractional scroll position down and would leave the last line short.
      scroller.scrollTo(0, Math.ceil(Math.max(actionsEnd, Math.min(end(result), Math.min(...marked.map(offset)) - markRoom))))
    }
  }

  /** A shadow above a pinned row of actions while the content continues below the bottom edge, as in the game. */
  function markPinnedRows() {
    for (const row of gameRoot.querySelectorAll('.action-row, .window-actions.is-pinned')) {
      let scroller = row.parentElement
      while (scroller !== gameRoot && !(['auto', 'scroll'].includes(getComputedStyle(scroller).overflowY) && scroller.scrollHeight > scroller.clientHeight + 1)) scroller = scroller.parentElement
      const more = scroller !== gameRoot && scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1
      const pinned = getComputedStyle(row).position === 'sticky'
      row.classList.toggle('has-more', pinned && more)
      // The landscape result scrolls with the panel, so the shade goes on the panel's bottom edge instead.
      if (row.classList.contains('action-row')) row.closest('.panel').classList.toggle('has-more', !pinned && more)
    }
  }

  /** As in the game, the choices fall into one column when a name does not fit two columns. */
  function stackChoices() {
    const list = gameRoot.querySelector('.choices')
    if (!list) return
    list.classList.remove('is-stacked')
    const tooWide = [...list.querySelectorAll('.choice-label')].some((label) => label.scrollWidth > label.clientWidth + 1)
    list.classList.toggle('is-stacked', tooWide)
  }

  function go(name, extra = {}) {
    screen = { name, ...extra }
    windows = []
    flight = null
    focusAfterRender = name === 'title' ? '[data-focus-id="title-play"]' : name === 'play' ? playFocus() : '.window-title'
    render()
    // A game opened on an answered question (Pokračovat, the panel's jump) keeps the result in view (render, showResult).
    if (name !== 'play' || activeGame()?.phase !== 'result') gameRoot.querySelector('.window-body, .play-main, .title')?.scrollTo(0, 0)
  }

  function playFocus() {
    const game = activeGame()
    return game && game.phase === 'result' ? '[data-focus-id="next"]' : '#question'
  }

  function openWindow(kind, params, opener) {
    windows.push({ kind, ...params, opener })
    focusAfterRender = `#window-title-${windows.length - 1}`
    render()
  }

  function closeWindow() {
    const closed = windows.pop()
    focusAfterRender = closed?.opener ? `[data-focus-id="${closed.opener}"]` : screen.name === 'play' ? playFocus() : '.window-title'
    render()
  }

  function startLevel(level) {
    M.startLevelGame(state, level)
    go('play', { kind: 'level' })
  }

  function announce(text) {
    live.textContent = ''
    requestAnimationFrame(() => (live.textContent = text))
  }

  function showToast(text) {
    const toast = document.getElementById('mockup-toast')
    toast.textContent = text
    toast.hidden = false
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => (toast.hidden = true), 4000)
  }

  function choose(index) {
    const game = activeGame()
    if (!game || game.phase !== 'question' || game.removed.includes(index) || flight || windows.length) return
    const outcome = M.answer(state, game, index)
    announce(outcome === 'correct' ? 'Správně!' : 'Tentokrát ne')
    focusAfterRender = '[data-focus-id="next"]'
    render()
  }

  function nextQuestion() {
    const game = activeGame()
    const from = M.currentStop(game).city
    const summary = M.next(state, game)
    if (summary) {
      go(summary.kind === 'daily' ? 'dailySummary' : 'summary')
      return
    }
    const upcoming = M.currentStop(game)
    const hide = M.hidesCity(upcoming.id)
    announce(hide ? 'Další otázka' : `Další město: ${cityName(upcoming.city)}`)
    if (reducedMotion()) {
      focusAfterRender = '#question'
      render()
      return
    }
    flight = { from, to: hide ? null : upcoming.city }
    render()
  }

  const actions = {
    home: () => go('title'),
    play: () => startLevel(state.lastLevel ?? 'L'),
    continue: () => go('play', { kind: 'level' }),
    levels: () => go('levels'),
    'level-play': ({ level }, opener) => (state.game ? openWindow('discard', { level }, opener) : startLevel(level)),
    'discard-start': ({ level }) => {
      state.game = null
      startLevel(level)
    },
    daily: () => go('daily'),
    'daily-start': () => {
      if (!state.daily.game) M.startDaily(state)
      go('play', { kind: 'daily' })
    },
    map: () => {
      mapView = overviewView
      go('map')
    },
    collection: () => go('collection'),
    settings: () => showToast('Nastavení zůstává beze změny proti dnešní hře, mockup ho neukazuje.'),
    city: ({ city }, opener) => openWindow('city', { cityId: city }, opener),
    review: ({ stop: stopId }, opener) => openWindow('review', { stopId }, opener),
    card: ({ city }, opener) => openWindow('card', { cityId: city }, opener),
    'close-window': () => closeWindow(),
    'zoom-map': ({ cities }) => {
      const members = cities.split(' ').map((cityId) => Europe.project(cityById.get(cityId)))
      const frame = gameRoot.querySelector('#map-frame')
      mapView = Europe.zoomView(members, mapView, { width: frame.clientWidth, spacing: 52 })
      drawMap(cities.split(' ')[0])
    },
    'zoom-out': () => {
      const first = gameRoot.querySelector('.map-point')?.dataset.city ?? gameRoot.querySelector('.map-point')?.dataset.cities?.split(' ')[0]
      mapView = overviewView
      drawMap(first)
    },
    choose: ({ choice }) => choose(Number(choice)),
    fifty: () => {
      M.useFifty(activeGame())
      focusAfterRender = '#question'
      render()
    },
    extra: () => {
      M.useExtraTime(activeGame())
      focusAfterRender = '#question'
      render()
    },
    next: () => nextQuestion(),
    pause: (_data, opener) => openWindow('pause', {}, opener),
    zoom: (_data, opener) => openWindow('zoom', {}, opener),
    leave: () => go('title'),
    'next-game': () => startLevel(state.lastSummary.level),
  }

  gameRoot.addEventListener('scroll', markPinnedRows, { capture: true, passive: true })

  gameRoot.addEventListener('click', (event) => {
    let control = event.target.closest('[data-action]')
    // A pointer tap (not Enter or Space, which have no detail) on overlapping map targets goes to the nearest mark.
    if (control?.classList.contains('map-point') && event.detail > 0) control = nearestMapPoint(event)
    if (!control || control.disabled) return
    actions[control.dataset.action](control.dataset, control.dataset.focusId)
  })

  document.addEventListener('keydown', (event) => {
    if (event.target.closest('#mockup-panel')) return
    if (event.key === 'Escape' && windows.length) {
      event.preventDefault()
      closeWindow()
      return
    }
    if (screen.name === 'play' && /^[1-4]$/.test(event.key) && !event.altKey && !event.ctrlKey && !event.metaKey) choose(Number(event.key) - 1)
  })

  // The clock runs only on an open question, without a window over it and outside the flight.
  let lastTick = performance.now()
  setInterval(() => {
    const now = performance.now()
    const elapsed = (now - lastTick) / 1000
    lastTick = now
    const game = screen.name === 'play' ? activeGame() : null
    if (!game || game.phase !== 'question' || windows.length || flight || options.clockStopped) return
    game.timeLeft = Math.max(0, game.timeLeft - elapsed)
    if (game.timeLeft === 0) {
      M.answer(state, game, null)
      announce('Čas vypršel')
      focusAfterRender = '[data-focus-id="next"]'
      render()
      return
    }
    const seconds = gameRoot.querySelector('.timer-seconds')
    if (!seconds) return
    seconds.textContent = `${Math.ceil(game.timeLeft)} s`
    gameRoot.querySelector('.timer-fill').style.width = `${Math.min(100, (game.timeLeft / levels[M.currentStop(game).level].time) * 100)}%`
  }, 100)

  // ---------------------------------------------------------------- mockup panel (outside the game)

  function ensureGame() {
    if (!state.game) M.startLevelGame(state, state.lastLevel ?? 'L')
    return state.game
  }

  function citySample(test, fallback) {
    return data.cities.find((city) => test(M.cityProgress(state, city.id), city))?.id ?? fallback
  }

  const jumps = {
    title: () => go('title'),
    levels: () => go('levels'),
    question: () => {
      const game = ensureGame()
      if (game.phase === 'result' && M.next(state, game)) go('summary')
      else go('play', { kind: 'level' })
    },
    result: () => {
      const game = ensureGame()
      if (game.phase === 'question') M.answer(state, game, M.currentStop(game).correct)
      go('play', { kind: 'level' })
    },
    flag: () => {
      const flagId = state.rounds.L.done.has('PAR02') ? 'P01' : 'PAR02'
      const flagCity = stop(flagId).city
      const items = M.pickLevelGame(state, 'L').filter((id) => stop(id).city !== flagCity).slice(0, 9)
      items.splice(2, 0, flagId)
      if (stop(items[0]).city === state.lastCityId) items.push(items.shift())
      state.game = null
      const game = M.startLevelGame(state, 'L', items)
      M.answer(state, game, M.currentStop(game).correct)
      M.next(state, game)
      M.answer(state, game, M.currentStop(game).correct)
      go('play', { kind: 'level' })
    },
    pause: () => {
      ensureGame()
      go('play', { kind: 'level' })
      openWindow('pause', {}, 'play-pause')
    },
    summary: () => {
      if (!state.lastSummary || state.lastSummary.kind !== 'level') {
        const game = ensureGame()
        if (game.phase === 'result') M.next(state, game)
        if (state.game) M.playThrough(state, game, [game.index + 2, game.index + 6])
      }
      go('summary')
    },
    map: () => actions.map(),
    city: () => {
      actions.map()
      openWindow('city', { cityId: citySample((progress) => progress.correct >= 6, 'rome') }, null)
    },
    review: () => {
      const stopId = [...state.played][0]
      if (!stopId) {
        showToast('Zatím není odehraná žádná otázka. Zahraj hru nebo zvol rozehraného hráče.')
        return
      }
      actions.map()
      openWindow('city', { cityId: stop(stopId).city }, null)
      openWindow('review', { stopId }, `tile-${stopId}`)
    },
    collection: () => go('collection'),
    cardWaiting: () => {
      go('collection')
      openWindow('card', { cityId: citySample((progress) => !progress.bronze && (progress.silver || progress.gold), 'prague') }, null)
    },
    cardExpert: () => {
      go('collection')
      const expertPostcard = (progress, city) => progress.bronze && stop(city.postcard).level === 'E' && !state.played.has(city.postcard)
      openWindow('card', { cityId: citySample(expertPostcard, 'london') }, null)
    },
    cardComplete: () => {
      go('collection')
      openWindow('card', { cityId: citySample((progress) => progress.bronze && progress.silver && progress.gold, 'rome') }, null)
    },
    daily: () => go('daily'),
    dailyPlay: () => {
      if (state.daily.result !== null) {
        showToast('Dnešní výzva je už odehraná. Pro novou zvol výchozí stav v panelu.')
        go('daily')
        return
      }
      actions['daily-start']()
    },
    dailyResult: () => {
      if (state.daily.result === null) {
        const game = state.daily.game ?? M.startDaily(state)
        if (game.phase === 'result') M.next(state, game)
        if (state.daily.game) M.playThrough(state, game, [game.index + 1])
      }
      if (state.lastSummary?.kind === 'daily') go('dailySummary')
      else go('daily')
    },
  }

  function setPreset(name) {
    preset = name
    state = name === 'new' ? M.newPlayer() : M.returningPlayer()
    mapView = overviewView
    go('title')
  }

  const previews = { phone: [375, 812], landscape: [812, 375], desktop: [1440, 900] }
  let preview = 'phone'
  /** How much fitDevice shrinks the frame; rectangles on screen are this much smaller than the layout inside it. */
  let frameScale = 1
  const wideLayout = matchMedia('(min-width: 60rem) and (min-height: 37.5rem)')
  /** `?frame=full` shows the game alone over the whole window, without the panel. */
  const fullFrame = new URLSearchParams(location.search).get('frame') === 'full'
  document.body.classList.toggle('is-full-frame', fullFrame)

  /** On a wide window the game frame has the chosen device size, scaled down when the stage is smaller. */
  function fitDevice() {
    const holder = document.getElementById('device-holder')
    if (fullFrame || !wideLayout.matches) {
      device.style.removeProperty('width')
      device.style.removeProperty('height')
      device.style.removeProperty('transform')
      device.style.removeProperty('--sticky-shortfall')
      holder.style.removeProperty('width')
      holder.style.removeProperty('height')
      frameScale = 1
      return
    }
    const [width, height] = previews[preview]
    const stage = document.getElementById('mockup-stage')
    const room = { width: stage.clientWidth - 32, height: stage.clientHeight - 32 }
    const scale = Math.min(1, room.width / width, room.height / height)
    device.style.width = `${width}px`
    device.style.height = `${height}px`
    device.style.transform = scale < 1 ? `scale(${scale})` : ''
    holder.style.width = `${width * scale}px`
    holder.style.height = `${height * scale}px`
    frameScale = scale
    device.style.setProperty('--sticky-shortfall', String(stickyShortfall()))
    document.getElementById('preview-scale').textContent = scale < 1 ? `Zmenšeno na ${Math.round(scale * 100)} %, aby se rám vešel do okna.` : 'Ve skutečné velikosti.'
  }

  /**
   * How far short of a scroller's bottom edge a row pinned there stops in the scaled frame, as a share of the edges the
   * browser keeps it to (mockup.css, .device). A hidden scroller of 100 px with a pinned line under taller content.
   */
  function stickyShortfall() {
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:100px;overflow:auto;visibility:hidden'
    probe.innerHTML = '<div style="height:200px"></div><div style="position:sticky;bottom:0;height:1px"></div>'
    device.append(probe)
    const pinnedBottom = (probe.lastElementChild.getBoundingClientRect().bottom - probe.getBoundingClientRect().top) / frameScale
    const shortfall = probe.clientHeight / pinnedBottom - 1
    probe.remove()
    return Math.abs(shortfall) < 0.001 ? 0 : shortfall
  }

  function syncPanel() {
    for (const button of panel.querySelectorAll('[data-preset]')) button.setAttribute('aria-pressed', String(button.dataset.preset === preset))
    for (const button of panel.querySelectorAll('[data-preview]')) button.setAttribute('aria-pressed', String(button.dataset.preview === preview))
  }

  panel.addEventListener('click', (event) => {
    const control = event.target.closest('button')
    if (!control) return
    if (control.dataset.preset) setPreset(control.dataset.preset)
    if (control.dataset.preview) {
      preview = control.dataset.preview
      fitDevice()
      syncPanel()
      requestAnimationFrame(() => {
        stackChoices()
        showResult()
        if (screen.name === 'map') drawMap()
      })
    }
    if (control.dataset.jump) jumps[control.dataset.jump]()
  })

  panel.addEventListener('change', (event) => {
    if (event.target.name === 'reduced-motion') options.reducedMotion = event.target.checked
    if (event.target.name === 'clock-stopped') options.clockStopped = event.target.checked
  })

  new ResizeObserver(() => {
    stackChoices()
    showResult()
    if (screen.name === 'map') drawMap()
    sizeFlight()
    markPinnedRows()
  }).observe(device)
  window.addEventListener('resize', fitDevice)
  wideLayout.addEventListener('change', fitDevice)

  fitDevice()
  // No focus on load: a ring on "Hrát" before any key is pressed reads as a selected button (:focus-visible).
  render()
})()
