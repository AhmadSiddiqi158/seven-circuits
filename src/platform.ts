// The same code makes the website and the iPhone app. `npm run app` builds with the mode "app".
export const IN_APP = import.meta.env?.MODE === 'app'
/** What the game runs on, for the player: "This browser cannot…", "Kept on this device": a phone's own backup may hold a copy too. */
export const HERE = IN_APP ? 'device' : 'browser'
export const KEPT = IN_APP ? 'on this device' : 'only in this browser'

let zoom = 1
/** How much larger the page is drawn than usual. The iPhone app follows the phone's text size (text-size.ts); a browser does its own zooming, and tells us nothing. */
export const textZoom = (): number => zoom
export const setTextZoom = (scale: number): void => { zoom = scale }
