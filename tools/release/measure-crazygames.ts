/**
 * Measures the CrazyGames build as the portal's QA does: served from a subfolder, the bytes downloaded until the title
 * shows and until the first question runs (the first `gameplayStart`), the requests that left the bundle, and the size
 * and file count of the folder.
 *
 *   npm run build:crazygames && node tools/release/measure-crazygames.ts
 */
import { chromium } from '@playwright/test'
import { createServer } from 'node:http'
import { readFile, readdir, stat } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../../dist')
const folder = join(root, 'crazygames')
const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webm': 'video/webm' }

async function files(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true })
  return (await Promise.all(entries.map((entry) => (entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)])))).flat()
}

const all = await files(folder)
const total = (await Promise.all(all.map((file) => stat(file)))).reduce((sum, info) => sum + info.size, 0)

// The bundle under /some/sub/folder/, as a portal CDN serves it.
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname)
  const prefix = '/games/postcard-trail/'
  if (!path.startsWith(prefix)) return response.writeHead(404).end()
  const file = join(folder, path.slice(prefix.length) || 'index.html')
  try {
    const body = await readFile(file.endsWith('/') ? join(file, 'index.html') : file)
    response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(body)
  } catch {
    response.writeHead(404).end()
  }
})
await new Promise<void>((done) => server.listen(43399, '127.0.0.1', done))
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome' })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
let bytes = 0
const outside: string[] = []
const missing: string[] = []
// Only the chosen traveller's files may load before a game; the other seven load when they are chosen.
const avatarFiles: string[] = []
page.on('response', async (response) => {
  const url = response.url()
  const avatarFile = /\/avatars\/(.+)$/.exec(url)?.[1]
  if (avatarFile) avatarFiles.push(avatarFile)
  if (!url.startsWith('http://127.0.0.1:43399/')) return outside.push(url)
  if (response.status() === 404) missing.push(url)
  bytes += Number(response.headers()['content-length'] ?? (await response.body().catch(() => Buffer.alloc(0))).length)
})
await page.goto('http://127.0.0.1:43399/games/postcard-trail/')
await page.locator('.title-play').waitFor()
await page.waitForLoadState('networkidle')
const title = bytes
await page.locator('.title-play').click()
await page.locator('.play[data-state="question"]').waitFor({ timeout: 30_000 })
await page.waitForLoadState('networkidle')
const question = bytes
await browser.close()
server.close()
const mb = (value: number) => `${(value / 1024 / 1024).toFixed(2)} MB`
process.stdout.write(
  [
    `files: ${all.length} (limit 1500)`,
    `total: ${mb(total)} (limit 250 MB)`,
    `downloaded until the title: ${mb(title)}`,
    `downloaded until the first question (first gameplayStart): ${mb(question)} (limit 50 MB, 20 MB for mobile)`,
    `avatar files until the first question: ${avatarFiles.join(', ') || 'none'}`,
    `requests outside the bundle: ${outside.length ? outside.join(', ') : 'none'}`,
    `missing files from a subfolder: ${missing.length ? missing.join(', ') : 'none'}`,
  ].join('\n') + '\n',
)
