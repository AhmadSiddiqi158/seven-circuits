// The two plain pages the server writes itself: the game has ended, and too busy.
import { createHash } from 'node:crypto'

const STYLE = 'html{color-scheme:light}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f6efe2;color:#17213d;font:1.125rem/1.6 system-ui,sans-serif}main{max-width:32rem;padding:2rem}h1{font:700 2rem/1.2 Georgia,serif;margin:0 0 1rem}p{margin:0 0 1rem}'

const page = (title, ...lines) => Buffer.from(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><style>${STYLE}</style></head>
<body><main><h1>${title}</h1>${lines.map((line) => `<p>${line}</p>`).join('')}</main></body></html>
`)

export const NOTICE_POLICY = `default-src 'none'; style-src 'sha256-${createHash('sha256').update(STYLE).digest('base64')}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`
export const ENDED = page('This has ended', 'Seven Circuits, a game for learning Umrah and Hajj, was online for a short time, and that time is over. Thank you for visiting.', 'To learn the rites, ask a scholar or teacher you trust.')
export const BUSY = page('Very busy right now', 'Too many people are opening the game at once. Please try again in a little while.')
