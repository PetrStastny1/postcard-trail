import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { type Rolldown, build } from 'vite'
import type { Catalog, Route } from '../../src/content/types.ts'

const repoRoot = path.resolve(import.meta.dirname, '../..')
// BRIEF §14, in decimal bytes: CrazyGames takes at most 250 MB in 1500 files, Poki and CrazyGames want the download up
// to the first question below 8 MB. The title's start payload has its own 1250 kB budget, measured by
// e2e/performance.spec.ts on the real app; this test counts that budget in full.
const maxBuildBytes = 250_000_000
const maxBuildFiles = 1500
const maxFirstQuestionBytes = 8_000_000
const maxStartBytes = 1_250_000
// BRIEF §14: a stopped music request loses only the bytes in flight, on the lab connection (5 Mb/s, RTT 100 ms) a
// window of about 62.5 kB and one 64 KiB read block of the browser. Each hold stops each of the two tracks at most
// once, and music runs between holds only before the route starts, while settings opened during the route load stay
// open, from a first scene decoded in a hidden page until it is shown (the preload starts only then) and after each
// failure until "Try again"; the reserve covers the start, the settings, the hidden page and three tries again.
const bytesLostPerStoppedMusicRequest = 130_000
const maxStoppedMusicRequests = 2 * (1 + 1 + 1 + 3)

const catalog = JSON.parse(readFileSync(path.join(repoRoot, 'src/content/catalog.json'), 'utf8')) as Catalog
const readRoute = (cityId: string) =>
  JSON.parse(readFileSync(path.join(repoRoot, 'src/content/routes', `${cityId}.json`), 'utf8')) as Route

const workDirectory = mkdtempSync(path.join(tmpdir(), 'content-build-'))
after(() => rmSync(workDirectory, { recursive: true, force: true }))

function directoryFiles(directory: string) {
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .map((file) => statSync(path.join(directory, file)))
    .filter((stats) => stats.isFile())
}

function directoryBytes(directory: string): number {
  return directoryFiles(directory).reduce((total, stats) => total + stats.size, 0)
}

function kilobytes(bytes: number): string {
  return `${(bytes / 1000).toFixed(1)} kB`
}

test('the build keeps every route in its own file, stays within the portal limits and the first question within 8 MB', async (t) => {
  const entry = path.join(workDirectory, 'entry.ts')
  const outDir = path.join(workDirectory, 'dist')
  writeFileSync(
    entry,
    [
      `import { catalog } from ${JSON.stringify(path.join(repoRoot, 'src/content/catalog.ts'))}`,
      `import { loadRoute } from ${JSON.stringify(path.join(repoRoot, 'src/content/index.ts'))}`,
      'document.title = catalog.cities[0].name.en',
      'void loadRoute(catalog.cities[0].id).then((route) => { document.body.dataset.stops = String(route.stops.length) })',
    ].join('\n'),
  )

  const result = await build({
    root: repoRoot,
    configFile: false,
    logLevel: 'silent',
    publicDir: path.join(repoRoot, 'public'),
    build: { outDir, emptyOutDir: true, reportCompressedSize: false, rolldownOptions: { input: entry } },
  })
  const output = (result as Rolldown.RolldownOutput).output
  const chunks = output.filter((file): file is Rolldown.OutputChunk => file.type === 'chunk')

  const assets = output.filter((file): file is Rolldown.OutputAsset => file.type === 'asset')
  const routeFiles = catalog.cities.map((city) => {
    const routeModule = path.join(repoRoot, 'src/content/routes', `${city.id}.json`)
    assert.ok(!chunks.some((chunk) => chunk.moduleIds.includes(routeModule)), `${city.id} is in no chunk of code`)
    const containing = assets.filter((asset) => asset.originalFileNames.some((name) => path.resolve(repoRoot, name) === routeModule))
    assert.equal(containing.length, 1, `${city.id} is exactly one file`)
    return containing[0].fileName
  })
  assert.equal(new Set(routeFiles).size, 20, 'every route has its own file')

  const entryChunks = chunks.filter((chunk) => chunk.isEntry)
  assert.equal(entryChunks.length, 1)
  const entryCode = entryChunks[0].code
  const paris01 = readRoute('paris').stops.find((stop) => stop.id === 'PAR01')
  const budapest09 = readRoute('budapest').stops.find((stop) => stop.id === 'B09')
  assert.ok(paris01 && budapest09)
  for (const routeText of [paris01.question.en, paris01.question.cs, budapest09.question.en, budapest09.question.cs]) {
    assert.ok(entryCode.includes(routeText) === false, `the entry chunk contains "${routeText}"`)
  }
  assert.ok(entryCode.includes(catalog.cities[0].name.en), 'the catalog is in the entry chunk')

  const scenes = readdirSync(path.join(outDir, 'scenes')).filter((file) => file.endsWith('.webp'))
  assert.equal(scenes.length, 200)
  const entryGzipBytes = gzipSync(entryCode).length
  const sceneBytes = directoryBytes(path.join(outDir, 'scenes'))
  const buildBytes = directoryBytes(outDir)
  t.diagnostic(`entry chunk: ${kilobytes(Buffer.byteLength(entryCode))}, gzip ${kilobytes(entryGzipBytes)}`)
  t.diagnostic(`route files: ${routeFiles.length}`)
  t.diagnostic(`scenes: ${scenes.length} files, ${kilobytes(sceneBytes)}`)
  const buildFiles = directoryFiles(outDir).length
  t.diagnostic(`whole build: ${kilobytes(buildBytes)} of ${kilobytes(maxBuildBytes)}, ${buildFiles} of ${maxBuildFiles} files`)
  assert.ok(buildBytes <= maxBuildBytes, `the build has ${buildBytes} bytes`)
  assert.ok(buildFiles <= maxBuildFiles, `the build has ${buildFiles} files`)

  // The worst route up to its first question: the title's start payload, the largest route chunk and the placeholder
  // list (gzip), both music tracks (MP3 does not compress), the two largest scenes, the first and the preloaded one, and
  // the bytes lost by stopped music requests.
  const largestRouteGzipBytes = Math.max(
    ...routeFiles.map((fileName) => gzipSync(readFileSync(path.join(outDir, fileName))).length),
  )
  const placeholderListGzipBytes = gzipSync(readFileSync(path.join(outDir, 'scenes/placeholders.json'))).length
  const musicBytes = directoryBytes(path.join(outDir, 'music'))
  const twoLargestSceneBytes = scenes
    .map((file) => statSync(path.join(outDir, 'scenes', file)).size)
    .sort((a, b) => b - a)
    .slice(0, 2)
    .reduce((total, bytes) => total + bytes, 0)
  const stoppedMusicBytes = maxStoppedMusicRequests * bytesLostPerStoppedMusicRequest
  const firstQuestionBytes =
    maxStartBytes + largestRouteGzipBytes + placeholderListGzipBytes + musicBytes + twoLargestSceneBytes + stoppedMusicBytes
  t.diagnostic(
    `first question, worst case: start budget ${kilobytes(maxStartBytes)} + route ${kilobytes(largestRouteGzipBytes)} + placeholder list ${kilobytes(placeholderListGzipBytes)} + music ${kilobytes(musicBytes)} + two largest scenes ${kilobytes(twoLargestSceneBytes)} + stopped music requests ${kilobytes(stoppedMusicBytes)} = ${kilobytes(firstQuestionBytes)} of ${kilobytes(maxFirstQuestionBytes)}`,
  )
  assert.ok(firstQuestionBytes < maxFirstQuestionBytes, `the first question needs ${firstQuestionBytes} bytes`)
})
