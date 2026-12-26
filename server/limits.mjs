// Limits for the whole server, not for each person: nobody's address is looked at.

/** Allows `burst` at once, then `perSecond`. */
export function createBucket({ burst, perSecond, now }) {
  let left = burst, at = now()
  return {
    take() {
      const time = now()
      left = Math.min(burst, left + ((time - at) / 1000) * perSecond)
      at = time
      if (left < 1) return false
      left--
      return true
    },
  }
}

/** A budget that starts again every hour. It keeps a flood from running up the bill. */
export function createBudget({ perHour, now }) {
  let used = 0, until = now() + 3600_000
  const fresh = () => { if (now() >= until) { used = 0; until = now() + 3600_000 } }
  return {
    spend(amount) { fresh(); used += amount },
    get spent() { fresh(); return used >= perHour },
  }
}
