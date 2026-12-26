// The iPhone app follows the text size set in the iPhone's settings, which a web page does not do by itself.
// The page is scaled as a whole, so it also gets narrower and the layouts for large text take over, as with a browser's zoom.
import { setTextZoom } from './platform.ts'

const USUAL = 17       // the iPhone's body text at its standard size
const NARROWEST = 180  // the narrowest page the layouts are made for
const LARGEST = 2

/** Never below 1: the smallest words are already as small as they should be. */
export const scaleFor = (body: number, shortSide: number): number =>
  Math.round(100 * Math.max(1, Math.min(body / USUAL, LARGEST, shortSide / NARROWEST))) / 100

export function followTextSize(page: Document = document): void {
  const viewport = page.querySelector<HTMLMetaElement>('meta[name="viewport"]')!
  const probe = page.createElement('div')
  probe.className = 'text-size'          // main.css gives it the phone's own body text
  probe.setAttribute('aria-hidden', 'true')
  probe.textContent = 'A'
  page.body.append(probe)
  const follow = (): void => {
    const scale = scaleFor(parseFloat(getComputedStyle(probe).fontSize), Math.min(screen.width, screen.height))
    // Without a width the page is as wide as the screen divided by the scale, upright and sideways.
    const content = `initial-scale=${scale}, minimum-scale=${scale}, maximum-scale=${scale}, viewport-fit=cover`
    if (viewport.content !== content) viewport.content = content
    setTextZoom(scale)
    page.documentElement.style.setProperty('--text-zoom', String(scale)) // for what must not grow with the text: the thumb stick
  }
  new ResizeObserver(follow).observe(probe)   // the setting changed while the app is open
  addEventListener('resize', follow)
  page.addEventListener('visibilitychange', follow)
  follow()
}
