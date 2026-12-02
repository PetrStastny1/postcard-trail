/*
 * The style variants page: one hard game (data.js), the screens of the game drawn in the chosen variant, the
 * transitions between them and the description of each variant. A classic script, so the page runs from file://.
 */
;(() => {
  const { cities, stops } = window.STYLE_DATA
  const Europe = window.StyleEurope
  const cityById = Object.fromEntries(cities.map((city) => [city.id, city]))
  const scene = (stopId) => `../../../public/scenes/${stopId}.webp`

  const params = new URLSearchParams(location.search)
  const gameRoot = document.getElementById('game')
  const reducedMotionQuery = matchMedia('(prefers-reduced-motion: reduce)')

  const variantNames = { a: 'Cestovní deník', b: 'Večerní přístav', c: 'Akvarel' }
  const previews = { phone: [375, 812], landscape: [568, 320], desktop: [1440, 900] }
  const screenNames = ['title', 'question', 'result', 'summary', 'map', 'collection']

  /*
   * The sample player: a hard game saved before question 4 with a streak of 2, and a collection of 12 postcards and
   * 6 stamps. Only the progress is invented; every city, question, choice and sentence comes from the game content.
   */
  const firstAnswers = [false, true, true]
  const sampleSummaryAnswers = [false, true, true, true, true, false, true, true, true, false]
  const progress = {
    paris: { correct: 5, postcard: true, silver: false, gold: false },
    london: { correct: 8, postcard: true, silver: true, gold: false },
    rome: { correct: 10, postcard: true, silver: true, gold: true },
    berlin: { correct: 3, postcard: true, silver: false, gold: false },
    madrid: { correct: 3, postcard: true, silver: false, gold: false },
    amsterdam: { correct: 4, postcard: true, silver: false, gold: false },
    athens: { correct: 1, postcard: false, silver: false, gold: false },
    bratislava: { correct: 0, postcard: false, silver: false, gold: false },
    vienna: { correct: 4, postcard: true, silver: false, gold: false },
    prague: { correct: 7, postcard: true, silver: true, gold: false },
    lisbon: { correct: 3, postcard: true, silver: false, gold: false },
    dublin: { correct: 1, postcard: false, silver: false, gold: false },
    copenhagen: { correct: 4, postcard: true, silver: false, gold: false },
    stockholm: { correct: 2, postcard: true, silver: false, gold: false },
    brussels: { correct: 0, postcard: false, silver: false, gold: false },
    budapest: { correct: 6, postcard: true, silver: true, gold: false },
    warsaw: { correct: 0, postcard: false, silver: false, gold: false },
    oslo: { correct: 2, postcard: false, silver: true, gold: false },
    helsinki: { correct: 1, postcard: false, silver: false, gold: false },
    reykjavik: { correct: 0, postcard: false, silver: false, gold: false },
  }
  const postcardCount = Object.values(progress).filter((city) => city.postcard).length
  const pieceCount = Object.values(progress).reduce((sum, city) => sum + Number(city.postcard) + Number(city.silver) + Number(city.gold), 0)

  /* One set of line icons drawn for this design: 24 × 24, stroked with the text colour, round caps and joins. */
  const iconPaths = {
    close: 'M6 6l12 12M18 6 6 18',
    pause: 'M9 5v14M15 5v14',
    expand: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
    clock: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M9.5 2.5h5',
    check: 'M5 12.5l4.5 4.5L19 7',
    cross: 'M7 7l10 10M17 7 7 17',
    postcard: 'M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5zM12 8v8M15 9h3v3h-3zM6 10h3M6 13h4',
    stamp: 'M9.5 3.5h5v5l3.5 3v3h-12v-3l3.5-3zM5 19h14',
    star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z',
    map: 'M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5zM9 4v13.5M15 6.5V20',
    levels: 'M5 20v-5M12 20V10M19 20V4',
    calendar: 'M4.5 5.5h15a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM3.5 10h17M8 3v4M16 3v4',
    settings: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM10 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    play: 'M8 5.5v13l10.5-6.5z',
    streak: 'M12 3c.6 3.8 5 5.5 5 10.2a5 5 0 0 1-10 0c0-2.3 1.2-3.9 2.4-5 .3 1.8 1.2 2.8 2.4 3 0-3-1-5.2.2-8.2z',
  }
  const icon = (name, className = '') =>
    `<svg class="icon ${className}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${iconPaths[name]}" /></svg>`

  const escapeMap = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
  const esc = (text) => String(text).replace(/[&<>"]/g, (character) => escapeMap[character])

  const state = {
    variant: ['a', 'b', 'c'].includes(params.get('variant')) ? params.get('variant') : 'a',
    preview: previews[params.get('view')] ? params.get('view') : 'phone',
    reducedByChoice: params.get('motion') === 'reduced',
    screen: 'title',
    index: 3,
    answers: [...firstAnswers],
    chosen: null,
    removed: [],
    extraUsed: false,
    fiftyUsed: false,
    mapView: null,
  }

  const reducedMotion = () => state.reducedByChoice || reducedMotionQuery.matches

  /* ---------- Shared parts ---------- */

  function bar(title, right) {
    const rightControl =
      right === 'pause'
        ? `<button class="icon-button bar-side" type="button" data-action="pause" aria-label="Pauza">${icon('pause')}</button>`
        : `<button class="bar-home bar-side" type="button" data-action="home">Úvod</button>`
    const closeLabel = right === 'pause' ? 'Uložit a přejít na úvod' : 'Zavřít'
    return `<header class="bar"><button class="icon-button bar-side" type="button" data-action="home" aria-label="${closeLabel}">${icon('close')}</button><p class="bar-title">${esc(title)}</p>${rightControl}</header>`
  }

  const pieceMarks = (city) =>
    `<span class="pieces" aria-label="${esc(piecesSpoken(city))}">${icon('postcard', `piece piece-postcard${city.postcard ? ' is-earned' : ''}`)}${icon('stamp', `piece piece-silver${city.silver ? ' is-earned' : ''}`)}${icon('stamp', `piece piece-gold${city.gold ? ' is-earned' : ''}`)}</span>`

  function piecesSpoken(city) {
    const owned = [city.postcard && 'pohlednice', city.silver && 'stříbrné razítko', city.gold && 'zlaté razítko'].filter(Boolean)
    return owned.length ? `má: ${owned.join(', ')}` : 'zatím bez pohlednice a razítek'
  }

  /* ---------- Title ---------- */

  const titleArt = {
    a: () => {
      const cards = [
        ['PAR03', 'Paříž'],
        ['CPH06', 'Kodaň'],
        ['LON10', 'Londýn'],
        ['B05', 'Budapešť'],
      ]
      return `<div class="deck">${cards
        .map(([stopId, name], position) => `<figure class="deck-card" style="--card:${position}"><img src="${scene(stopId)}" alt="" /><figcaption>${esc(name)}</figcaption></figure>`)
        .join('')}<span class="deck-postmark" aria-hidden="true"></span></div>`
    },
    b: () => {
      const shots = ['STO05', 'PAR09', 'ROM10', 'AMS05', 'BRA04']
      return `<div class="dusk">${shots.map((stopId, position) => `<img class="dusk-shot" style="--shot:${position}" src="${scene(stopId)}" alt="" />`).join('')}</div>`
    },
    c: () => {
      const main = ['PAR03', 'B04', 'CPH06']
      return `<div class="wash"><span class="wash-blot wash-blot-1"></span><span class="wash-blot wash-blot-2"></span><span class="wash-blot wash-blot-3"></span><div class="wash-tile wash-tile-main">${main
        .map((stopId, position) => `<img style="--shot:${position}" src="${scene(stopId)}" alt="" />`)
        .join('')}</div><div class="wash-tile wash-tile-small wash-tile-left"><img src="${scene('LIS05')}" alt="" /></div><div class="wash-tile wash-tile-small wash-tile-right"><img src="${scene('P05')}" alt="" /></div></div>`
    },
  }

  function titleScreen() {
    const playLabel = state.index < 10 ? `Pokračovat · Těžká ${state.index + 1}/10` : 'Hrát · Těžká'
    const menu = [
      ['levels', 'Úrovně'],
      ['calendar', 'Denní výzva'],
      ['map', 'Mapa', 'map'],
      ['postcard', 'Sbírka', 'collection'],
      ['settings', 'Nastavení'],
    ]
    return `<main class="screen title-screen">
      <div class="title-art" role="img" aria-label="Ilustrace míst ze hry">${titleArt[state.variant]()}</div>
      <div class="title-panel">
        <h1 class="logo"><span class="logo-line">Postcard</span> <span class="logo-line">Trail</span></h1>
        <button class="primary title-play" type="button" data-action="play">${icon('play')}<span>${playLabel}</span></button>
        <nav class="title-menu" aria-label="Další volby">${menu
          .map(([iconName, label, go]) => `<button class="secondary" type="button" ${go ? `data-go="${go}"` : 'data-action="inactive"'}>${icon(iconName)}<span>${label}</span></button>`)
          .join('')}</nav>
        <ul class="title-progress" aria-label="Tvůj postup">
          <li>${icon('postcard')}<span>pohlednice ${postcardCount}/20</span></li>
          <li>${icon('stamp')}<span>sbírka ${pieceCount}/60</span></li>
          <li>${icon('star')}<span>15 hvězd</span></li>
          <li>${icon('streak')}<span>série 3 dny</span></li>
        </ul>
      </div>
    </main>`
  }

  /* ---------- Question and result ---------- */

  function playScreen() {
    const stop = stops[state.index]
    const answered = state.chosen !== null
    const correct = answered && state.chosen === stop.correctChoiceId
    const answers = answered ? [...state.answers, correct] : state.answers
    let streak = 0
    for (const right of answers) streak = right ? streak + 1 : 0

    const dots = stops
      .map((_stop, position) => {
        const status = position < state.answers.length ? 'is-done' : position === state.index ? 'is-current' : ''
        return `<li class="dot ${status}"></li>`
      })
      .join('')

    const choices = stop.choices
      .map((choice, position) => {
        const removed = state.removed.includes(choice.id)
        const classes = ['choice-item']
        if (removed) classes.push('is-removed')
        if (answered && choice.id === stop.correctChoiceId) classes.push('is-correct')
        if (answered && choice.id === state.chosen && !correct) classes.push('is-wrong')
        if (answered && choice.id === state.chosen) classes.push('is-chosen')
        if (removed) return `<li class="${classes.join(' ')}"><span class="choice-gap"></span></li>`
        const mark = answered && choice.id === stop.correctChoiceId ? icon('check', 'choice-mark') : answered && choice.id === state.chosen ? icon('cross', 'choice-mark') : ''
        const spoken = answered && choice.id === state.chosen ? ', tvoje volba' : answered && choice.id === stop.correctChoiceId ? ', správná odpověď' : ''
        return `<li class="${classes.join(' ')}"><button class="choice" type="button" data-choice="${choice.id}" ${answered ? 'aria-disabled="true"' : ''}><span class="choice-key">${position + 1}</span><span class="choice-label">${esc(choice.label)}<span class="visually-hidden">${spoken}</span></span>${mark}</button></li>`
      })
      .join('')

    const stake = answered && correct ? 'Nové stříbrné razítko!' : 'Stříbrné razítko 1/2'
    const timeLeft = state.extraUsed ? 24 : 14
    const actions = answered
      ? `<p class="verdict ${correct ? 'is-correct' : 'is-wrong'}">${icon(correct ? 'check' : 'cross')}<strong>${correct ? 'Správně!' : 'Tentokrát ne'}</strong></p>
         <button class="icon-button outline result-zoom" type="button" data-action="inactive" aria-label="Zvětšit scénu">${icon('expand')}</button>
         <p class="feedback">${esc(stop.feedback)}</p>
         <button class="primary next" type="button" data-action="next"><span>Další</span>${icon('play')}</button>`
      : `<div class="timer" role="timer" aria-label="Zbývající čas ${timeLeft} s">${icon('clock')}<span class="timer-value">${timeLeft} s</span><span class="timer-bar"><span style="--left:${timeLeft / 30}"></span></span></div>
         <div class="lifelines" role="group" aria-label="Žolíky">
           <button class="lifeline ${state.fiftyUsed ? 'is-used' : ''}" type="button" data-action="fifty" aria-label="50:50, odebere dvě volby" ${state.fiftyUsed ? 'aria-disabled="true"' : ''}>50:50</button>
           <button class="lifeline ${state.extraUsed ? 'is-used' : ''}" type="button" data-action="extra" aria-label="Plus 10 sekund" ${state.extraUsed ? 'aria-disabled="true"' : ''}>+10 s</button>
         </div>`

    return `<main class="screen play" data-state="${answered ? 'result' : 'question'}">
      ${bar(`${cityById[stop.cityId].name} · ${state.index + 1}/10`, 'pause')}
      <div class="play-body">
        <div class="play-layout">
          <div class="trail">
            <ol class="trail-dots" aria-label="Otázka ${state.index + 1} z 10">${dots}</ol>
            <span class="chip">Těžká</span>
            ${streak >= 2 ? `<span class="chip chip-streak">${icon('streak')}Série ${streak}</span>` : ''}
          </div>
          <figure class="scene"><img class="scene-art" src="${scene(stop.id)}" alt="Scéna otázky" /><button class="icon-button scene-zoom" type="button" data-action="inactive" aria-label="Zvětšit scénu">${icon('expand')}</button></figure>
          <div class="play-panel">
            <h2 class="question">${esc(stop.question)}</h2>
            <p class="stake ${answered && correct ? 'is-earned' : ''}">${icon('stamp')}<span class="visually-hidden">V sázce: </span>${stake}</p>
            <ol class="choices">${choices}</ol>
            <div class="actions ${answered ? 'is-result' : ''}">${actions}</div>
          </div>
        </div>
      </div>
    </main>`
  }

  /* ---------- Summary ---------- */

  function summaryScreen() {
    const answers = state.answers.length === 10 ? state.answers : sampleSummaryAnswers
    const score = answers.filter(Boolean).length
    const stars = score >= 9 ? 3 : score >= 7 ? 2 : score >= 4 ? 1 : 0
    let best = 0
    let run = 0
    for (const right of answers) {
      run = right ? run + 1 : 0
      best = Math.max(best, run)
    }
    const starIcons = [0, 1, 2].map((position) => icon('star', position < stars ? 'star is-earned' : 'star')).join('')
    const cityRows = stops
      .map((stop, position) => {
        const right = answers[position]
        return `<li class="summary-city ${right ? 'is-correct' : 'is-wrong'}"><img src="${scene(stop.id)}" alt="" /><span>${esc(cityById[stop.cityId].name)}<span class="visually-hidden">${right ? ', správně' : ', chybně'}</span></span>${icon(right ? 'check' : 'cross')}</li>`
      })
      .join('')
    const news = [
      ['london', 'LON10'],
      ['prague', 'P04'],
    ]
      .map(([cityId, stopId]) => `<li class="news-piece"><span class="news-art"><img src="${scene(stopId)}" alt="" />${icon('stamp', 'news-stamp')}</span><span><strong>Nové stříbrné razítko</strong><br />${esc(cityById[cityId].name)}</span></li>`)
      .join('')
    return `<main class="screen summary-screen">
      ${bar('Hra dokončena', 'home')}
      <div class="window-body">
        <div class="summary-grid">
          <section class="score-card" aria-label="Výsledek hry">
            <p class="score-level">Úroveň · Těžká</p>
            <p class="score"><strong>${score}</strong><span>/10</span></p>
            <p class="stars" aria-label="${stars} ze 3 hvězd">${starIcons}</p>
            <p class="score-streak">Nejlepší série odpovědí: ${best}</p>
            <div class="summary-actions">
              <button class="primary" type="button" data-action="new-game">Další hra</button>
              <div class="summary-secondary">
                <button class="secondary" type="button" data-action="inactive">Jiná úroveň</button>
                <button class="secondary" type="button" data-go="collection">Sbírka</button>
              </div>
            </div>
          </section>
          <section class="summary-section" aria-labelledby="summary-cities"><h2 id="summary-cities">Města této hry</h2><ol class="summary-cities">${cityRows}</ol></section>
          <section class="summary-section" aria-labelledby="summary-news"><h2 id="summary-news">Nově ve sbírce</h2><ul class="news">${news}</ul></section>
          <section class="summary-section" aria-labelledby="summary-goals"><h2 id="summary-goals">Nejbližší cíle sbírky</h2><ul class="goals"><li>${icon('stamp')}Paříž · stříbrné razítko 1/2</li><li>${icon('stamp')}Vídeň · stříbrné razítko 1/2</li></ul></section>
        </div>
      </div>
    </main>`
  }

  /* ---------- Map ---------- */

  const placedCities = cities.map((city) => ({ cityId: city.id, ...Europe.project(city) }))
  const overview = Europe.citiesView(placedCities)
  const viewBox = (view) => `${view.x} ${view.y} ${view.width} ${view.height}`

  /**
   * The outline of europeMap.ts with its corners rounded: each edge is replaced by a curve through the edge midpoints,
   * so the coast reads as drawn, not as a polygon. Only the outline changes; the cities keep their projected positions.
   */
  const smoothLand = Europe.landPaths
    .map((path) =>
      path
        .split('M')
        .filter(Boolean)
        .map((ring) => {
          const points = ring.replace('Z', '').split('L').map((pair) => pair.trim().split(' ').map(Number))
          const middle = (first, second) => [(first[0] + second[0]) / 2, (first[1] + second[1]) / 2].map((value) => value.toFixed(1)).join(' ')
          const start = middle(points[points.length - 1], points[0])
          const curves = points.map((point, index) => `Q${point[0]} ${point[1]} ${middle(point, points[(index + 1) % points.length])}`).join('')
          return `M${start}${curves}Z`
        })
        .join(''),
    )
    .map((path) => `<path d="${path}" />`)
    .join('')

  /*
   * Each variant paints the same outline its own way with SVG filters and gradients only: A paper grain under an inked,
   * slightly wavering coast over an engraved sea; B a night map with a gold coast and a soft light; C a watercolour wash
   * with a bled edge and pigment pooled along the coast. Colours come from the variant tokens (CSS), not from here.
   */
  const mapDefs = `<defs>
    <pattern id="a-sea" width="5" height="5" patternUnits="userSpaceOnUse"><rect class="map-sea-base" width="5" height="5" /><path class="map-sea-line" d="M0 2.5h5" /></pattern>
    <filter id="a-paper" x="0" y="0" width="1" height="1">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="noise" />
      <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.57  0 0 0 0 0.34  0 0 0 0 0.18  0.9 0 0 0 -0.35" result="grain" />
      <feComposite in="grain" in2="SourceGraphic" operator="in" result="grainOnLand" />
      <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="grainOnLand" /></feMerge>
    </filter>
    <filter id="a-ink"><feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="7" result="wave" /><feDisplacementMap in="SourceGraphic" in2="wave" scale="2.2" /></filter>
    <radialGradient id="b-sea" cx="50%" cy="38%" r="75%"><stop class="map-sea-light" offset="0" /><stop class="map-sea-deep" offset="1" /></radialGradient>
    <linearGradient id="b-land" x1="0" y1="0" x2="0" y2="1"><stop class="map-land-top" offset="0" /><stop class="map-land-bottom" offset="1" /></linearGradient>
    <filter id="b-glow" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.6" /></filter>
    <radialGradient id="c-sea" cx="45%" cy="40%" r="80%"><stop class="map-sea-light" offset="0" /><stop class="map-sea-deep" offset="1" /></radialGradient>
    <filter id="c-wash" x="-3%" y="-3%" width="106%" height="106%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="11" result="bleed" />
      <feDisplacementMap in="SourceGraphic" in2="bleed" scale="5" result="spread" />
      <feGaussianBlur in="spread" stdDeviation="0.7" result="wash" />
      <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="5" result="pigment" />
      <feColorMatrix in="pigment" type="matrix" values="0 0 0 0 0.89  0 0 0 0 0.66  0 0 0 0 0.33  1.2 0 0 0 -0.45" result="tint" />
      <feComposite in="tint" in2="wash" operator="in" result="tintOnLand" />
      <feMerge><feMergeNode in="wash" /><feMergeNode in="tintOnLand" /></feMerge>
    </filter>
    <filter id="c-pool" x="-3%" y="-3%" width="106%" height="106%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="11" result="bleed" />
      <feDisplacementMap in="SourceGraphic" in2="bleed" scale="5" result="spread" />
      <feGaussianBlur in="spread" stdDeviation="1.1" />
    </filter>
  </defs>`

  const mapArt = () =>
    `${mapDefs}<rect class="sea" x="-400" y="-400" width="${Europe.fullMapView.width + 800}" height="${Europe.fullMapView.height + 800}" /><g class="map-shore">${smoothLand}</g><g class="map-land">${smoothLand}</g><g class="map-glow">${smoothLand}</g><g class="map-coast">${smoothLand}</g>`

  function cityState(city) {
    if (city.postcard && city.silver && city.gold) return ['is-complete', 'hotová']
    if (city.postcard) return ['is-postcard', 'pohlednice získaná']
    if (city.silver || city.gold) return ['is-waiting', 'čeká na pohlednici']
    return ['is-missing', 'zatím nezískaná']
  }

  function mapScreen() {
    const view = state.mapView || overview
    const list = cities
      .map((city) => {
        const owned = progress[city.id]
        return `<li class="map-row"><span class="map-row-name">${esc(city.name)}</span><span class="map-row-count">${owned.correct}/10</span>${pieceMarks(owned)}</li>`
      })
      .join('')
    return `<main class="screen map-screen">
      ${bar('Mapa', 'home')}
      <div class="window-body">
        <div class="map-layout">
          <div class="map-side">
            <div class="map-frame">
              <svg class="map-svg" viewBox="${viewBox(view)}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${mapArt()}</svg>
              <div class="map-points" role="group" aria-label="Mapa Evropy"></div>
              ${state.mapView ? '<button class="secondary map-zoom-out" type="button" data-action="zoom-out">Oddálit</button>' : ''}
            </div>
            <ul class="map-legend" aria-label="Legenda mapy">
              <li><span class="legend-dot is-complete"></span>hotová karta</li>
              <li><span class="legend-dot is-postcard"></span>pohlednice</li>
              <li><span class="legend-dot is-missing"></span>zatím nic</li>
              <li><span class="legend-group">2</span>blízká města, vyber a přiblíží se</li>
            </ul>
          </div>
          <section class="map-list-section" aria-labelledby="map-list-title"><h2 id="map-list-title">Města</h2><ol class="map-list">${list}</ol></section>
        </div>
      </div>
    </main>`
  }

  /** Places the city targets once the map frame has its size, with the game's own clustering (copied from europeMap.ts). */
  function placeMapPoints(screen) {
    const frame = screen.querySelector('.map-frame')
    const points = screen.querySelector('.map-points')
    if (!frame || !points) return
    const width = frame.clientWidth
    const height = frame.clientHeight
    const view = sliceView(state.mapView || overview, width, height)
    const clusters = Europe.clusterCities(placedCities, view, { width, height, target: 44, groupWidth: 72 })
    points.innerHTML = clusters
      .map((cluster) => {
        const style = `left:${cluster.x}px;top:${cluster.y}px`
        if (cluster.cityIds.length > 1) {
          const names = cluster.cityIds.map((cityId) => cityById[cityId].name).join(', ')
          return `<button class="map-group" type="button" style="${style}" data-group="${cluster.cityIds.join(' ')}" aria-label="${cluster.cityIds.length} ${cluster.cityIds.length < 5 ? 'města' : 'měst'}: ${esc(names)}. Přiblížit"><span>${cluster.cityIds.length}</span></button>`
        }
        const city = cityById[cluster.cityIds[0]]
        const owned = progress[city.id]
        const [stateClass, stateWord] = cityState(owned)
        return `<button class="map-point ${stateClass}" type="button" style="${style}" data-action="inactive" aria-label="${esc(city.name)}: ${stateWord}, ${owned.correct} z 10 správně"><span></span></button>`
      })
      .join('')
  }

  /** The part of `view` a frame of this size shows with `slice`: the SVG fills the frame and crops the longer side. */
  function sliceView(view, width, height) {
    const frameAspect = width / height
    const viewAspect = view.width / view.height
    if (frameAspect > viewAspect) {
      const cropped = view.width / frameAspect
      return { x: view.x, y: view.y + (view.height - cropped) / 2, width: view.width, height: cropped }
    }
    const cropped = view.height * frameAspect
    return { x: view.x + (view.width - cropped) / 2, y: view.y, width: cropped, height: view.height }
  }

  /* ---------- Collection ---------- */

  function collectionScreen() {
    const cards = cities
      .map((city) => {
        const owned = progress[city.id]
        const [stateClass, stateWord] = cityState(owned)
        const art = owned.postcard ? `<img src="${scene(city.postcard)}" alt="" />` : `<span class="card-empty">${icon('postcard')}</span>`
        const stamp = owned.silver || owned.gold ? `<span class="card-stamp ${owned.gold ? 'is-gold' : 'is-silver'}" aria-hidden="true">${icon('stamp')}</span>` : ''
        return `<li class="card ${stateClass}"><div class="card-art">${art}${stamp}</div><div class="card-text"><h3>${esc(city.name)}</h3><p class="card-state">${stateWord}</p>${pieceMarks(owned)}</div></li>`
      })
      .join('')
    return `<main class="screen collection-screen">
      ${bar('Sbírka', 'home')}
      <div class="window-body">
        <div class="collection-head">
          <p class="collection-count">Pohlednice ${postcardCount}/20 · sbírka ${pieceCount}/60</p>
          <p class="collection-rules">Pohlednice za 2 lehké otázky města správně, stříbro za 2 těžké, zlato za obě expertní.</p>
        </div>
        <ul class="cards">${cards}</ul>
      </div>
    </main>`
  }

  /* ---------- Flight between questions ---------- */

  function flightScreen(fromCity, toCity) {
    const from = Europe.project(fromCity)
    const to = Europe.project(toCity)
    return `<div class="flight" aria-hidden="true">
      <svg class="flight-map" viewBox="${viewBox(overview)}" preserveAspectRatio="xMidYMid meet">${mapArt()}
        <line class="flight-route" x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" />
        <circle class="flight-start" cx="${from.x}" cy="${from.y}" r="3" />
        <circle class="flight-end" cx="${to.x}" cy="${to.y}" r="3" />
        <circle class="flight-dot" cx="0" cy="0" r="5" style="transform:translate(${from.x}px,${from.y}px)" data-to="${to.x},${to.y}" />
      </svg>
    </div>`
  }

  /* ---------- Rendering and transitions ---------- */

  const builders = { title: titleScreen, play: playScreen, summary: summaryScreen, map: mapScreen, collection: collectionScreen }

  function screenElement(markup) {
    const holder = document.createElement('div')
    holder.innerHTML = markup.trim()
    return holder.firstElementChild
  }

  /** Swaps the screen; the new one enters with the variant's transition and the old one leaves under it. */
  function show(name, { transition = true, arriving = false } = {}) {
    state.screen = name
    const next = screenElement(builders[name]())
    const previous = [...gameRoot.querySelectorAll('.screen')]
    gameRoot.dataset.screen = name
    gameRoot.append(next)
    if (name === 'map') placeMapPoints(next)
    if (name === 'play') fitChoices(next)
    if (name === 'play' && state.chosen !== null) revealResult(next)
    if (transition && !reducedMotion()) {
      next.classList.add(arriving ? 'is-arriving' : 'is-entering')
      for (const old of previous) {
        old.classList.add('is-leaving')
        old.setAttribute('inert', '')
        old.addEventListener('animationend', () => old.remove(), { once: true })
      }
      next.addEventListener('animationend', (event) => {
        if (event.target === next) next.classList.remove('is-entering', 'is-arriving')
      })
      // A leaving screen without its own animation (or one cut short) still goes once the new one is in.
      setTimeout(() => previous.forEach((old) => old.remove()), 900)
    } else {
      previous.forEach((old) => old.remove())
    }
    syncPanel()
  }

  /** Folds the choices into one column when a name does not fit its half (measured, like the game's `is-stacked`). */
  function fitChoices(screen) {
    const list = screen.querySelector('.choices')
    if (!list) return
    list.classList.remove('is-stacked')
    if ([...list.querySelectorAll('.choice-label')].some((label) => label.scrollWidth > label.clientWidth + 1)) list.classList.add('is-stacked')
  }

  /** After the answer the content moves up, so the sticky result row covers neither the verdict nor the choices. */
  function revealResult(screen) {
    for (const scroller of screen.querySelectorAll('.play-body, .play-panel')) scroller.scrollTop = scroller.scrollHeight
  }

  function flyToNext() {
    const from = cityById[stops[state.index].cityId]
    state.answers.push(state.chosen === stops[state.index].correctChoiceId)
    state.chosen = null
    state.removed = []
    state.fiftyUsed = false
    state.extraUsed = false
    if (state.index === 9) {
      state.index = 10
      show('summary')
      return
    }
    state.index += 1
    const to = cityById[stops[state.index].cityId]
    if (reducedMotion()) {
      show('play', { transition: false })
      return
    }
    const flight = screenElement(flightScreen(from, to))
    gameRoot.append(flight)
    const dot = flight.querySelector('.flight-dot')
    const [toX, toY] = dot.dataset.to.split(',')
    const flightTime = parseFloat(getComputedStyle(gameRoot).getPropertyValue('--flight')) || 400
    dot.animate([{ transform: dot.style.transform }, { transform: `translate(${toX}px,${toY}px)` }], { duration: flightTime, easing: 'cubic-bezier(0.45, 0, 0.55, 1)', fill: 'forwards' })
    setTimeout(() => {
      // The new question is laid out under the map, which then fades out over it (brief §8: 400 ms flight, 250 ms fade).
      show('play', { arriving: true })
      gameRoot.append(flight)
      flight.classList.add('is-leaving')
      flight.addEventListener('animationend', () => flight.remove(), { once: true })
    }, flightTime + 60)
  }

  function startNewGame() {
    state.index = 0
    state.answers = []
    state.chosen = null
    state.removed = []
    state.fiftyUsed = false
    state.extraUsed = false
    show('play')
  }

  function replacePlay() {
    const fresh = screenElement(playScreen())
    gameRoot.querySelector('.screen.play').replaceWith(fresh)
    fitChoices(fresh)
  }

  gameRoot.addEventListener('click', (event) => {
    const control = event.target.closest('button')
    if (!control || control.getAttribute('aria-disabled') === 'true') return
    const { action, go, choice, group } = control.dataset
    if (choice && state.chosen === null) {
      state.chosen = choice
      const fresh = screenElement(playScreen())
      gameRoot.querySelector('.screen.play').replaceWith(fresh)
      fitChoices(fresh)
      revealResult(fresh)
      syncPanel()
    } else if (go) {
      state.mapView = null
      show(go)
    } else if (group) {
      const members = group.split(' ').map((cityId) => placedCities.find((city) => city.cityId === cityId))
      const frame = gameRoot.querySelector('.map-frame')
      state.mapView = Europe.zoomView(members, state.mapView || overview, { width: frame.clientWidth, spacing: 52 })
      show('map', { transition: false })
    } else if (action === 'zoom-out') {
      state.mapView = null
      show('map', { transition: false })
    } else if (action === 'home') {
      show('title')
    } else if (action === 'play') {
      if (state.index >= 10) startNewGame()
      else show('play')
    } else if (action === 'next') {
      flyToNext()
    } else if (action === 'new-game') {
      startNewGame()
    } else if (action === 'fifty' && state.chosen === null) {
      const stop = stops[state.index]
      state.removed = stop.choices.filter((candidate) => candidate.id !== stop.correctChoiceId).slice(0, 2).map((candidate) => candidate.id)
      state.fiftyUsed = true
      replacePlay()
    } else if (action === 'extra' && state.chosen === null) {
      state.extraUsed = true
      replacePlay()
    }
  })

  /** Puts the game in the state a screen button of the panel (or `?screen=`) asks for. */
  function jump(name, transition = true) {
    state.mapView = null
    if (name === 'question' || name === 'result') {
      state.index = 3
      state.answers = [...firstAnswers]
      state.removed = []
      state.fiftyUsed = false
      state.extraUsed = false
      state.chosen = name === 'result' ? stops[3].correctChoiceId : null
      show('play', { transition })
    } else if (name === 'summary') {
      state.index = 10
      state.answers = [...sampleSummaryAnswers]
      show('summary', { transition })
    } else {
      if (name === 'title') {
        state.index = 3
        state.answers = [...firstAnswers]
        state.chosen = null
      }
      show(name, { transition })
    }
  }

  /* ---------- Panel: variant description ---------- */

  const specs = {
    a: {
      concept:
        'Teplý papír cestovního deníku. Ilustrace jsou pohlednice s bílým okrajem, kus sbírky je razítko s perforací, tlačítka jsou kožená s prošitím. Nejbližší dnešní hře, ale bez plochých ploch: papír, inkoust a razítka.',
      palette: [
        ['--bg', 'papír, pozadí'],
        ['--surface', 'karta, volba'],
        ['--text', 'inkoust, text'],
        ['--text-soft', 'vedlejší text'],
        ['--bar-bg', 'lišta'],
        ['--primary', 'hlavní tlačítko'],
        ['--accent', 'aktuální tečka, odlesk'],
        ['--stamp', 'razítko'],
        ['--correct', 'správně'],
        ['--wrong', 'chybně'],
      ],
      fonts: [
        'Nadpisy, logo i text: Iowan Old Style (Apple), jinde Palatino Linotype, Book Antiqua, Georgia. Kniha s patkami sedí k papíru a ručně kresleným ilustracím.',
        'Logo 40–56 px kurzíva 700 (na nízkém rámu na šířku 30 px); lišta 17 px kurzíva 700; otázka 20–24 px 700; nadpisy sekcí 20–24 px 700, skóre 72 px; volby a ovládání 17 px 600–700 (na nízkém rámu na šířku 15 px); štítky a popisky 14 px 600–700.',
      ],
      buttons: [
        'Hlavní (Pokračovat, Další): kožená #7A3B1E, krémový text, výška 56 px, rádius 10 px, vnitřní přerušované prošití.',
        'Vedlejší: papír #FFF7E6 s 2 px inkoustovým rámem; při stisku posun o 1 px dolů a tmavší papír.',
        'Volby: papírový lístek s 2 px rámem a číslem v kroužku; správně zelená výplň s fajfkou, chybně červená s křížkem.',
        'Žolíky: lístky s 2 px rámem, použitý je čárkovaný a přeškrtnutý. Fokus: 3 px inkoustový obrys s oddělovacím okrajem v barvě papíru.',
      ],
      motion: [
        'Úvod: čtyři pohlednice (PAR03, CPH06, LON10, B05) se po 2,5 s pokládají na stůl s mírným natočením a odcházejí doleva, smyčka 10 s, ease-out; nahoře poštovní razítko.',
        'Obrazovky: list papíru přijede zprava s natočením 0,6° za 360 ms (cubic-bezier(0.2, 0.7, 0.3, 1)), starý odjede doleva za 260 ms.',
        'Mezi otázkami: přelet tečky po mapě 400 ms (ease-in-out), pak se pohlednice nové scény otočí z boku za 420 ms.',
        'Volba 120 ms, verdikt 220 ms ease-out, nové razítko dosedne s mírným přeskokem 550 ms.',
      ],
      illustrations: [
        'Papír a karty berou krémovou #FFD796 a světla #FFF0C8 osvětleného kamene, inkoust je tmavá námořnická #202740 obrysů ilustrací, kůže je okrová #91562F ztmavená pro kontrast.',
        'Jantarová #E4A855 (medová vrstva) označuje aktuální otázku a odlesky. Ilustrace mají bílý okraj pohlednice, takže se nedotýkají barvy rozhraní a jejich sytost vynikne.',
        'Mapa jako stará cestovní mapa: papírová pevnina se zrnem, inkoustové mírně roztřesené pobřeží, pobřežní stín a rytinové linky moře. Hotová karta je červený kosočtverec, pohlednice jantarová tečka.',
      ],
    },
    b: {
      concept:
        'Večer na nábřeží: tmavé námořnické pozadí, zlaté linky a krémový text. Ilustrace září jako okna v soumraku, rozhraní ustupuje. Nejluxusnější a nejfilmovější varianta.',
      palette: [
        ['--bg', 'noc, pozadí'],
        ['--surface', 'karta, volba'],
        ['--surface-2', 'zvýrazněná plocha'],
        ['--text', 'krémový text'],
        ['--text-soft', 'vedlejší text'],
        ['--line', 'zlatá linka'],
        ['--primary', 'hlavní tlačítko'],
        ['--correct', 'správně'],
        ['--wrong', 'chybně'],
      ],
      fonts: [
        'Logo a nadpisy: Didot (Apple), jinde Bodoni MT, Baskerville, Georgia; logo verzálkami s prostrkáním. Text a volby: systémové bezpatkové (SF Pro, Segoe UI, Roboto) kvůli čitelnosti na tmavém.',
        'Logo 34–52 px 400 verzálky, prostrkání 0,14 em; lišta 17 px 400 verzálky; nadpisy sekcí 20–24 px 400 a skóre 72 px patkovým; otázka 20–24 px 600 bezpatkovým; volby 17 px 500; tlačítka 17 px 600 verzálky s prostrkáním 0,06 em; štítky 14 px 700 verzálky.',
      ],
      buttons: [
        'Hlavní: zlatá #E4A855 pilulka, tmavý text #141A2E, výška 56 px, verzálky s prostrkáním; stisk ztmaví zlato.',
        'Vedlejší: průhledné s 1,5 px zlatou linkou a krémovým textem, rádius 999 px.',
        'Volby: plocha #1F2742 se zlatou linkou, číslo patkovým písmem ve zlatě; správně zelená #2E6B4D, chybně #B4473F, obě s krémovým textem.',
        'Žolíky: zlaté linkové pilulky, použitý čárkovaný a přeškrtnutý. Fokus: 3 px krémový obrys s tmavým oddělovacím okrajem.',
      ],
      motion: [
        'Úvod: pomalá jízda kamery po pěti večerních scénách (STO05, PAR09, ROM10, AMS05, BRA04): každá 6 s, zvětšení 1,14 → 1,02 a posun, prolnutí 1,2 s ease-in-out, smyčka 30 s.',
        'Obrazovky: prolnutí přes tmu s oddálením 1,03 → 1 za 480 ms ease-in-out, starý odejde za 300 ms.',
        'Mezi otázkami: zlatá dráha a přelet tečky 400 ms, nová scéna se rozsvítí z tmy za 500 ms.',
        'Volba 120 ms, verdikt 220 ms ease-out, nové razítko se zlatě vysune 550 ms.',
      ],
      illustrations: [
        'Pozadí je tmavá námořnická #202740 ze stínů a obrysů ilustrací, prohloubená na #141A2E. Zlato je medová #E4A855 osvětleného kamene, krémový text světla #FFF0C8.',
        'Varianta navazuje na večerní a noční scény (odlesky v řece, lampy). Denní scény na tmavém podkladu působí jako prosvětlené okno; scéna má jemnou zlatou dvojitou linku.',
        'Mapa je noční: moře se světlem uprostřed, pevnina s jemným přechodem a zlaté pobřeží s tlumeným světlem. Hotová karta je krémový kosočtverec se zlatým okrajem, pohlednice zlatá tečka. Ve sbírce je stříbrné razítko stříbrné #C9CFDC a zlaté zlaté #E4A855.',
      ],
    },
    c: {
      concept:
        'Světlý a vzdušný akvarel: bílý papír s barevnými rozpitými skvrnami z palety ilustrací, zaoblené bezpatkové písmo a modrá voda jako jediný akcent. Nejmodernější a nejlehčí varianta.',
      palette: [
        ['--bg', 'papír, pozadí'],
        ['--surface', 'karta, volba'],
        ['--surface-2', 'tónovaná plocha'],
        ['--text', 'text'],
        ['--text-soft', 'vedlejší text'],
        ['--line', 'rámeček ovládání'],
        ['--primary', 'hlavní tlačítko'],
        ['--wash-blue', 'skvrna voda'],
        ['--wash-pink', 'skvrna soumrak'],
        ['--wash-honey', 'skvrna kámen'],
        ['--correct', 'správně'],
        ['--wrong', 'chybně'],
      ],
      fonts: [
        'Vše: Avenir Next (Apple), jinde Segoe UI, Roboto, systémové bezpatkové. Geometrické zaoblené tvary drží lehkost akvarelu.',
        'Logo 36–52 px 800; lišta 17 px 700; otázka 20–24 px 700; nadpisy sekcí 20–24 px 700, skóre 72 px 800; volby a ovládání 17 px 600–700; štítky 14 px 600–700.',
      ],
      buttons: [
        'Hlavní: modrá #2F5D9B, bílý text, výška 56 px, rádius 18 px; stisk tmavší modrá.',
        'Vedlejší: bílá s 2 px rámem #6F86B0 a rádiusem 18 px; v menu s ikonou nad textem.',
        'Volby: bílé karty s 2 px rámem a číslem v modrém kroužku; správně zelená #2E7350, chybně #B23A48 s bílým textem.',
        'Žolíky: bílé pilulky s 2 px rámem, použitý čárkovaný a přeškrtnutý. Fokus: 3 px modrý obrys s bílým oddělovacím okrajem.',
      ],
      motion: [
        'Úvod: tři okna s ilustracemi s rozpitým okrajem se pomalu vznášejí (7–9 s, ease-in-out), ve velkém okně se prolínají PAR03, B04 a CPH06 s posunem kamery, smyčka 18 s; za nimi dýchají akvarelové skvrny.',
        'Obrazovky: nová vyjede o 20 px zdola a zprůhlední se za 300 ms (cubic-bezier(0.2, 0.7, 0.3, 1)), stará zmizí za 200 ms.',
        'Mezi otázkami: přelet tečky 400 ms, nová scéna se rozlije z kruhu uprostřed za 600 ms.',
        'Volba 120 ms, verdikt 220 ms ease-out, nové razítko 550 ms.',
      ],
      illustrations: [
        'Akvarelové skvrny jsou modrá #426FAD (voda), soumrak #D184A8 a medová #E4A855 (kámen) z palety ilustrací v 14–26 % krytí. Akcentem je modrá vody ztmavená na #2F5D9B pro kontrast.',
        'Ilustrace stojí na bílé v zaobleném okně (rádius 24 px), takže jejich plné barvy jsou nejsilnějším prvkem obrazovky, jako barvy v akvarelovém skicáři.',
        'Mapa je akvarel: pevnina s rozpitým okrajem a nestejnoměrným pigmentem, u pobřeží zatečená barva a moře tmavší u břehů. Hotová karta je modrý kosočtverec, pohlednice medová tečka.',
      ],
    },
  }

  const contrastPairs = [
    ['--text', '--bg', 'Text na pozadí'],
    ['--text', '--surface', 'Text na kartě'],
    ['--text-soft', '--bg', 'Vedlejší text na pozadí'],
    ['--bar-text', '--bar-bg', 'Text lišty'],
    ['--on-primary', '--primary', 'Hlavní tlačítko'],
    ['--on-correct', '--correct', 'Správná volba'],
    ['--on-wrong', '--wrong', 'Chybná volba'],
  ]

  function luminance(hex) {
    const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    const [r, g, b] = channels.map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }

  function contrast(first, second) {
    const [light, dark] = [luminance(first), luminance(second)].sort((x, y) => y - x)
    return (light + 0.05) / (dark + 0.05)
  }

  const token = (name) => getComputedStyle(gameRoot).getPropertyValue(name).trim().toUpperCase()

  function renderSpec() {
    const spec = specs[state.variant]
    const list = (items) => `<ul class="panel-list">${items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>`
    document.getElementById('variant-spec').innerHTML = `
      <h2 class="panel-heading" id="spec-title">Varianta ${state.variant.toUpperCase()}: ${variantNames[state.variant]}</h2>
      <p class="spec-concept">${esc(spec.concept)}</p>
      <h3>Paleta (tokeny)</h3>
      <ul class="swatches">${spec.palette
        .map(([name, label]) => `<li class="swatch"><span class="swatch-chip" style="background:${token(name)}"></span><span>${esc(label)}<br /><code>${name} ${token(name)}</code></span></li>`)
        .join('')}</ul>
      <h3>Kontrast (WCAG AA: text 4,5 : 1)</h3>
      <ul class="panel-list">${contrastPairs
        .map(([text, background, label]) => `<li>${label}: ${contrast(token(text), token(background)).toFixed(1).replace('.', ',')} : 1</li>`)
        .join('')}</ul>
      <h3>Písmo</h3>${list(spec.fonts)}
      <h3>Tlačítka</h3>${list(spec.buttons)}
      <h3>Animace</h3>${list(spec.motion)}
      <h3>Vazba na ilustrace (BRIEF §9)</h3>${list(spec.illustrations)}`
  }

  /* ---------- Panel: controls and preview ---------- */

  const panel = document.querySelector('.panel')
  const isFull = params.get('frame') === 'full'
  if (isFull) document.body.classList.add('is-full-frame')

  function currentScreenPick() {
    if (state.screen === 'play') return state.chosen === null ? 'question' : 'result'
    return state.screen
  }

  function syncPanel() {
    gameRoot.dataset.variant = state.variant
    gameRoot.dataset.motion = reducedMotion() ? 'reduced' : 'full'
    for (const button of panel.querySelectorAll('[data-variant-pick]')) button.setAttribute('aria-pressed', String(button.dataset.variantPick === state.variant))
    for (const button of panel.querySelectorAll('[data-screen-pick]')) button.setAttribute('aria-pressed', String(button.dataset.screenPick === currentScreenPick()))
    for (const button of panel.querySelectorAll('[data-preview]')) button.setAttribute('aria-pressed', String(button.dataset.preview === state.preview))
    panel.querySelector('[name="reduced-motion"]').checked = state.reducedByChoice
    const query = new URLSearchParams({ variant: state.variant, screen: currentScreenPick(), view: state.preview })
    if (state.reducedByChoice) query.set('motion', 'reduced')
    history.replaceState(null, '', `?${query}${isFull ? '&frame=full' : ''}`)
    query.set('frame', 'full')
    document.getElementById('full-link').href = `./index.html?${query}`
  }

  function fitDevice() {
    if (isFull) return
    const [width, height] = previews[state.preview]
    const stage = document.getElementById('stage')
    const styles = getComputedStyle(stage)
    const room = {
      width: stage.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight),
      height: window.innerWidth >= 1000 ? stage.clientHeight - parseFloat(styles.paddingTop) - parseFloat(styles.paddingBottom) : height,
    }
    const scale = Math.min(1, room.width / width, room.height / height)
    const device = document.getElementById('device')
    device.style.width = `${width}px`
    device.style.height = `${height}px`
    device.style.transform = scale < 1 ? `scale(${scale})` : ''
    const holder = document.getElementById('device-holder')
    holder.style.width = `${width * scale}px`
    holder.style.height = `${height * scale}px`
    document.getElementById('preview-scale').textContent = scale < 1 ? `Zmenšeno na ${Math.round(scale * 100)} %, aby se rám vešel do okna.` : 'Ve skutečné velikosti.'
  }

  panel.addEventListener('click', (event) => {
    const control = event.target.closest('button')
    if (!control) return
    if (control.dataset.variantPick) {
      state.variant = control.dataset.variantPick
      syncPanel()
      renderSpec()
      jump(currentScreenPick(), false)
    } else if (control.dataset.screenPick) {
      jump(control.dataset.screenPick)
    } else if (control.dataset.preview) {
      state.preview = control.dataset.preview
      fitDevice()
      jump(currentScreenPick(), false)
    }
  })

  panel.querySelector('[name="reduced-motion"]').addEventListener('change', (event) => {
    state.reducedByChoice = event.target.checked
    syncPanel()
    jump(currentScreenPick(), false)
  })
  reducedMotionQuery.addEventListener('change', () => syncPanel())
  window.addEventListener('resize', () => {
    fitDevice()
    if (state.screen === 'map') placeMapPoints(gameRoot.querySelector('.screen.map-screen'))
  })

  syncPanel()
  renderSpec()
  fitDevice()
  const firstScreen = screenNames.includes(params.get('screen')) ? params.get('screen') : 'title'
  state.screen = firstScreen
  jump(firstScreen)
})()
