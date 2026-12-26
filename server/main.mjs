// Starts the server. Cloud Run sets PORT, and scripts/deploy.sh sets CLOSES_AT.
// Set PUBLIC_HOST only behind a service that passes on the address in X-Forwarded-Host: without it, visitors are sent round in circles.
import { fileURLToPath } from 'node:url'
import { createGameServer } from './server.mjs'
import { readSite } from './site.mjs'

const { PORT = '8080', HOST = '0.0.0.0', CLOSES_AT = '', PUBLIC_HOST = '' } = process.env
const server = createGameServer({
  site: readSite(fileURLToPath(new URL('../dist', import.meta.url))),
  closesAt: Date.parse(CLOSES_AT),                                    // no date, no start: the game must not stay online by mistake
  publicHost: PUBLIC_HOST,
  log: (line) => console.log(JSON.stringify(line)),
})
server.listen(Number(PORT), HOST, () => console.log(JSON.stringify({ severity: 'INFO', message: `Ready. Closes at ${new Date(CLOSES_AT).toISOString()}` })))
process.on('SIGTERM', () => { server.close(() => process.exit(0)); server.closeIdleConnections() })
