// Development only: draws any shot at any second, for checking pictures one by one. Open /dev/film.html
import { createGame } from '../game.ts'
import { timelineOf } from '../film/film.ts'
import { FILMS } from '../film/shots.ts'
import type { PilgrimId } from '../types.ts'

const host = document.querySelector<HTMLElement>('#game')!
const motion = new URLSearchParams(location.search).has('still') ? 'reduced' : 'full'
const game = createGame(host, { settings: () => ({ motion, quality: 'auto', arabicSize: 'standard', stick: 'right' }), onLost: () => console.error('lost') })
const all = [...FILMS.umrah.shots, ...FILMS.hajj.shots]
let stage = game.film('nadia', 'Film demo', all)

Object.assign(window, { film: {
  ids: all.map((s) => s.id),
  as(pilgrim: PilgrimId) { stage.dispose(); stage = game.film(pilgrim, 'Film demo', all) },
  cover: (bottom: number, right: number) => stage.setCover({ top: 56, bottom, right }),
  /** Plays one shot up to a share of its length in small steps, then leaves the picture on screen. */
  async show(id: string, share = 0.5) {
    const cut = [FILMS.umrah, FILMS.hajj].flatMap((f) => timelineOf(f).cuts).find((c) => c.shot.id === id)!
    const at = cut.seconds * share
    const began = performance.now()
    await stage.show(cut, Math.max(0, at - 1.5))
    const built = Math.round(performance.now() - began)
    for (let t = Math.max(0, at - 1.5); t < at; t += 1 / 30) stage.draw(t, 1 / 30)
    stage.draw(at, 0)
    return { built, seconds: +cut.seconds.toFixed(1), ...game.info() }
  },
  /** Many shots at once, as small pictures over the page. Click-free: open the page again to go on. */
  async sheet(ids: string[], share = 0.5, columns = 6) {
    document.querySelector('#sheet')?.remove()
    const from = host.querySelector('canvas')!
    const sheet = document.createElement('canvas')
    sheet.id = 'sheet'
    const w = Math.floor((innerWidth * 2) / columns), h = Math.round((w * from.clientHeight) / from.clientWidth)
    sheet.width = innerWidth * 2
    sheet.height = h * Math.ceil(ids.length / columns)
    sheet.style.cssText = `position:fixed;inset:0;width:${innerWidth}px;height:${sheet.height / 2}px;z-index:9;background:#fff`
    const pen = sheet.getContext('2d')!
    pen.font = '600 22px system-ui'
    const slow: string[] = []
    for (const [i, id] of ids.entries()) {
      const { built } = await this.show(id, share)
      if (built > 60) slow.push(`${id} ${built} ms`)
      const x = (i % columns) * w, y = Math.floor(i / columns) * h
      pen.drawImage(from, x, y, w - 4, h - 4)
      pen.fillStyle = '#c00'
      pen.fillText(id, x + 6, y + 24)
    }
    document.body.append(sheet)
    return slow
  },
} })
