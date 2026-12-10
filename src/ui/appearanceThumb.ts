import { appearanceItem } from '../game/logic/appearances.ts'
import { playIcon, type PlayIcon } from '../game/render/playIcons.ts'
import { element } from './element.ts'

/** The route marker of each appearance of the marker slot, as the game screen draws it. */
export const markerIcons: Record<string, PlayIcon> = { plane: 'plane', train: 'train', yacht: 'yacht', 'cable-car': 'cableCar' }

/** The thumbnail of an appearance: the frame around a scene, the marker of the route or the motif of the card. */
export function appearanceThumb(itemId: string, sceneSrc: string): HTMLElement {
  const { slot } = appearanceItem(itemId)
  const thumb = element('span', { class: 'reward-thumb', 'data-slot': slot, 'data-item': itemId, 'aria-hidden': 'true' })
  if (slot === 'frame') thumb.append(element('img', { src: sceneSrc, alt: '' }))
  else if (slot === 'marker') thumb.append(playIcon(markerIcons[itemId] ?? 'plane'))
  return thumb
}
