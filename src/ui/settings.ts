import type { SettingsChange } from '../app/settings.ts'
import type { Locale } from '../content/types.ts'
import type { TravellerId } from '../game/logic/travellers.ts'
import { avatarCharacters, createAvatar } from '../game/render/avatar.ts'
import type { Settings } from '../game/storage/playerSaveSchema.ts'
import { t, type MessageKey } from '../i18n/index.ts'
import { element, icon } from './element.ts'
import { markMoreContent } from './moreContent.ts'
import { sheetHeader } from './windowBar.ts'

export interface SettingsOptions {
  settings: Settings
  onChange(change: SettingsChange): void
  onClose(): void
  onHome(): void
  /** Less motion is asked for: a chosen traveller keeps the poster and plays no preview. */
  reducedMotion(): boolean
}

type SwitchSetting = 'soundEnabled' | 'musicEnabled' | 'vibrationEnabled' | 'reducedMotion' | 'untimed'

type SwitchRow = { setting: SwitchSetting; label: MessageKey; note?: MessageKey }

// Sound and music form the audio group, which a wide frame sets side by side; the other three form the second group.
const switchGroups: { name: string; rows: SwitchRow[] }[] = [
  {
    name: 'audio',
    rows: [
      { setting: 'soundEnabled', label: 'settings.sound' },
      { setting: 'musicEnabled', label: 'settings.music' },
    ],
  },
  {
    name: 'comfort',
    rows: [
      { setting: 'vibrationEnabled', label: 'settings.vibration' },
      { setting: 'reducedMotion', label: 'settings.reducedMotion' },
      { setting: 'untimed', label: 'settings.untimed', note: 'settings.untimedNote' },
    ],
  },
]

const languages: { locale: Locale; label: MessageKey }[] = [
  { locale: 'en', label: 'settings.english' },
  { locale: 'cs', label: 'settings.czech' },
]

export const settingsTitleId = 'settings-title'

/** A traveller just chosen: the window drawn again for the choice plays the hat of that one as its preview. */
let previewPending: TravellerId | null = null

/** The eight travellers as medals in a grid; the chosen one is pressed, and a tap on any plays its hat as a preview. */
function travellerChoice(chosen: TravellerId, onChange: (change: SettingsChange) => void, reducedMotion: () => boolean): HTMLElement {
  const preview = previewPending === chosen
  previewPending = null
  const medals = avatarCharacters.map((character) => {
    const avatar = createAvatar({ playSlap: () => undefined, reducedMotion }, character)
    const button = element(
      'button',
      {
        class: 'traveller-choice',
        type: 'button',
        'aria-pressed': String(character === chosen),
        'aria-label': t(`avatar.${character}`),
        'data-focus-id': `settings-avatar-${character}`,
        'data-traveller': character,
      },
      avatar.element,
    )
    button.addEventListener('click', () => {
      if (character === chosen) return avatar.react('gameEnd')
      previewPending = character
      onChange({ traveller: character })
    })
    if (preview && character === chosen) requestAnimationFrame(() => avatar.react('gameEnd'))
    return button
  })
  return element(
    'div',
    { class: 'setting-avatar', role: 'group', 'aria-labelledby': 'settings-avatar' },
    element(
      'div',
      { class: 'setting-avatar-head' },
      element('h3', { id: 'settings-avatar', class: 'section-heading' }, t('settings.avatar')),
      // The pressed medal already says who is chosen to a screen reader; the name is for the eye.
      element('span', { class: 'setting-avatar-name', 'aria-hidden': 'true' }, t(`avatar.${chosen}`)),
    ),
    element('div', { class: 'traveller-grid' }, ...medals),
  )
}

/** The settings window content: the bar and the options. Every control applies its change at once. */
export function settingsWindow({ settings, onChange, onClose, onHome, reducedMotion }: SettingsOptions): HTMLElement[] {
  const languageButtons = languages.map(({ locale, label }) => {
    const button = element(
      'button',
      { class: 'setting-choice', type: 'button', lang: locale, 'aria-pressed': String(settings.locale === locale), 'data-focus-id': `settings-language-${locale}` },
      ...(settings.locale === locale ? [icon('check', { class: 'setting-check' })] : []),
      t(label),
    )
    button.addEventListener('click', () => onChange({ locale }))
    return button
  })
  const language = element(
    'div',
    { class: 'setting-language', role: 'group', 'aria-labelledby': 'settings-language' },
    element('h3', { id: 'settings-language', class: 'section-heading' }, t('settings.language')),
    element('div', { class: 'setting-choices' }, ...languageButtons),
  )

  const groups = switchGroups.map(({ name, rows }) =>
    element(
      'ul',
      { class: `row-list screen-group setting-group is-${name}` },
      ...rows.map(({ setting, label, note }) => {
        const noteId = note && `settings-${setting}-note`
        const toggle = element(
          'button',
          { class: 'row setting-switch', type: 'button', role: 'switch', 'aria-checked': String(settings[setting]), 'aria-describedby': noteId, 'data-focus-id': `settings-${setting}` },
          element('span', { class: 'setting-label' }, t(label)),
          element('span', { class: 'switch-track', 'aria-hidden': 'true' }, element('span', { class: 'switch-thumb' })),
        )
        toggle.addEventListener('click', () => onChange({ [setting]: !settings[setting] }))
        return element('li', {}, toggle, ...(note && noteId ? [element('p', { id: noteId, class: 'setting-note' }, t(note))] : []))
      }),
    ),
  )

  const travellers = travellerChoice(settings.traveller, onChange, reducedMotion)
  // Two columns on a phone on its side, one column of all four parts otherwise; the order of reading is the same.
  const body = element(
    'div',
    { class: 'window-body' },
    element('div', { class: 'settings' }, element('div', { class: 'settings-column' }, travellers, language), element('div', { class: 'settings-column' }, ...groups)),
  )
  markMoreContent(body)
  return [sheetHeader({ titleId: settingsTitleId, title: t('settings.title'), onClose, onHome }), body]
}
