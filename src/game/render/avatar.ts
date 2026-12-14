import { element } from '../../ui/element.ts'

/**
 * The player's traveller in the round gold medal of the bar, built from the designer's parts (torso, head with six
 * faces, arm). It does not move: a reaction swaps the face for a while (Petr, 14. 12. 2026: no rig animation).
 */
export type AvatarReaction = 'idle' | 'correct' | 'wrong' | 'lastSeconds' | 'reward' | 'gameEnd'

export interface AvatarOptions {
  /** The impact of the facepalm, through the game's sound, so the settings and the portal mute it. */
  playSlap(): void
}

export interface Avatar {
  element: HTMLElement
  /** Shows the face of the reaction; the facepalm also sounds its slap. */
  react(reaction: AvatarReaction): void
}

/** The characters that have a finished rig; the choice of avatar lists these. */
export const avatarCharacters = ['fotografka'] as const
export type AvatarCharacter = (typeof avatarCharacters)[number]

type Face = 'neutral' | 'blink' | 'wink' | 'shock' | 'grimace' | 'wow'

const faces: readonly Face[] = ['neutral', 'blink', 'wink', 'shock', 'grimace', 'wow']

/** The rig in pixels of the source parts; the stage is 480 × 480 and the CSS scales it to the medal. */
const rig = {
  scale: 0.74,
  originX: 216 - 205 * 0.74,
  originY: 222,
  torso: { width: 392, height: 300 },
  head: { width: 389, height: 358, x: -1, y: -254 },
  shoulder: [96, 92],
  arm: { width: 395, height: 120, pivot: [34, 56], turn: 80 },
} as const

/**
 * Each reaction shows one still face for a while; the slap of the facepalm still sounds. The moving figure will come
 * from video animations, which `react` is the place to start.
 */
const reactions: Record<Exclude<AvatarReaction, 'idle'>, { face: Face; durationMs: number; slapAtMs?: number }> = {
  wrong: { face: 'grimace', durationMs: 1150, slapAtMs: 300 },
  correct: { face: 'wink', durationMs: 1000 },
  reward: { face: 'wow', durationMs: 1400 },
  lastSeconds: { face: 'shock', durationMs: 1000 },
  gameEnd: { face: 'wink', durationMs: 1000 },
}

/** The rig of `character` in its medal, with the pencil badge of the choice of avatar. */
export function createAvatar({ playSlap }: AvatarOptions, character: AvatarCharacter = 'fotografka'): Avatar {
  const part = (name: string, width: number, height: number) =>
    element('img', { src: `${import.meta.env.BASE_URL}avatars/${character}/${name}.webp`, alt: '', width: String(width), height: String(height), draggable: 'false' })

  const headImages = new Map(faces.map((face) => [face, part(`head-${face}`, rig.head.width, rig.head.height)]))
  const arm = part('arm-straight', rig.arm.width, rig.arm.height)
  const head = element('div', { class: 'avatar-head' }, ...headImages.values())
  const body = element('div', { class: 'avatar-body' }, part('torso', rig.torso.width, rig.torso.height))
  const figure = element('div', { class: 'avatar-rig' }, element('i', { class: 'avatar-neck' }), head, body, element('div', { class: 'avatar-arm' }, arm))
  const medal = element('div', { class: 'avatar-medal' }, element('div', { class: 'avatar-clip' }, figure))
  const stage = element('div', { class: 'avatar-stage' }, medal)
  const pencil = element('span', { class: 'avatar-pencil' })
  pencil.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></svg>'
  const holder = element('div', { class: 'avatar', 'aria-hidden': 'true', 'data-character': character }, stage, pencil)

  for (const image of headImages.values()) {
    image.style.left = `${rig.head.x}px`
    image.style.top = `${rig.head.y}px`
  }
  arm.style.left = `${rig.shoulder[0] - rig.arm.pivot[0]}px`
  arm.style.top = `${rig.shoulder[1] - rig.arm.pivot[1]}px`
  arm.style.transformOrigin = `${rig.arm.pivot[0]}px ${rig.arm.pivot[1]}px`
  arm.style.transform = `rotate(${rig.arm.turn}deg)`
  figure.style.transform = `translate(${rig.originX}px, ${rig.originY}px) scale(${rig.scale})`

  const showFace = (shown: Face) => {
    holder.dataset.face = shown
    for (const [face, image] of headImages) image.style.opacity = face === shown ? '1' : '0'
  }
  showFace('neutral')

  let back: ReturnType<typeof setTimeout> | undefined
  let slap: ReturnType<typeof setTimeout> | undefined
  return {
    element: holder,
    react(reaction) {
      clearTimeout(back)
      clearTimeout(slap)
      if (reaction === 'idle') return showFace('neutral')
      const { face, durationMs, slapAtMs } = reactions[reaction]
      showFace(face)
      if (slapAtMs !== undefined) slap = setTimeout(playSlap, slapAtMs)
      back = setTimeout(() => showFace('neutral'), durationMs)
    },
  }
}
