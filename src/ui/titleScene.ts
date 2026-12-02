import { t } from '../i18n/index.ts'
import { element } from './element.ts'

/**
 * Four daytime illustrations of the game, byte-for-byte copies of their scenes in public/title/: a sunny harbour first,
 * then a tower by the sea, a river bridge and an arena. None is named. Only the harbour is part of the title's start
 * payload (brief §14); each later one is fetched while the one before it holds.
 */
const shots = ['CPH06', 'LIS08', 'LON10', 'ROM01'] as const

const shotSource = (stopId: string) => `${import.meta.env.BASE_URL}title/${stopId}.webp`

/** A duration token from tokens.css, in ms; the build may write it in seconds. */
function durationToken(name: string): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return parseFloat(value) * (value.endsWith('ms') ? 1 : 1000)
}

/**
 * The illustrations across the whole title under a slow camera, cross-fading in a loop; one still picture when `still`.
 * The loop moves on to an illustration only once it has loaded and decoded; until then the one on screen stays.
 */
export function titleScene({ still }: { still: boolean }): HTMLElement {
  const first = element('img', { class: 'title-shot is-shown is-filmed', src: shotSource(shots[0]), alt: '', decoding: 'async' })
  const figure = element('figure', { class: 'title-scene', role: 'img', 'aria-label': t(still ? 'title.sceneStill' : 'title.scene') }, first)
  if (still) return figure

  const loaded: HTMLImageElement[] = [first]
  let shown = 0
  let loading = false
  let failed = false
  const hold = durationToken('--duration-title-shot')

  /** Starts fetching the next illustration in the loop that has not been loaded yet. */
  function preloadNext(): void {
    if (loaded.length === shots.length || loading) return
    loading = true
    const image = element('img', { class: 'title-shot', src: shotSource(shots[loaded.length]), alt: '', decoding: 'async' })
    // An illustration that cannot load stops the fetching; the loop goes on with the ones it has.
    image.decode().then(
      () => {
        figure.append(image)
        loaded.push(image)
        loading = false
      },
      () => {
        failed = true
      },
    )
  }

  function film(image: HTMLImageElement): void {
    // Set anew, so the camera starts its move again when a shot comes back round the loop.
    image.classList.remove('is-filmed')
    void image.offsetWidth
    image.classList.add('is-filmed', 'is-shown')
  }

  // The system may ask for less motion while the title is open; from then on the picture on screen stays.
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)')

  function next(): void {
    if (!figure.isConnected || lessMotion.matches) return
    const following = (shown + 1) % shots.length
    // The next one once it is ready; back to the first when the rest could not load; else the shot on screen stays.
    const target = following < loaded.length ? following : failed ? 0 : shown
    if (target !== shown) {
      loaded[shown].classList.remove('is-shown')
      shown = target
      film(loaded[shown])
    }
    schedule()
  }

  function schedule(): void {
    window.setTimeout(() => {
      if (figure.isConnected && !lessMotion.matches) preloadNext()
    }, hold / 2)
    window.setTimeout(next, hold)
  }

  schedule()
  return figure
}
