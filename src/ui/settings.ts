import type { SettingsChange } from '../app/settings.ts'
import type { Locale } from '../content/types.ts'
import { avatarCharacters } from '../game/render/avatar.ts'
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

/** The settings window content: the bar and the options. Every control applies its change at once. */
export function settingsWindow({ settings, onChange, onClose, onHome }: SettingsOptions): HTMLElement[] {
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

  // The travellers with a finished figure; the photographer is the only one so far, so she is always the chosen one.
  const travellers = element(
    'div',
    { class: 'setting-avatar', role: 'group', 'aria-labelledby': 'settings-avatar' },
    element('h3', { id: 'settings-avatar', class: 'section-heading' }, t('settings.avatar')),
    element(
      'div',
      { class: 'setting-choices' },
      ...avatarCharacters.map((character) =>
        element(
          'button',
          { class: 'setting-choice avatar-choice', type: 'button', 'aria-pressed': 'true', 'data-focus-id': `settings-avatar-${character}` },
          element('img', { class: 'avatar-choice-face', src: `${import.meta.env.BASE_URL}avatars/${character}/head-neutral.webp`, alt: '' }),
          t(`avatar.${character}`),
        ),
      ),
    ),
    element('p', { class: 'setting-note' }, t('settings.avatarNote')),
  )
  const body = element('div', { class: 'window-body' }, element('div', { class: 'settings' }, travellers, language, ...groups))
  markMoreContent(body)
  return [sheetHeader({ titleId: settingsTitleId, title: t('settings.title'), onClose, onHome }), body]
}
