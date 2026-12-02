import { t } from '../i18n/index.ts'
import { element } from './element.ts'

/**
 * Four daytime illustrations of the game, as smaller copies in public/title/ so the title stays within its start
 * payload (brief §14): a sunny harbour first, then a tower by the sea, a river bridge and an arena. None is named.
 */
const shots = ['CPH06', 'LIS08', 'LON10', 'ROM01'] as const

/** The illustrations across the whole title under a slow camera, cross-fading in a loop; one still picture when `still`. */
export function titleScene({ still }: { still: boolean }): HTMLElement {
  return element(
    'figure',
    { class: 'title-scene', role: 'img', 'aria-label': t('title.scene') },
    ...(still ? shots.slice(0, 1) : shots).map((stopId, index) =>
      element('img', { class: 'title-shot', src: `${import.meta.env.BASE_URL}title/${stopId}.webp`, alt: '', style: `--shot: ${index}`, decoding: 'async' }),
    ),
  )
}
