import { expect, type Page } from '@playwright/test'

// D2, brief §9: WCAG AA contrast measured on the rendered screen, against the pixels really behind each text and
// beside each focus ring, so scrims, tinted panels, images and translucent colours all count.

interface TextSample {
  text: string
  /** Text colour as drawn: RGB 0–255 and the alpha of the colour times the opacity of every ancestor. */
  color: [number, number, number, number]
  large: boolean
  rects: { left: number; top: number; width: number; height: number }[]
}

interface RingSample {
  name: string
  /**
   * Per side of the control, the places along it, and at each place points across the band of the ring and its halo,
   * from just inside to just outside.
   */
  sides: [number, number][][][]
  /** Both images are cut to this part of the window, so a ring is drawn and decoded around its control only. */
  clip: Clip
  focused: string
  unfocused: string
}

interface Clip {
  x: number
  y: number
  width: number
  height: number
}

/** Draws the screen as it is, or with every text and focus ring made transparent, and returns it as a data URL. */
async function shot(page: Page, hideText: boolean, clip?: Clip): Promise<string> {
  const style = hideText
    ? await page.addStyleTag({ content: '*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; transition: none !important }' })
    : null
  const png = await page.screenshot({ animations: 'disabled', caret: 'hide', scale: 'css', clip })
  await style?.evaluate((node) => (node as Element).remove())
  return `data:image/png;base64,${png.toString('base64')}`
}

/** The texts of the top layer that are visible and not covered, with their drawn colour and line boxes. */
async function visibleTexts(page: Page): Promise<{ samples: TextSample[]; inactive: number }> {
  // Hit testing must find labels that let clicks through (the hints) as the text on top.
  const reach = await page.addStyleTag({ content: '* { pointer-events: auto !important }' })
  const found = await page.evaluate(() => {
    const parse = (value: string) => (value.match(/[\d.]+/g) ?? []).map(Number)
    const layer: Element = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body
    const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT)
    const samples: TextSample[] = []
    let inactive = 0
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement
      const text = node.textContent?.trim() ?? ''
      if (!parent || !text || parent.closest('script, style, title')) continue
      if (!parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      const rects = [...range.getClientRects()].filter((rect) => {
        if (rect.width < 2 || rect.height < 2) return false
        const x = rect.left + rect.width / 2
        const y = rect.top + rect.height / 2
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return false
        const hit = document.elementFromPoint(x, y)
        // Text clipped away (screen reader only) or covered by another element is not seen, so it is not measured.
        return hit !== null && parent.contains(hit)
      })
      if (rects.length === 0) continue
      if (parent.closest(':disabled, [aria-disabled="true"]')) inactive++
      const style = getComputedStyle(parent)
      const [r, g, b, a = 1] = parse(style.color)
      let opacity = a
      for (let ancestor: Element | null = parent; ancestor; ancestor = ancestor.parentElement) opacity *= Number(getComputedStyle(ancestor).opacity)
      const size = parseFloat(style.fontSize)
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700)
      samples.push({ text, color: [r, g, b, opacity], large, rects: rects.map(({ left, top, width, height }) => ({ left, top, width, height })) })
    }
    return { samples, inactive }
  })
  await reach.evaluate((node) => (node as Element).remove())
  return found
}

/** How far around a control its focus ring and halo are read; the outline offset and width are a few pixels. */
const ringClipMargin = 16

/**
 * Draws every control of the top layer without and with keyboard focus and returns both images and, per side,
 * points across its focus ring: the ring is seen where those pixels change from what was drawn there before.
 */
async function focusRings(page: Page): Promise<RingSample[]> {
  const count = await page.evaluate(() => {
    const layer: ParentNode = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document
    const controls = [...layer.querySelectorAll<HTMLElement>('button, [href], input, [tabindex]:not([tabindex="-1"])')].filter(
      (node) => !(node as HTMLButtonElement).disabled && node.checkVisibility({ visibilityProperty: true }) && node.getBoundingClientRect().width > 1,
    )
    document.querySelectorAll('[data-ring-probe]').forEach((node) => node.removeAttribute('data-ring-probe'))
    controls.forEach((node, index) => node.setAttribute('data-ring-probe', String(index)))
    return controls.length
  })
  const rings: RingSample[] = []
  // A key press first, so a programmatic focus counts as keyboard focus and shows the ring.
  await page.keyboard.press('Shift')
  for (let index = 0; index < count; index++) {
    const probe = page.locator(`[data-ring-probe="${index}"]`)
    const clip = await probe.evaluate((node, margin) => {
      node.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      ;(document.activeElement as HTMLElement | null)?.blur()
      const box = node.getBoundingClientRect()
      const left = Math.max(0, Math.floor(box.left - margin))
      const top = Math.max(0, Math.floor(box.top - margin))
      const right = Math.min(innerWidth, Math.ceil(box.right + margin))
      const bottom = Math.min(innerHeight, Math.ceil(box.bottom + margin))
      return { x: left, y: top, width: right - left, height: bottom - top }
    }, ringClipMargin)
    expect(clip.width > 0 && clip.height > 0, `control ${index} lies in the window after scrolling it into view`).toBe(true)
    const unfocused = await shot(page, false, clip)
    const ring = await probe.evaluate((node: HTMLElement) => {
      node.focus()
      const style = getComputedStyle(node)
      const name = `${node.tagName.toLowerCase()} "${(node.getAttribute('aria-label') ?? node.textContent ?? '').trim().slice(0, 30)}"`
      if (!node.matches(':focus-visible') || style.outlineStyle === 'none') return { name, sides: [] }
      const offset = parseFloat(style.outlineOffset)
      const width = parseFloat(style.outlineWidth)
      const box = node.getBoundingClientRect()
      // Distances outward from the border edge; a negative offset draws the ring inside the box.
      const distances = [offset - 1, offset + 0.5, offset + width / 2, offset + width - 0.5, offset + width + 0.5]
      // A quarter, half and three quarters along each side, so a thin line of the picture under one spot does not
      // decide for the whole side.
      const along = [0.25, 0.5, 0.75]
      const sides = [
        (d: number, f: number) => [box.left + box.width * f, box.top - d],
        (d: number, f: number) => [box.left + box.width * f, box.bottom + d],
        (d: number, f: number) => [box.left - d, box.top + box.height * f],
        (d: number, f: number) => [box.right + d, box.top + box.height * f],
      ].map((side) => along.map((f) => distances.map((d) => side(d, f)) as [number, number][]))
      // A side beyond the window edge cannot be drawn by any page; the other sides must show the ring.
      const inside = (places: [number, number][][]) => places.flat().every(([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight)
      return { name, sides: sides.map((places) => (inside(places) ? places : [])) }
    })
    expect(ring.sides.flat(2).length, `${ring.name} shows a focus ring`).toBeGreaterThan(0)
    const outside = ring.sides.flat(2).filter(([x, y]) => x < clip.x || y < clip.y || x >= clip.x + clip.width || y >= clip.y + clip.height)
    expect(outside, `${ring.name}: the ring lies within ${ringClipMargin} px of the control`).toEqual([])
    rings.push({ ...ring, clip, unfocused, focused: await shot(page, false, clip) })
  }
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  return rings
}

/** Reads pixels of a screenshot in the page, where a canvas can decode it. */
export function readPixels(page: Page, image: string, points: [number, number][]): Promise<[number, number, number][]> {
  return page.evaluate(
    async ({ image, points }) => {
      const bitmap = await createImageBitmap(await (await fetch(image)).blob())
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!context) throw new Error('No 2d canvas.')
      context.drawImage(bitmap, 0, 0)
      return points.map(([x, y]) => {
        const [r, g, b] = context.getImageData(Math.min(bitmap.width - 1, Math.max(0, Math.floor(x))), Math.min(bitmap.height - 1, Math.max(0, Math.floor(y))), 1, 1).data
        return [r, g, b] as [number, number, number]
      })
    },
    { image, points },
  )
}

function luminance([r, g, b]: number[]): number {
  const channel = (value: number) => {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export function contrast(first: number[], second: number[]): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a)
  return (light + 0.05) / (dark + 0.05)
}

export interface ContrastReport {
  texts: number
  rings: number
  /** Texts on disabled controls; WCAG exempts them, but they are measured and held to the same ratio. */
  inactive: number
  lowestText: number
  lowestRing: number
}

/** A window or card that is still fading in is drawn pale, so it is measured once it has settled. */
function settle(page: Page) {
  return page.evaluate(() => {
    const animations = [...document.querySelectorAll('dialog[open], .play, .screen')].flatMap((node) => node.getAnimations({ subtree: true }))
    return Promise.allSettled(animations.filter((animation) => Number(animation.effect?.getComputedTiming().endTime ?? Infinity) <= 2000).map((animation) => animation.finished))
  })
}

/**
 * Every visible text of the top layer reaches 4.5:1 against the pixels behind it (large text 3:1), and every focus ring
 * changes the pixels it is drawn on by at least 3:1 on every side, so it stands out from the surface next to it.
 */
export async function expectReadableScreen(page: Page, where: string, { rings = true } = {}): Promise<ContrastReport> {
  await settle(page)
  const { samples, inactive } = await visibleTexts(page)
  const background = await shot(page, true)
  const problems: string[] = []
  let lowestText = Infinity
  const textPoints = samples.map((sample) =>
    sample.rects.flatMap((rect) =>
      [0.2, 0.5, 0.8].flatMap((fx) => [0.3, 0.5, 0.7].map((fy) => [rect.left + rect.width * fx, rect.top + rect.height * fy] as [number, number])),
    ),
  )
  // One read for all texts, so the screenshot is decoded once per screen rather than once per text.
  const allPixels = await readPixels(page, background, textPoints.flat())
  let read = 0
  for (const [index, sample] of samples.entries()) {
    const pixels = allPixels.slice(read, read + textPoints[index].length)
    read += textPoints[index].length
    const [r, g, b, alpha] = sample.color
    const ratio = Math.min(
      ...pixels.map((pixel) => {
        const drawn = [r, g, b].map((channel, index) => channel * alpha + pixel[index] * (1 - alpha))
        return contrast(drawn, pixel)
      }),
    )
    lowestText = Math.min(lowestText, ratio)
    const needed = sample.large ? 3 : 4.5
    if (ratio < needed) problems.push(`"${sample.text.slice(0, 40)}" ${ratio.toFixed(2)}:1 < ${needed}:1`)
  }

  let lowestRing = Infinity
  const measured = rings ? await focusRings(page) : []
  for (const ring of measured) {
    const points = ring.sides.flat(2).map(([x, y]) => [x - ring.clip.x, y - ring.clip.y] as [number, number])
    const [before, after] = await Promise.all([readPixels(page, ring.unfocused, points), readPixels(page, ring.focused, points)])
    let ringRead = 0
    ring.sides.forEach((places, sideIndex) => {
      if (places.length === 0) return
      // Across the band the strongest change counts: the ring, or its halo where the ring itself sits on a dark
      // surface. Along the side the weakest place counts, so the ring shows at every one of them.
      const ratio = Math.min(
        ...places.map((band) =>
          Math.max(
            ...band.map(() => {
              const change = contrast(before[ringRead], after[ringRead])
              ringRead++
              return change
            }),
          ),
        ),
      )
      lowestRing = Math.min(lowestRing, ratio)
      if (ratio < 3) problems.push(`focus ring of ${ring.name}, side ${['top', 'bottom', 'left', 'right'][sideIndex]}: ${ratio.toFixed(2)}:1 < 3:1`)
    })
  }
  expect(samples.length, `${where}: texts found`).toBeGreaterThan(0)
  expect(problems, where).toEqual([])
  return { texts: samples.length, rings: measured.length, inactive, lowestText, lowestRing }
}

/**
 * WCAG 1.4.11: the edge of every visible control and collection piece matched by `selector` stands out 3:1 from the
 * ground just outside it, read from the screen at the middle of each side. Returns the lowest ratio.
 */
export async function expectEdgesStandOut(page: Page, where: string, selector: string): Promise<number> {
  await settle(page)
  const edges = await page.evaluate((selector) => {
    const parse = (value: string) => (value.match(/[\d.]+/g) ?? []).map(Number)
    const layer: ParentNode = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document
    return [...layer.querySelectorAll<HTMLElement>(selector)]
      .filter((node) => node.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && parseFloat(getComputedStyle(node).borderTopWidth) > 0)
      .map((node) => {
        const style = getComputedStyle(node)
        const box = node.getBoundingClientRect()
        const outside = 3
        // A button's ledge (a solid shadow straight down) belongs to the button, so its ground starts under the ledge.
        const ledge = Number(style.boxShadow.match(/\) 0px ([\d.]+)px 0px 0px/)?.[1] ?? 0)
        return {
          name: `${node.tagName.toLowerCase()}.${node.className} "${(node.getAttribute('aria-label') ?? node.textContent ?? '').trim().slice(0, 30)}"`,
          // The edge is drawn over the control's own background, and what is see-through shows the ground.
          layers: [parse(style.backgroundColor), parse(style.borderTopColor)],
          points: [
            [box.left + box.width / 2, box.top - outside],
            [box.left + box.width / 2, box.bottom + ledge + outside],
            [box.left - outside, box.top + box.height / 2],
            [box.right + outside, box.top + box.height / 2],
          ].filter(([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight) as [number, number][],
        }
      })
  }, selector)
  expect(edges.length, `${where}: edges found`).toBeGreaterThan(0)
  const screen = await shot(page, false)
  const grounds = await readPixels(page, screen, edges.flatMap((edge) => edge.points))
  let read = 0
  let lowest = Infinity
  const problems: string[] = []
  for (const edge of edges) {
    for (const ground of grounds.slice(read, read + edge.points.length)) {
      const drawn = edge.layers.reduce<number[]>((under, [red, green, blue, alpha = 1]) => [red, green, blue].map((value, channel) => value * alpha + under[channel] * (1 - alpha)), ground)
      const ratio = contrast(drawn, ground)
      lowest = Math.min(lowest, ratio)
      if (ratio < 3) problems.push(`edge of ${edge.name} ${ratio.toFixed(2)}:1 < 3:1`)
    }
    read += edge.points.length
  }
  expect(problems, where).toEqual([])
  return lowest
}

/**
 * Every visible icon matched by `selector` (an `svg` drawn in its `currentColor`) reaches 3:1 against its own surface:
 * the pixels under the icon's box with the icons hidden, so a glass chip is read as drawn over the picture behind it.
 * Returns the lowest ratio.
 */
export async function expectIconsStandOut(page: Page, where: string, selector: string): Promise<number> {
  const icons = await page.evaluate((selector) => {
    const parse = (value: string) => (value.match(/[\d.]+/g) ?? []).map(Number)
    return [...document.querySelectorAll<SVGElement>(selector)]
      .filter((icon) => icon.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && icon.getBoundingClientRect().width > 1)
      .map((icon) => {
        const box = icon.getBoundingClientRect()
        const host = icon.closest('button, p, div, li') as HTMLElement
        return {
          name: `${host.className} "${(host.getAttribute('aria-label') ?? host.textContent ?? '').trim().slice(0, 30)}"`,
          color: parse(getComputedStyle(icon).color).slice(0, 3),
          points: [
            [0.15, 0.15],
            [0.85, 0.15],
            [0.5, 0.5],
            [0.15, 0.85],
            [0.85, 0.85],
          ].map(([fx, fy]) => [box.left + box.width * fx, box.top + box.height * fy] as [number, number]),
        }
      })
  }, selector)
  expect(icons.length, `${where}: icons found`).toBeGreaterThan(0)
  const hidden = await page.addStyleTag({ content: `${selector} { visibility: hidden !important }` })
  const surface = await shot(page, false)
  await hidden.evaluate((node) => (node as Element).remove())
  const grounds = await readPixels(page, surface, icons.flatMap((icon) => icon.points))
  let read = 0
  let lowest = Infinity
  const problems: string[] = []
  for (const icon of icons) {
    const ratio = Math.min(...grounds.slice(read, read + icon.points.length).map((ground) => contrast(icon.color, ground)))
    read += icon.points.length
    lowest = Math.min(lowest, ratio)
    if (ratio < 3) problems.push(`icon of ${icon.name} ${ratio.toFixed(2)}:1 < 3:1`)
  }
  expect(problems, where).toEqual([])
  return lowest
}
