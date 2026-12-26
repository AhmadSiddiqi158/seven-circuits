// Counts this browser once. A random ID is sent on the first visit, and forgotten as soon as it has arrived.
const KEY = 'learn-umrah-hajj-visit'
const COUNTED = 'counted'

export type VisitBrowser = {
  storage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  signals: { doNotTrack?: string | null; globalPrivacyControl?: boolean }
  newId(): string
  send(body: string): Promise<{ ok: boolean }>
}

/** Never throws: the game must not notice whether this works. */
export async function countVisit({ storage, signals, newId, send }: VisitBrowser): Promise<void> {
  try {
    const box = storage()
    const known = box.getItem(KEY)
    if (known === COUNTED) return
    if (signals.doNotTrack === '1' || signals.globalPrivacyControl === true) return void (known === null || box.removeItem(KEY))
    const id = known ?? newId()
    box.setItem(KEY, id)                                              // first, so that a second try sends the same ID
    if (box.getItem(KEY) !== id) return
    if ((await send(JSON.stringify({ id }))).ok) box.setItem(KEY, COUNTED)
  } catch { /* storage is blocked, or there is no connection: not counted, or tried again next time */ }
}

export const thisBrowser = (): VisitBrowser => ({
  storage: () => localStorage,
  signals: navigator as VisitBrowser['signals'],
  newId: () => crypto.randomUUID(),
  send: (body) => fetch('visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, credentials: 'omit', keepalive: true, redirect: 'error' }),
})
