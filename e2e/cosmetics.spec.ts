import { expect, test, type Page } from '@playwright/test'
import { seedCoins, seedStorage, startParis } from './game.ts'

// The looks the player bought show on the game screen (brief §11): the route marker, the frame of the scene and the card theme.

interface Look {
  name: string
  marker: string
  frame: string
  cardTheme: string
}

const looks: Look[] = [
  { name: 'default', marker: 'plane', frame: 'white-border', cardTheme: 'plain-card' },
  { name: 'train, brass rail, ticket', marker: 'train', frame: 'brass-rail', cardTheme: 'ticket' },
  { name: 'yacht, airmail, meridians', marker: 'yacht', frame: 'airmail', cardTheme: 'meridians' },
]

async function seedLook(page: Page, look: Look) {
  const bought = Object.fromEntries([look.marker, look.frame, look.cardTheme].filter((id) => !['plane', 'white-border', 'plain-card'].includes(id)).map((id) => [id, 1]))
  await seedStorage(page, { appearance: { marker: look.marker, frame: look.frame, cardTheme: look.cardTheme } })
  await seedCoins(page, 0, bought)
}

async function drawn(page: Page) {
  return page.evaluate(() => {
    const frame = getComputedStyle(document.querySelector('.scene-frame') as Element)
    const card = getComputedStyle(document.querySelector('.card') as Element)
    return {
      frame: document.querySelector('.play')?.getAttribute('data-frame'),
      card: document.querySelector('.play')?.getAttribute('data-card'),
      marker: document.querySelector('.trail-stop.current')?.innerHTML ?? '',
      frameLook: [frame.boxShadow, frame.borderTopColor, frame.borderTopWidth, frame.backgroundColor, frame.outlineStyle].join('|'),
      cardLook: [card.backgroundImage, card.backgroundColor, card.borderTopColor, getComputedStyle(document.querySelector('.card') as Element, '::before').content].join('|'),
    }
  })
}

test('three non-default looks set in the save show on the game screen, each different from the default and from each other', async ({ browser }) => {
  const seen = new Map<string, Awaited<ReturnType<typeof drawn>>>()
  for (const look of looks) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const lookPage = await context.newPage()
    await seedLook(lookPage, look)
    await startParis(lookPage, { pausedClock: true })
    const result = await drawn(lookPage)
    expect(result.frame).toBe(look.frame)
    expect(result.card).toBe(look.cardTheme)
    seen.set(look.name, result)
    await context.close()
  }
  const [plain, first, second] = [...seen.values()]
  for (const field of ['marker', 'frameLook', 'cardLook'] as const) {
    expect(new Set([plain[field], first[field], second[field]]).size, `${field} differs between the three looks`).toBe(3)
  }
})

test('a look that is not owned falls back to the default', async ({ page }) => {
  await seedStorage(page, { appearance: { marker: 'yacht', frame: 'airmail', cardTheme: 'meridians' } })
  await startParis(page, { pausedClock: true })
  await expect(page.locator('.play')).toHaveAttribute('data-frame', 'white-border')
  await expect(page.locator('.play')).toHaveAttribute('data-card', 'plain-card')
})
