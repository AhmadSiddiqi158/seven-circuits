import { dua } from '../content/index.ts'
import type { SaveV1 } from '../types.ts'
import type { Screen, SettingsProps } from './contract.ts'
import { ask } from './ask.ts'
import { button, h, uid } from './dom.ts'
import { dialogTitle, openModal } from './dialog.ts'
import { arabicBlock } from './dua.ts'
import { JOURNEY_NAME, PILGRIMS } from './text.ts'
import { KEPT } from '../platform.ts'

type Option<T extends string> = [value: T, label: string, picture?: Node]

export function choice<T extends string>(legend: string, options: Option<T>[], current: T | null, change: (value: T) => void, note?: string): HTMLElement {
  const name = uid('setting')
  return h('fieldset', { class: 'setting' }, h('legend', {}, legend),
    h('div', { class: 'options' }, ...options.map(([value, label, picture]) =>
      h('label', {}, h('input', { type: 'radio', name, value, checked: value === current, change: () => change(value) }), h('span', {}, picture, label)))),
    note ? h('p', { class: 'small soft' }, note) : null)
}

export function showSettings(host: HTMLElement, props: SettingsProps): Screen {
  const { settings, pilgrim } = props.save
  const heading = dialogTitle('Settings')
  const cleared = h('p', { class: 'small', role: 'status' })
  const example = dua('D07')

  const reset = async (journey: 'umrah' | 'hajj' | 'all'): Promise<void> => {
    const what = journey === 'all' ? 'all your progress and your travel book' : `your ${JOURNEY_NAME[journey]} progress`
    const label = journey === 'all' ? 'Clear all progress' : `Clear ${JOURNEY_NAME[journey]} progress`
    const answer = await ask(host, {
      title: `Clear ${what}?`, text: 'This cannot be undone.', choices: [{ id: 'keep', label: 'Keep my progress' }, { id: 'clear', label }],
    })
    if (answer !== 'clear') return
    props.onReset(journey)
    cleared.textContent = journey === 'all' ? 'All progress and your travel book cleared.' : `${JOURNEY_NAME[journey]} progress cleared.`
  }

  const modal = openModal(host, { className: 'sheet', title: heading, onEscape: props.onClose },
    h('div', { class: 'modal-scroll' }, heading,
      choice('Pilgrim', PILGRIMS.map((p): Option<typeof p.id> => [p.id, `${p.name}, ${p.who}`]), pilgrim, (value) => props.onChange({ pilgrim: value })),
      matchMedia('(any-pointer: coarse)').matches && choice<SaveV1['settings']['stick']>('Thumb stick', [['right', 'Right'], ['left', 'Left']], settings.stick, (stick) => props.onChange({ stick }),
        'The buttons go to the other side.'),
      choice<SaveV1['settings']['arabicSize']>('Arabic size', [['standard', 'Standard'], ['large', 'Large']], settings.arabicSize, (arabicSize) => props.onChange({ arabicSize })),
      example.status !== 'checking' && arabicBlock(example.arabic, false),
      choice<SaveV1['settings']['motion']>('View', [['system', 'As my device is set'], ['full', 'Follow the pilgrim'], ['reduced', 'Still']], settings.motion, (motion) => props.onChange({ motion }),
        'Still keeps the camera in one place and stops decorative movement.'),
      choice<SaveV1['settings']['quality']>('Graphics', [['auto', 'Automatic'], ['low', 'Lighter'], ['high', 'Fuller']], settings.quality, (quality) => props.onChange({ quality })),
      h('fieldset', { class: 'setting' }, h('legend', {}, 'Saved progress'),
        h('p', { class: 'small soft' }, `Kept ${KEPT}.`),
        h('div', { class: 'stack' }, button('Clear Umrah progress', () => void reset('umrah')), button('Clear Hajj progress', () => void reset('hajj')), button('Clear all progress', () => void reset('all'))),
        cleared)),
    h('div', { class: 'modal-foot' }, button('Done', props.onClose, 'btn-main')))
  return modal
}
