// The iPhone may clear a web view's own storage when space is low, so the app saves in the phone's settings store instead.
// That store answers later; the game wants an answer at once. So it is read once at the start, and written behind the game's back.
import { Preferences, type PreferencesPlugin } from '@capacitor/preferences'
import { KEY, type Box } from './store.ts'

export async function phoneStorage(phone: Pick<PreferencesPlugin, 'get' | 'set' | 'remove'> = Preferences): Promise<() => Box> {
  const held = new Map<string, string>()
  try {
    const { value } = await phone.get({ key: KEY })
    if (value !== null) held.set(KEY, value)
  } catch (error) {
    // Do not go on with an empty store: the first save would then replace progress that is still there.
    console.warn('The saved progress could not be read', error)
    return () => { throw error }
  }
  let last: Promise<unknown> = Promise.resolve()
  const write = (job: () => Promise<void>): void => { last = last.then(job).catch((error: unknown) => console.warn('Progress was not saved', error)) } // one after the other
  return () => ({
    getItem: (key) => held.get(key) ?? null,
    setItem: (key, value) => { held.set(key, value); write(() => phone.set({ key, value })) },
    removeItem: (key) => { held.delete(key); write(() => phone.remove({ key })) },
  })
}
