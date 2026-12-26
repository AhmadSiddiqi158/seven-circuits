// Writes the app's support and privacy pages into docs/pages/, from src/app-info.ts. Run: npm run app:pages
// Each page is one file with everything inside, so any host will do.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { EMAIL, POLICY, SUPPORT, UPDATED } from '../src/app-info.ts'

const root = new URL('../', import.meta.url)
const into = new URL('docs/pages/', root)
const icon = readFileSync(new URL('public/icon.svg', root), 'utf8').trim()
const safe = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const parts = (list) => list.map(({ heading, text, list: items }) => `<section>${heading ? `\n<h2>${safe(heading)}</h2>` : ''}
${text.map((line) => `<p>${safe(line)}</p>`).join('\n')}${items ? `\n<ul>${items.map((line) => `<li>${safe(line)}</li>`).join('')}</ul>` : ''}
</section>`).join('\n')

// The seven panels of the band are the seven circuits.
const band = `<svg class="band" viewBox="0 0 210 12" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => `<g transform="translate(${i * 30})"><path class="cloth" d="M0 0h29.4v12H0z"/><path class="gold" d="M14.7 1.2l8.4 4.8-8.4 4.8L6.3 6z"/><path class="cloth" d="M14.7 3.6l4.2 2.4-4.2 2.4-4.2-2.4z"/></g>`).join('')}</svg>`

const STYLE = `:root{color-scheme:light dark;--page:#EAF1F4;--ink:#17213D;--soft:#4A5675;--link:#A3173A;--cloth:#A3173A;--gold:#F0B429;--line:#C8D2DC}
@media (prefers-color-scheme:dark){:root{--page:#0E1730;--ink:#F1F5FA;--soft:#B7C3DA;--link:#FFB3C1;--line:#36456F}}
*{box-sizing:border-box}body{margin:0;background:var(--page);color:var(--ink);font:1.125rem/1.7 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-wrap:break-word}
main,header,footer{width:min(100% - 2.5rem,38rem);margin-inline:auto}
header{display:flex;flex-wrap:wrap;align-items:center;gap:.25rem 1rem;padding-top:2rem}header>a{margin-right:auto}nav{display:flex;gap:1rem}header a{display:flex;align-items:center;gap:.75rem;min-height:2.75rem}
header>a{color:inherit;font:700 1.25rem/1.4 Optima,Candara,"Noto Sans",system-ui,sans-serif;text-decoration:none}header a>svg{width:2.25rem;height:2.25rem}
h1,h2{font-family:Optima,Candara,"Noto Sans",system-ui,sans-serif;line-height:1.2;text-wrap:balance}h1{margin:3rem 0 0;font-size:2.5rem}h2{margin:0 0 .5rem;font-size:1.375rem}
.band{display:block;width:100%;height:auto;margin:1.25rem 0 2rem}.cloth{fill:var(--cloth)}.gold{fill:var(--gold)}
section{margin:0 0 2rem}p,ul{margin:0 0 .75rem}ul{padding-left:1.25rem}a{color:var(--link);text-underline-offset:.2em}a:focus-visible{outline:3px solid var(--ink);outline-offset:3px;border-radius:.125rem}
.write+p{margin-bottom:2.5rem}.write{font-size:1.25rem}.write a{font-weight:600}footer{padding:1.25rem 0 3rem;border-top:1px solid var(--line);color:var(--soft);font-size:1rem}`

const page = (title, about, body, foot) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="description" content="${safe(about)}">
<title>${safe(title)}</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">
<style>${STYLE}</style>
</head>
<body>
<header><a href="./">${icon.replace('<svg ', '<svg aria-hidden="true" ')}Seven Circuits</a><nav><a href="./">Support</a><a href="privacy.html">Privacy</a></nav></header>
<main>
${body}
</main>
<footer>${foot}</footer>
</body>
</html>
`
const mail = `<a href="mailto:${EMAIL}">${EMAIL}</a>`
export const pages = {
  'index.html': page('Seven Circuits: support', 'Help with Seven Circuits, the iPhone app for learning Umrah and Hajj.',
    `<h1>How can we help?</h1>\n${band}\n<p class="write">Write to ${mail}.</p>\n<p>Please say which iPhone you have and which step you were on. Do not send anything private.</p>\n${parts(SUPPORT)}`,
    'Seven Circuits is a free app for learning Umrah and Hajj. It is a learning aid, not a ruling.'),
  'privacy.html': page('Seven Circuits: privacy policy', 'Seven Circuits for iPhone collects no information about you.',
    `<h1>Privacy policy</h1>\n${band}\n${parts(POLICY)}\n<section>\n<h2>Questions</h2>\n<p>Write to ${mail}.</p>\n</section>`,
    `Last changed on ${UPDATED}.`),
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(into, { recursive: true })
  for (const [name, html] of Object.entries(pages)) writeFileSync(new URL(name, into), html)
  console.log(`${Object.keys(pages).join(' and ')} written to docs/pages/`)
}
