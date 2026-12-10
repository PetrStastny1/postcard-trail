import { element, icons } from './element.ts'

export interface MoreContentOptions {
  /** The glass ring with a chevron over the faded edge. A list inside a card has only the fade. */
  ring?: boolean
}

/**
 * Marks a scroller with `has-more` while its content continues below the bottom edge, so a cut-off control reads as
 * "scroll for more". Watches the scroller, its children (text size, re-renders) and the scroll position. The ring is a
 * sibling placed over the scroller's lower edge, so the fade does not mask it; it needs a positioned parent.
 */
export function markMoreContent(scroller: HTMLElement, { ring = true }: MoreContentOptions = {}): void {
  const indicator = ring ? element('span', { class: 'more-indicator', 'aria-hidden': 'true', hidden: true }) : null
  if (indicator) indicator.innerHTML = icons.chevronDown
  const update = () => {
    const more = hidesContentBelow(scroller)
    scroller.classList.toggle('has-more', more)
    if (indicator) showRing(scroller, indicator, more)
  }
  const sizes = new ResizeObserver(update)
  sizes.observe(scroller)
  for (const child of scroller.children) sizes.observe(child)
  new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.removedNodes) if (node instanceof Element) sizes.unobserve(node)
      for (const node of record.addedNodes) if (node instanceof Element) sizes.observe(node)
    }
    update()
  }).observe(scroller, { childList: true })
  scroller.addEventListener('scroll', update, { passive: true })
}

function showRing(scroller: HTMLElement, indicator: HTMLElement, more: boolean): void {
  indicator.hidden = !more
  if (!more) return
  if (indicator.previousElementSibling !== scroller) scroller.after(indicator)
  const inset = parseFloat(getComputedStyle(indicator).getPropertyValue('--more-inset'))
  indicator.style.left = `${scroller.offsetLeft + (scroller.offsetWidth - indicator.offsetWidth) / 2}px`
  indicator.style.top = `${scroller.offsetTop + scroller.offsetHeight - indicator.offsetHeight - inset}px`
}

/**
 * Measured on the children, not on scrollHeight: overflow made only of the scroller's own bottom padding (kept for
 * focus rings) hides nothing, and the fade would dim a row that is fully in view.
 */
function hidesContentBelow(scroller: HTMLElement): boolean {
  if (scroller.scrollHeight <= scroller.clientHeight + 1) return false
  const visibleBottom = scroller.getBoundingClientRect().top + scroller.clientTop + scroller.clientHeight
  const contentBottom = Math.max(...[...scroller.children].map((child) => child.getBoundingClientRect().bottom))
  return contentBottom - visibleBottom > 1
}
