/**
 * Builds data.js for the clickable mockup from docs/game/cities/*.md and src/content/catalog.json, so the mockup opens
 * from file:// without fetch. Czech texts only, taken verbatim; the edits proposed in docs/game/NAVRH-MIX-OTAZKY.md are
 * applied as exact substring replacements, except the proposals marked "ověřit", whose stops the mockup never plays.
 *
 * Run from the repository root: node docs/design/mockup-mix/build-data.mjs
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const citiesDir = 'docs/game/cities'
const output = 'docs/design/mockup-mix/data.js'

/** Stops whose proposal in NAVRH-MIX-OTAZKY.md is marked "ověřit": left out of the mockup until checked. */
const unverified = ['BRA01', 'PAR01', 'BER01', 'LON03', 'PAR03', 'ATH03', 'LIS07']
/**
 * Stops the mockup does not play although their texts are complete. VIE10: the proposed question "Které vídeňské
 * muzeum má…" contains the name of its answer "Vídeňské muzeum", which no screen may show before the answer.
 */
const leftOut = ['VIE10']

/**
 * The edits of NAVRH-MIX-OTAZKY.md that change a text the player sees (question, choice, sentence after answering).
 * Edits to the place field are left out, since the game does not show it. Where the proposal gives only the changed
 * part ("…"), the rest of the sentence stays as it is.
 */
const edits = {
  // A) refers to the previous or next stop
  B02: [['s', 'Budínská hradní lanovka Sikló vede po strmých kolejích dolů k Řetězovému mostu.', 'Lanovka Sikló šplhá po tomto strmém svahu od nábřeží.']],
  B10: [['s', 'Zpátky na povrchu v Městském parku', 'V Městském parku']],
  STO09: [
    ['q', 'na samostatném ostrůvku u Gamla stan?', 'na samostatném ostrůvku u starého města?'],
    ['s', 'Při návratu kolem náměstí Birger Jarls torg', 'Na náměstí Birger Jarls torg'],
  ],
  P06: [
    ['q', 'Které věže vidíš na konci mostu před sebou?', 'Které věže stojí u této brány na konci pražského mostu?'],
    ['s', 'Na západním konci Karlova mostu vidíš dvě Malostranské mostecké věže spojené průchodem.', 'Na konci Mostecké ulice jsou dvě Malostranské mostecké věže spojené průchodem.'],
  ],
  LON10: [['s', 'Z promenády pod pevností', 'Z nábřežní promenády na severním břehu']],
  HEL05: [['s', 'Na okraji tržiště před parkem', 'Na náměstí u přístavu na konci parku']],
  HEL06: [['q', 'Který park zabírá podlouhlý pás mezi dvěma ulicemi?', 'Který helsinský park vyplňuje tento dlouhý pás mezi dvěma souběžnými ulicemi?']],
  HEL02: [['s', 'Při bočním pohledu na náměstí', 'Při bočním pohledu přes velké náměstí']],
  LIS01: [
    ['q', 'hustých střech pod hradem a příkrého svahu k řece?', 'hustých střech na příkrém svahu k řece?'],
    ['s', 'Z vyhlídky u hradu', 'Z vyhlídky nad starými střechami'],
  ],
  WAW07: [['s', 'Pod vysokým sloupem na náměstí', 'Pod vysokým sloupem na Hradním náměstí']],
  // B1) gives away another stop of the same city and level
  DUB02: [['q', 'Která dublinská ulice vede mezi Trinity College a bránou do St Stephen’s Green?', 'Kterou dublinskou ulici s pouličním muzikantem a stánky s květinami vidíš?']],
  BRU09: [['q', 'svírajícím svah pod Place Royale?', 'na svahu ulice Montagne de la Cour?']],
  MAD10: [
    ['q', 'u malého jezírka v Retiru', 'u malého jezírka ve velkém madridském parku'],
    ['s', 'U menšího jezírka v Retiru', 'U malého parkového jezírka'],
  ],
  VIE10: [
    ['q', 'Které muzeum na Karlově náměstí má', 'Které vídeňské muzeum má'],
    ['s', 'Na Karlově náměstí má Vídeňské muzeum tmavou nástavbu', 'Vídeňské muzeum má tmavou nástavbu'],
  ],
  OSL06: [
    ['q', 'přímo pod hradem Akershus vedle trajektového mola?', 'přímo pod hradbami staré pevnosti vedle trajektového mola?'],
    ['s', 'Pod valy Akershusu', 'Pod valy pevnosti'],
  ],
  B04: [['s', 'Ze severního chodníku Řetězového mostu vidíš', 'Z chodníku mostu vidíš']],
  BRA04: [['s', 'tu překračuje Dunaj', 'tu překračuje řeku']],
  BRU02: [['s', 'Pod věží na Grand-Place je dobře vidět', 'Na hlavním náměstí je dobře vidět']],
  HEL01: [['s', 'Na spodku schodiště Senátního náměstí', 'Pod schody katedrály']],
  LIS08: [['s', 'na břehu Teja', 'na břehu řeky']],
  MAD02: [['s', 'Katedrála Almudena stojí průčelím přímo proti královskému paláci.', 'Katedrála Almudena stojí průčelím proti paláci přes Plaza de la Armería.']],
  OSL02: [['s', 'V Bjørvice vidíš v muzeu MUNCH malovanou verzi', 'V muzeu v Bjørvice vidíš malovanou verzi']],
  REY02: [['s', 'Před Hallgrímskirkjou', 'Před kostelem']],
  REY06: [['s', 'Na náměstí Austurvöllur je dobře vidět tmavší kamenná budova s', 'Alþingishúsið, budova parlamentu, má tmavé kamenné průčelí s']],
  ROM02: [['s', 'Konstantinův oblouk stojí u Kolosea a má nad bočními průchody kulaté reliéfy.', 'Konstantinův oblouk má nad bočními průchody kulaté reliéfy.']],
  STO04: [['s', 'Na konci mostu Norrbro se u vstupu do Gamla stan zvedá Královský palác.', 'Na konci mostu Norrbro se nad vodou zvedá Královský palác.']],
  WAW03: [['s', 'Na konci Saské zahrady u otevřeného náměstí', 'Na konci městské zahrady u otevřeného náměstí']],
  // B2) gives away another stop of the same city in another level
  ATH10: [['q', 's Akropolí v pozadí?', 'se skalním vrchem s chrámy v pozadí?']],
  BER10: [
    ['q', 'mezi Rudou radnicí a televizní věží', 'mezi cihlovou radnicí a televizní věží'],
    ['s', 'u Rudé radnice', 'u cihlové radnice'],
  ],
  VIE05: [['q', 'před zakřiveným křídlem Hofburgu', 'před zakřiveným palácovým křídlem']],
  OSL09: [
    ['q', 'dvojité věže radnice v pozadí?', 'dvojité cihlové věže v pozadí?'],
    ['s', 'a věže radnice.', 'a dvojité cihlové věže.'],
  ],
  BER05: [
    ['c', 'Státní opera Unter den Linden', 'Berlínská státní opera'],
    ['s', 'Státní opera Unter den Linden má', 'Berlínská státní opera má'],
  ],
  ATH04: [['s', 's Parthenónem na vrcholu.', 's chrámem na vrcholu.']],
  ATH06: [['s', 'pod Akropolí', 'pod skálou s chrámy']],
  ATH07: [['s', 'Na vrcholu Akropole', 'Na vrcholu skály s chrámy']],
  ATH08: [['s', 'Pod Akropolí stojí', 'Pod skálou s chrámy stojí']],
  B09: [['s', 'Pod Náměstím hrdinů ve stanici Hősök tere právě přijíždí žlutý vlak linky M1.', 'Pod Andrássyho třídou přijíždí k nízkému nástupišti žlutý vlak linky M1.']],
  P04: [['s', 'přes kterou se klene Karlův most.', 'přes kterou se klene kamenný most se sochami.']],
  P07: [['s', 'bočním rameni Vltavy.', 'bočním rameni řeky.']],
  PAR09: [['s', 'obě ramena Seiny.', 'obě ramena řeky.']],
  PAR10: [['s', 'Z jižního břehu Seiny', 'Z jižního břehu řeky']],
  REY05: [['s', 'Ze severního břehu Tjörnin', 'Ze severního břehu jezírka v centru']],
  ROM04: [['s', 'Vedle úpatí Kapitolu se zvedá bílý památník Vittoriano.', 'Nad Piazza Venezia se zvedá bílý památník Vittoriano.']],
  STO05: [['s', 'kupeckých domů Gamla stan.', 'kupeckých domů ve Starém Městě.']],
  STO06: [['s', 'v Gamla stan', 've Starém Městě']],
  // C) the city name in the header makes the question easier
  ROM01: [['c', 'Arena di Verona', 'Marcellovo divadlo']],
  ATH09: [
    ['c', 'Bílá věž', 'Lysikratův pomník'],
    ['c', 'Hodinová věž v Nafpliu', 'Filopappův pomník'],
    ['s', 'pod Akropolí', 'pod skálou s chrámy'],
  ],
}

const levels = { Lehká: 'L', Těžká: 'T', Expert: 'E' }

function field(block, name) {
  const label = `- **${name}** — `
  const value = block
    .split('\n')
    .find((line) => line.startsWith(label))
    ?.slice(label.length)
    // A line ending in CRLF keeps its CR after the split; the value ends before it, as it did with a RegExp.
    .replace(/\r$/, '')
  if (!value) throw new Error(`Missing ${name} in ${block.split('\n')[0]}`)
  return value
}

/** "Question? A · **B** · C · D." into the question, four choices and the index of the bold one. */
function parseQuestion(id, line) {
  const split = line.indexOf('? ')
  const question = line.slice(0, split + 1)
  const rest = line.slice(split + 2).replace(/\.$/, '')
  const choices = rest.split(rest.includes(' · ') ? ' · ' : ' / ')
  const correct = choices.findIndex((choice) => choice.startsWith('**'))
  if (choices.length !== 4 || correct < 0) throw new Error(`Cannot parse the choices of ${id}: ${line}`)
  return { question, choices: choices.map((choice) => choice.replaceAll('**', '')), correct }
}

function applyEdits(id, stop) {
  for (const [part, from, to] of edits[id] ?? []) {
    if (part === 'c') {
      const index = stop.choices.indexOf(from)
      if (index < 0) throw new Error(`${id}: choice "${from}" not found`)
      stop.choices[index] = to
      continue
    }
    const key = part === 'q' ? 'question' : 'sentence'
    if (!stop[key].includes(from)) throw new Error(`${id}: "${from}" not found in ${key}`)
    stop[key] = stop[key].replace(from, to)
  }
}

const catalog = JSON.parse(readFileSync('src/content/catalog.json', 'utf8'))
const placeholders = new Set(JSON.parse(readFileSync('public/scenes/placeholders.json', 'utf8')).stopIds)
const stops = {}
const stopIdsByCity = {}
const used = new Set()

for (const file of readdirSync(citiesDir)) {
  const text = readFileSync(`${citiesDir}/${file}`, 'utf8')
  for (const block of text.split(/^## /m).slice(1)) {
    const [id, levelName] = block.split('\n')[0].split(' · ').map((part) => part.trim())
    const prefix = id.replace(/\d+$/, '')
    const city = catalog.cities.find((entry) => entry.postcard.stopId.replace(/\d+$/, '') === prefix)
    if (!city) throw new Error(`No catalog city for ${id}`)
    ;(stopIdsByCity[city.id] ??= []).push(id)
    const base = { id, city: city.id, level: levels[levelName] }
    if (unverified.includes(id)) {
      stops[id] = { ...base, leftOut: true }
      continue
    }
    const stop = {
      ...base,
      ...parseQuestion(id, field(block, 'CS')),
      sentence: field(block, 'Po odpovědi CS'),
      scene: field(block, 'Popis scény CS / EN').split(' / ')[0],
      placeholder: placeholders.has(id),
    }
    applyEdits(id, stop)
    if (edits[id]) used.add(id)
    if (leftOut.includes(id)) stop.leftOut = true
    stops[id] = stop
  }
}

const unused = Object.keys(edits).filter((id) => !used.has(id))
if (unused.length > 0) throw new Error(`Edits not applied: ${unused.join(', ')}`)

const cities = catalog.cities.map((city) => {
  const ids = stopIdsByCity[city.id]
  const counts = ['L', 'T', 'E'].map((level) => ids.filter((id) => stops[id].level === level).length)
  if (counts.join() !== '4,4,2') throw new Error(`${city.id} has ${counts.join('/')} stops per level`)
  return { id: city.id, name: city.name.cs, lat: city.coordinates.lat, lon: city.coordinates.lon, postcard: city.postcard.stopId, stops: ids }
})

const header = '// Generated by build-data.mjs from docs/game/cities/*.md and src/content/catalog.json. Do not edit by hand.\n'
writeFileSync(output, `${header}window.MOCKUP_DATA = ${JSON.stringify({ cities, stops }, null, 1)};\n`)
console.log(`Wrote ${output}: ${cities.length} cities, ${Object.keys(stops).length} stops, ${used.size} edited, ${unverified.length + leftOut.length} left out`)
