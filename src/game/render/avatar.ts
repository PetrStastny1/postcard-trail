import { element } from '../../ui/element.ts'

/**
 * The player's traveller in the round gold medal of the bar: a cut-out rig (torso, head with six faces, two arms) that
 * the designer drew from the approved set (docs/design/assets/ASSETS.md § Avatar) and animates by transforms. Each
 * reaction is a function of the time since it started; the head and arm swaps hide in the fastest motion.
 */
export type AvatarReaction = 'idle' | 'correct' | 'wrong' | 'lastSeconds' | 'reward' | 'gameEnd'

export interface AvatarOptions {
  /** The impact of the facepalm, through the game's sound, so the settings and the portal mute it. */
  playSlap(): void
  /** Less motion: a reaction only changes the face. */
  reducedMotion(): boolean
}

export interface Avatar {
  element: HTMLElement
  react(reaction: AvatarReaction): void
}

/** The characters that have a finished rig; the choice of avatar lists these. */
export const avatarCharacters = ['fotografka'] as const
export type AvatarCharacter = (typeof avatarCharacters)[number]

type Face = 'neutral' | 'blink' | 'wink' | 'shock' | 'grimace' | 'wow'
type Arm = 'straight' | 'bent'
type Easing = 'lin' | 'in2' | 'in3' | 'out3' | 'io3' | 'outBack'
/** Keys of a track: time in ms, value, and the easing of the stretch that ends at this key. */
type Track = [number, number, Easing?][]

const faces: readonly Face[] = ['neutral', 'blink', 'wink', 'shock', 'grimace', 'wow']

/** The rig in pixels of the source parts; the stage is 480 × 480 and the CSS scales it to the medal. */
const rig = {
  scale: 0.74,
  originX: 216 - 205 * 0.74,
  originY: 222,
  torso: { width: 392, height: 300, pivot: [200, 300] },
  head: { width: 389, height: 358, x: -1, y: -254, pivot: [213, 326] },
  shoulder: [96, 92],
  straight: { width: 395, height: 120, pivot: [34, 56] },
  bent: { width: 280, height: 321, pivot: [38, 216] },
} as const

const easings: Record<Easing, (t: number) => number> = {
  lin: (t) => t,
  in2: (t) => t * t,
  in3: (t) => t * t * t,
  out3: (t) => 1 - (1 - t) ** 3,
  io3: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: (t) => 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2,
}

function track(keys: Track, t: number): number {
  if (t <= keys[0][0]) return keys[0][1]
  for (let index = 1; index < keys.length; index++) {
    const [fromTime, fromValue] = keys[index - 1]
    const [toTime, toValue, easing = 'io3'] = keys[index]
    if (t <= toTime) return fromValue + (toValue - fromValue) * easings[easing]((t - fromTime) / (toTime - fromTime))
  }
  return keys[keys.length - 1][1]
}

function stepped<T>(keys: [number, T][], t: number): T {
  let value = keys[0][1]
  for (const [time, next] of keys) if (t >= time) value = next
  return value
}

/** A damped wobble after an impact at `start`. */
function ring(t: number, start: number, amplitude: number, decay: number, period: number): number {
  return t < start ? 0 : amplitude * Math.exp(-(t - start) / decay) * Math.cos((2 * Math.PI * (t - start)) / period)
}

interface Pose {
  bodyX: number
  bodyY: number
  bodyScaleX: number
  bodyScaleY: number
  headX: number
  headY: number
  headTurn: number
  headScaleX: number
  headScaleY: number
  face: Face
  arm: Arm
  armTurn: number
  armFlip: number
  armY: number
  armBlur: number
  medalX: number
  medalY: number
  medalTurn: number
  medalScale: number
  glow: number
  /** 0–1 through the burst of sparks, −1 without one. */
  sparks: number
  /** Gold sparks round the medal instead of white ones over the forehead. */
  gold: boolean
}

function restingPose(): Pose {
  return {
    bodyX: 0,
    bodyY: 0,
    bodyScaleX: 1,
    bodyScaleY: 1,
    headX: 0,
    headY: 0,
    headTurn: 0,
    headScaleX: 1,
    headScaleY: 1,
    face: 'neutral',
    arm: 'straight',
    armTurn: 80,
    armFlip: 1,
    armY: 0,
    armBlur: 0,
    medalX: 0,
    medalY: 0,
    medalTurn: 0,
    medalScale: 1,
    glow: 0,
    sparks: -1,
    gold: false,
  }
}

interface Motion {
  durationMs: number
  /** The facepalm lands at this time. */
  slapAtMs?: number
  /** The face that stands for the whole reaction when less motion is asked for. */
  stillFace: Face
  pose(t: number, pose: Pose): void
}

const motions: Record<Exclude<AvatarReaction, 'idle'>, Motion> = {
  // 0–150 fright and swing back, 150–300 the swing, 300 the slap, 300–720 hold, 720–1150 back
  wrong: {
    durationMs: 1150,
    slapAtMs: 300,
    stillFace: 'grimace',
    pose(t, p) {
      p.face = stepped<Face>([[0, 'neutral'], [45, 'shock'], [285, 'grimace'], [800, 'blink'], [880, 'neutral']], t)
      p.headY = track([[0, 0], [110, -15, 'out3'], [240, -10], [300, 2, 'in3'], [325, 15, 'out3'], [460, 7, 'out3'], [720, 7, 'lin'], [960, 0, 'io3']], t)
      p.headTurn =
        track([[0, 0], [110, -6, 'out3'], [290, -3], [325, 7, 'out3'], [326, 0, 'lin']], t) +
        ring(t, 325, 7, 150, 250) +
        (t > 720 ? track([[720, 0], [860, -3, 'io3'], [1100, 0, 'io3']], t) : 0)
      p.headScaleY = track([[0, 1], [70, 1.07, 'out3'], [200, 1, 'io3'], [300, 1], [325, 0.88, 'out3'], [470, 1.02, 'outBack'], [600, 1]], t)
      p.headScaleX = 1 / Math.sqrt(p.headScaleY)
      p.bodyScaleY = track([[0, 1], [110, 1.035, 'out3'], [300, 1.01], [335, 0.955, 'out3'], [520, 1, 'outBack']], t)
      p.bodyY = track([[0, 0], [300, 0], [335, 5, 'out3'], [520, 0, 'outBack']], t)
      const bent = t >= 236 && t < 815
      p.arm = bent ? 'bent' : 'straight'
      p.armTurn = bent
        ? track([[236, 52], [300, -30, 'in2'], [345, -22, 'out3'], [450, -25, 'io3'], [720, -24, 'lin'], [815, 48, 'in3']], t)
        : track([[0, 80], [150, 99, 'io3'], [236, 36, 'in3'], [815, 36], [816, 44], [960, 86, 'out3'], [1150, 80, 'io3']], t)
      p.armY = track([[0, 0], [236, -6], [300, -34, 'out3'], [720, -30, 'lin'], [830, 0, 'io3']], t)
      p.armBlur = track([[150, 0], [215, 5, 'lin'], [292, 5], [320, 0, 'lin'], [730, 0], [790, 4, 'lin'], [850, 4], [900, 0, 'lin']], t)
      p.medalX = t >= 300 ? ring(t, 300, 9, 85, 78) : 0
      p.medalY = ring(t, 300, 5, 85, 61)
      p.medalTurn = ring(t, 300, 2.2, 90, 78)
      p.sparks = t >= 296 && t < 760 ? (t - 296) / 464 : -1
    },
  },
  // a crouch, a hop with a thumb up and a wink
  correct: {
    durationMs: 1000,
    stillFace: 'wink',
    pose(t, p) {
      p.face = stepped<Face>([[0, 'neutral'], [95, 'wink'], [860, 'blink'], [930, 'neutral']], t)
      p.bodyY = track([[0, 0], [110, 9, 'out3'], [300, -30, 'out3'], [470, 0, 'in2'], [520, 7, 'out3'], [700, 0, 'outBack']], t)
      p.bodyScaleY = track([[0, 1], [110, 0.94, 'out3'], [230, 1.06, 'out3'], [440, 1.02], [520, 0.94, 'out3'], [700, 1, 'outBack']], t)
      p.bodyScaleX = 1 / Math.sqrt(p.bodyScaleY)
      p.headY = track([[0, 0], [130, 8, 'out3'], [340, -12, 'out3'], [500, 0, 'in2'], [560, 9, 'out3'], [760, 0, 'outBack']], t)
      p.headTurn = track([[0, 0], [110, 3], [320, -7, 'out3'], [520, 5, 'io3'], [700, -2, 'io3'], [900, 0, 'io3']], t)
      p.headScaleY = track([[0, 1], [130, 0.95, 'out3'], [280, 1.05, 'out3'], [540, 0.95, 'io3'], [720, 1, 'outBack']], t)
      p.headScaleX = 1 / Math.sqrt(p.headScaleY)
      const bent = t >= 170 && t < 850
      p.arm = bent ? 'bent' : 'straight'
      p.armFlip = bent ? -1 : 1
      p.armTurn = bent
        ? track([[170, -48], [330, 30, 'outBack'], [440, 8, 'io3'], [550, 32, 'io3'], [660, 10, 'io3'], [760, 26, 'io3'], [850, -44, 'in3']], t)
        : track([[0, 80], [90, 70, 'io3'], [170, 140, 'in3'], [850, 140], [851, 132], [1000, 80, 'outBack']], t)
      p.armBlur = track([[100, 0], [150, 4, 'lin'], [215, 4], [260, 0, 'lin'], [800, 0], [835, 4, 'lin'], [880, 4], [930, 0, 'lin']], t)
      p.gold = true
      p.sparks = t >= 250 && t < 800 ? (t - 250) / 550 : -1
    },
  },
  // wonder at a new postcard or stamp: the medal glows
  reward: {
    durationMs: 1400,
    stillFace: 'wow',
    pose(t, p) {
      p.face = stepped<Face>([[0, 'neutral'], [70, 'wow'], [1230, 'blink'], [1310, 'neutral']], t)
      p.bodyY = track([[0, 0], [90, 7, 'out3'], [260, -16, 'out3'], [520, -8, 'io3'], [1100, -8], [1300, 0, 'io3']], t)
      p.bodyScaleY = track([[0, 1], [90, 0.95, 'out3'], [240, 1.07, 'out3'], [480, 1.03, 'io3'], [1100, 1.03], [1300, 1, 'io3']], t)
      p.bodyScaleX = 1 / Math.sqrt(p.bodyScaleY)
      p.headY = track([[0, 0], [110, 6, 'out3'], [300, -17, 'out3'], [560, -9, 'io3'], [1100, -9], [1320, 0, 'io3']], t)
      p.headTurn = track([[0, 0], [300, -8, 'out3'], [301, 0, 'lin']], t) + (t >= 300 ? ring(t, 300, -8, 260, 420) : 0)
      p.headScaleY = track([[0, 1], [110, 0.95], [270, 1.07, 'out3'], [520, 1, 'io3']], t)
      p.headScaleX = 1 / Math.sqrt(p.headScaleY)
      const bent = t >= 150 && t < 1180
      p.arm = bent ? 'bent' : 'straight'
      p.armFlip = bent ? -1 : 1
      p.armTurn = bent
        ? track([[150, -46], [330, 44, 'outBack'], [1100, 40, 'lin'], [1180, -44, 'in3']], t) +
          (t > 330 && t < 1100 ? 5 * Math.sin((t - 330) / 70) * Math.exp(-(t - 330) / 380) : 0)
        : track([[0, 80], [80, 72, 'io3'], [150, 140, 'in3'], [1180, 140], [1181, 132], [1340, 80, 'outBack']], t)
      p.armY = track([[150, 0], [330, -22, 'out3'], [1100, -18], [1250, 0, 'io3']], t)
      p.armBlur = track([[90, 0], [140, 4, 'lin'], [200, 4], [250, 0, 'lin'], [1130, 0], [1165, 4, 'lin'], [1210, 4], [1260, 0, 'lin']], t)
      p.glow = track([[0, 0], [100, 0], [280, 1, 'out3'], [520, 0.55, 'io3'], [760, 0.9, 'io3'], [1000, 0.5, 'io3'], [1300, 0, 'io3']], t)
      p.medalScale = track([[0, 1], [100, 1], [270, 1.05, 'out3'], [520, 1, 'outBack']], t)
      p.gold = true
      p.sparks = t >= 240 && t < 1100 ? (t - 240) / 860 : -1
    },
  },
  // the last five seconds: a fright and a nervous shake
  lastSeconds: {
    durationMs: 1000,
    stillFace: 'shock',
    pose(t, p) {
      const envelope = track([[0, 0], [120, 1, 'out3'], [860, 1], [1000, 0, 'io3']], t)
      const shake = (shift: number) => Math.sin((2 * Math.PI * t) / 58 + shift) * envelope
      p.face = stepped<Face>([[0, 'neutral'], [40, 'shock'], [930, 'neutral']], t)
      p.headY = track([[0, 0], [100, -11, 'outBack'], [860, -8], [1000, 0, 'io3']], t)
      p.headScaleY = track([[0, 1], [70, 1.06, 'out3'], [220, 1, 'io3']], t)
      p.headScaleX = 1 / Math.sqrt(p.headScaleY)
      p.headX = 2.6 * shake(0)
      p.headTurn = 1.3 * shake(1.1)
      p.bodyX = 1.5 * shake(-0.9)
      p.bodyScaleY = 1 + 0.025 * envelope
      p.armTurn = 80 + 2.4 * shake(-1.8) - 5 * envelope
    },
  },
  // the end of the game: the same happy hop as a right answer, until the rig has its own hat tip
  gameEnd: {
    durationMs: 1000,
    stillFace: 'wink',
    pose(t, p) {
      motions.correct.pose(t, p)
    },
  },
}

/** Breathing, a tilt of the head now and then and a blink; the head and the arm follow the torso a little later. */
function idlePose(t: number, p: Pose): void {
  const breath = (shift: number) => Math.sin((2 * Math.PI * t) / 3200 - shift)
  p.bodyScaleY = 1 + 0.014 * breath(0)
  p.headY = -2.4 * breath(0.7)
  p.headTurn = 1.7 * Math.sin((2 * Math.PI * t) / 5600) + 0.5 * breath(0.7)
  p.armTurn = 80 + 1.3 * breath(1.3)
  const blink = t % 3700
  if (blink > 2900 && blink < 3020) p.face = 'blink'
  const tilt = t % 9000
  if (tilt > 5200 && tilt < 7000) p.headTurn += 4.5 * Math.sin(Math.PI * easings.io3((tilt - 5200) / 1800))
}

const sparkCount = 12
const svgNamespace = 'http://www.w3.org/2000/svg'

/** The rig of `character` in its medal, with the pencil badge of the choice of avatar. */
export function createAvatar({ playSlap, reducedMotion }: AvatarOptions, character: AvatarCharacter = 'fotografka'): Avatar {
  const part = (name: string, width: number, height: number, attributes: Record<string, string> = {}) =>
    element('img', { src: `${import.meta.env.BASE_URL}avatars/${character}/${name}.webp`, alt: '', width: String(width), height: String(height), draggable: 'false', ...attributes })

  const headImages = new Map(faces.map((face) => [face, part(`head-${face}`, rig.head.width, rig.head.height, { 'data-face': face })]))
  const armImages = {
    straight: part('arm-straight', rig.straight.width, rig.straight.height),
    bent: part('arm-bent', rig.bent.width, rig.bent.height),
  }
  const head = element('div', { class: 'avatar-head' }, ...headImages.values())
  const body = element('div', { class: 'avatar-body' }, part('torso', rig.torso.width, rig.torso.height))
  const arm = element('div', { class: 'avatar-arm' }, armImages.straight, armImages.bent)
  const neck = element('i', { class: 'avatar-neck' })
  const figure = element('div', { class: 'avatar-rig' }, neck, head, body, arm)
  const glow = element('div', { class: 'avatar-glow' })
  const medal = element('div', { class: 'avatar-medal' }, glow, element('div', { class: 'avatar-clip' }, figure))
  const sparkLayer = document.createElementNS(svgNamespace, 'svg')
  sparkLayer.setAttribute('viewBox', '-60 -60 600 600')
  const sparks = Array.from({ length: sparkCount }, (_unused, index) => {
    const node = document.createElementNS(svgNamespace, 'path')
    const star = index % 2 === 0
    node.setAttribute('class', star ? 'avatar-spark is-star' : 'avatar-spark')
    node.setAttribute('d', star ? 'M0-22 5-5 22 0 5 5 0 22-5 5-22 0-5-5Z' : 'M-4-20h8v40h-8z')
    node.setAttribute('opacity', '0')
    sparkLayer.append(node)
    return { node, star, angle: -Math.PI * (0.08 + 0.84 * (index / (sparkCount - 1))) + (index % 2 ? 0.09 : -0.05), reach: 0.8 + ((index * 37) % 10) / 22 }
  })
  const stage = element('div', { class: 'avatar-stage' }, medal, element('div', { class: 'avatar-sparks' }, sparkLayer))
  const pencil = element('span', { class: 'avatar-pencil' })
  pencil.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></svg>'
  const holder = element('div', { class: 'avatar', 'aria-hidden': 'true', 'data-character': character }, stage, pencil)

  for (const image of headImages.values()) {
    image.style.left = `${rig.head.x}px`
    image.style.top = `${rig.head.y}px`
  }
  for (const kind of ['straight', 'bent'] as const) {
    const { pivot } = rig[kind]
    const image = armImages[kind]
    image.style.left = `${rig.shoulder[0] - pivot[0]}px`
    image.style.top = `${rig.shoulder[1] - pivot[1]}px`
    image.style.transformOrigin = `${pivot[0]}px ${pivot[1]}px`
  }
  figure.style.transform = `translate(${rig.originX}px, ${rig.originY}px) scale(${rig.scale})`
  body.style.transformOrigin = `${rig.torso.pivot[0]}px ${rig.torso.pivot[1]}px`
  head.style.transformOrigin = `${rig.head.x + rig.head.pivot[0]}px ${rig.head.y + rig.head.pivot[1]}px`

  let now = 0
  let current: { motion: Motion; startedAt: number; slapped: boolean } | null = null
  let idleFrom = 0
  let shownFace: Face | null = null
  let shownArm: Arm | null = null
  let frame = 0

  function draw(): void {
    const pose = restingPose()
    const still = reducedMotion()
    if (current) {
      const t = now - current.startedAt
      if (t >= current.motion.durationMs) {
        current = null
        idleFrom = now
      } else if (still) {
        pose.face = current.motion.stillFace
      } else {
        current.motion.pose(t, pose)
        if (current.motion.slapAtMs !== undefined && !current.slapped && t >= current.motion.slapAtMs) {
          current.slapped = true
          playSlap()
        }
      }
    }
    if (!current && !still) idlePose(now - idleFrom, pose)

    const lift = (pose.bodyScaleY - 1) * 200
    body.style.transform = `translate(${pose.bodyX}px, ${pose.bodyY}px) scale(${pose.bodyScaleX}, ${pose.bodyScaleY})`
    head.style.transform = `translate(${pose.bodyX + pose.headX}px, ${pose.bodyY + pose.headY - lift}px) rotate(${pose.headTurn}deg) scale(${pose.headScaleX}, ${pose.headScaleY})`
    neck.style.transform = `translate(${pose.bodyX}px, ${pose.bodyY - lift}px)`
    arm.style.transform = `translate(${pose.bodyX}px, ${pose.bodyY + pose.armY - (pose.bodyScaleY - 1) * 170}px)`
    const shownImage = armImages[pose.arm]
    shownImage.style.transform = `rotate(${pose.armTurn}deg) scaleX(${pose.armFlip})`
    shownImage.style.filter = pose.armBlur > 0.2 ? `blur(${pose.armBlur.toFixed(1)}px)` : ''
    if (pose.arm !== shownArm) {
      armImages.straight.style.opacity = pose.arm === 'straight' ? '1' : '0'
      armImages.bent.style.opacity = pose.arm === 'bent' ? '1' : '0'
      shownArm = pose.arm
    }
    if (pose.face !== shownFace) {
      for (const [face, image] of headImages) image.style.opacity = face === pose.face ? '1' : '0'
      shownFace = pose.face
    }
    medal.style.transform = `translate(${pose.medalX}px, ${pose.medalY}px) rotate(${pose.medalTurn}deg) scale(${pose.medalScale})`
    glow.style.opacity = String(pose.glow)
    drawSparks(pose)
  }

  function drawSparks(pose: Pose): void {
    for (const spark of sparks) {
      if (pose.sparks < 0) {
        spark.node.setAttribute('opacity', '0')
        continue
      }
      const u = Math.min(1, pose.sparks * spark.reach * 1.25)
      const reach = easings.out3(u)
      const [centerX, centerY, from, to] = pose.gold ? [240, 240, 215, 285] : [250, 150, 120, 235]
      const angle = pose.gold ? spark.angle * 2.35 + 0.6 : spark.angle
      const distance = from + (to - from) * reach
      const scale = (spark.star ? 1 : 0.8) * (1 - u ** 3) * (0.5 + 0.7 * Math.sin((Math.PI * Math.min(1, u * 2.2)) / 2))
      const turn = spark.star ? u * 90 : (angle * 180) / Math.PI + 90
      spark.node.classList.toggle('is-gold', pose.gold)
      spark.node.setAttribute(
        'transform',
        `translate(${(centerX + Math.cos(angle) * distance).toFixed(1)} ${(centerY + Math.sin(angle) * distance).toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${Math.max(0, scale).toFixed(3)})`,
      )
      spark.node.setAttribute('opacity', (1 - u ** 4).toFixed(2))
    }
  }

  /** Runs while the medal is on the page; a reaction on a detached medal starts it again. */
  function loop(time: number): void {
    now = time
    draw()
    frame = holder.isConnected ? requestAnimationFrame(loop) : 0
  }

  function start(): void {
    if (frame === 0) frame = requestAnimationFrame(loop)
  }

  draw()
  start()
  return {
    element: holder,
    react(reaction) {
      start()
      if (reaction === 'idle') {
        current = null
        idleFrom = now
        return
      }
      current = { motion: motions[reaction], startedAt: now, slapped: false }
    },
  }
}
