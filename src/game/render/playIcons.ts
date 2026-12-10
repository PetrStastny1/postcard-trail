import { element } from '../../ui/element.ts'

const svg = (body: string, className = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"${className ? ` class="${className}"` : ''}>${body}</svg>`

/** Lucide (ISC) icons of the game screen and its windows, stroke 2; the coin is the game's own object (STYLE § Ikony). */
export const playIcons = {
  close: svg('<path d="M18 6 6 18" /><path d="m6 6 12 12" />'),
  pause: svg('<rect x="14" y="4" width="4" height="16" rx="1" /><rect x="6" y="4" width="4" height="16" rx="1" />'),
  enlarge: svg('<polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" /><line x1="21" x2="14" y1="3" y2="10" /><line x1="3" x2="10" y1="21" y2="14" />'),
  check: svg('<path d="M20 6 9 17l-5-5" />'),
  flame: svg('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />'),
  plane: svg('<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />'),
  train: svg('<path d="M8 3.1V7a4 4 0 0 0 8 0V3.1" /><path d="m9 15-1-1" /><path d="m15 15 1-1" /><path d="M9 19c-2.8 0-5-2.2-5-5v-4a8 8 0 0 1 16 0v4c0 2.8-2.2 5-5 5Z" /><path d="m8 19-2 3" /><path d="m16 19 2 3" />'),
  yacht: svg('<path d="M22 18H2a4 4 0 0 0 4 4h12a4 4 0 0 0 4-4Z" /><path d="M21 14 10 2 3 14h18Z" /><path d="M10 2v16" />'),
  cableCar: svg('<path d="M10 3h.01" /><path d="M14 2h.01" /><path d="m2 9 20-5" /><path d="M12 12V6.5" /><rect width="16" height="10" x="4" y="12" rx="3" /><path d="M9 12v5" /><path d="M15 12v5" /><path d="M4 17h16" />'),
  timer: svg('<line x1="10" x2="14" y1="2" y2="2" /><line x1="12" x2="15" y1="14" y2="11" /><circle cx="12" cy="14" r="8" />'),
  award: svg('<circle cx="12" cy="8" r="6" /><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />'),
  arrowRight: svg('<path d="M5 12h14" /><path d="m12 5 7 7-7 7" />'),
  chevronRight: svg('<path d="m9 18 6-6-6-6" />'),
  retry: svg('<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" />'),
  clapperboard: svg('<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z" /><path d="m6.2 5.3 3.1 3.9" /><path d="m12.4 3.4 3.1 4" /><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />'),
  coin: svg('<circle class="coin-face" cx="12" cy="12" r="10.25" /><circle class="coin-ring" cx="12" cy="12" r="6.5" /><path class="coin-bar" d="M12 8.75v6.5" />', 'coin'),
} as const

export type PlayIcon = keyof typeof playIcons

/** A decorative icon inside a labelled control or text. */
export function playIcon(name: PlayIcon, className?: string): HTMLSpanElement {
  const holder = element('span', { class: className ? `play-icon ${className}` : 'play-icon' })
  holder.innerHTML = playIcons[name]
  return holder
}

/** The icon button of the screen bar, glass in the style of the bar. */
export function playIconButton(name: PlayIcon, label: string, attributes: Record<string, string> = {}): HTMLButtonElement {
  const button = element('button', { class: 'play-icon-button', type: 'button', 'aria-label': label, ...attributes })
  button.innerHTML = playIcons[name]
  return button
}
