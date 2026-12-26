import type { SaveStore, SaveV1 } from '../types.ts'
import { emptySave, parseSave, type ParseResult } from './save.ts'

export const KEY = 'learn-umrah-hajj'
export type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Falls back to memory when the browser blocks storage. `notice` says what to tell the player, if anything. */
export function createStore(storage: () => Box = () => localStorage): SaveStore & { readonly notice: 'blocked' | 'unreadable' | 'newer' | null } {
  let memory: SaveV1 | null = null
  let writable = true
  let result: ParseResult = { status: 'ok', save: emptySave() }
  try {
    const text = storage().getItem(KEY)
    result = parseSave(text)
    if (result.status === 'unreadable') storage().setItem(`${KEY}-backup`, text ?? '')
    if (result.status === 'newer') writable = false
    else storage().setItem(KEY, JSON.stringify(result.save))
  } catch { writable = false }

  let failed = !writable && result.status !== 'newer'

  return {
    get notice() { return failed ? 'blocked' : result.status === 'ok' ? null : result.status },
    load: () => memory ?? result.save,
    save(data) {
      memory = data
      if (!writable) return false
      try { storage().setItem(KEY, JSON.stringify(data)); failed = false; return true } catch { failed = true; return false }
    },
    reset() {
      memory = emptySave()
      result = { status: 'ok', save: memory }
      try { storage().removeItem(KEY); storage().removeItem(`${KEY}-backup`); writable = true } catch { failed = true }
    },
  }
}
