// Prints how many browsers have visited: PROJECT=your-google-project npm run visitors
// REGION and SERVICE are the same settings as in scripts/deploy.sh.
// Reads the visit lines in the Cloud Run logs with your own Google sign-in, and counts each ID once.
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'

/** Takes [time, ID] pairs in any order. A browser belongs to the day it first came, in this computer's time zone. */
export function countVisitors(lines) {
  const first = new Map()
  for (const [time, id] of lines) {
    const at = Date.parse(time)
    if (id && Number.isFinite(at) && !(first.get(id) <= at)) first.set(id, at)
  }
  const days = new Map()
  for (const at of [...first.values()].sort((a, b) => a - b)) {
    const day = new Date(at).toLocaleDateString('en-CA')
    days.set(day, (days.get(day) ?? 0) + 1)
  }
  return { total: first.size, days: [...days] }
}

async function main() {
  const { PROJECT, REGION = 'northamerica-northeast1', SERVICE = 'seven-circuits' } = process.env
  if (!PROJECT) {
    console.error('Set PROJECT to the ID of your Google Cloud project.')
    process.exit(1)
  }
  const since = new Date(Date.now() - 30 * 86400_000).toISOString()   // as long as Google keeps the lines
  // Google stores a line with only a message as text, and one with more fields as data.
  const filter = `resource.type="cloud_run_revision" resource.labels.service_name="${SERVICE}" resource.labels.location="${REGION}" timestamp>="${since}" (jsonPayload.visit:* OR textPayload:"refused")`
  const gcloud = spawn('gcloud', ['logging', 'read', filter, `--project=${PROJECT}`, '--format=csv[no-heading](timestamp,jsonPayload.visit)'], { stdio: ['ignore', 'pipe', 'inherit'] })
  const ended = new Promise((resolve) => { gcloud.on('error', () => resolve(-1)); gcloud.on('close', resolve) })
  const lines = []
  let refused = 0
  for await (const line of createInterface({ input: gcloud.stdout })) {
    const [time, id] = line.split(',')
    if (id) lines.push([time, id])
    else if (time) refused++
  }
  if (await ended !== 0) {
    console.error('Could not read the logs. If the sign-in has expired, run: gcloud auth login')
    process.exit(1)
  }
  const { total, days } = countVisitors(lines)
  console.log(`Unique visitors: ${total}`)
  for (const [day, count] of days) console.log(`  ${day}  ${count} new`)
  if (refused) console.log(`Note: the server was flooded or very busy in ${refused} different minutes, so the number may be off.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
