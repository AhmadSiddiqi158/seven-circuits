// The two films, shot by shot. Captions only restate docs/content.md: they add no rule, and no words of dua.
// Lines longer than usual on purpose: one shot is one line, so a film can be read from top to bottom.
import type { JourneyId, Pose } from '../types.ts'
import type { Film, Shot, View } from './film.ts'

type Change = Partial<View>
const follow = (v: Change = {}): View => ({ angle: 180, far: 8, high: 4.8, aim: 1.2, fov: 50, ahead: 5, ...v })
/** The camera of tawaf in play: outside the ring, with the Kaaba in view. */
const travel = (): View => follow({ aim: 1.8, outside: 4, inward: 2.5 })
const close = (v: Change = {}): View => ({ angle: 35, far: 3.6, high: 1.7, aim: 1.05, fov: 45, ...v })
const side = (v: Change = {}): View => ({ angle: 75, far: 6, high: 2.2, aim: 1, fov: 45, ...v })
const wide = (v: Change = {}): View => ({ angle: 180, far: 12, high: 5, aim: 1.4, fov: 50, ...v })
const high = (v: Change = {}): View => ({ angle: 180, far: 19, high: 15, aim: 0, fov: 50, ...v })
const orbit = (v: Change = {}): View => ({ angle: 200, sweep: 60, far: 6, high: 2.4, aim: 1.1, fov: 45, ...v })

type Rest = Partial<Omit<Shot, 'id' | 'step' | 'act' | 'seconds' | 'say' | 'walk' | 'view'>>
const shot = (id: string, step: string, act: string, seconds: number, walk: Shot['walk'], view: View, say: string | null, rest: Rest = {}): Shot =>
  ({ id, step, act, seconds, walk, view, say, ...rest })

/** `then` counts one more at that second, when it is really finished. */
const count = (done: number, total: number, label: string, then?: number): Shot['count'] =>
  ({ label, total, done: [[0, done], ...(then ? [[then, done + 1] as [number, number]] : [])] })
/** The movements of one rak'ah. */
const RAKAH: [number, Pose][] = [[0, 'pray'], [1.8, 'bow'], [3.1, 'stand'], [3.8, 'prostrate'], [5.4, 'sit'], [6.4, 'prostrate']]
/** Seven are counted one by one. Fewer are only shown, and the caption says how many there are. */
const throws = (pillar: string, times: number): Rest => {
  const at = Array.from({ length: times }, (_, i) => 0.4 + i * 1.6)
  return {
    throws: { pillar, at }, poses: at.flatMap((t): [number, Pose][] => [[t, 'throw'], [t + 1, 'stand']]),
    ...(times === 7 ? { count: { label: 'pebbles', total: 7, done: [[0, 0], ...at.map((t, i): [number, number] => [t + 1, i + 1])] } } : {}),
  }
}
const picks: Rest = {
  takes: [[7.2, 'pebble6']],
  poses: Array.from({ length: 7 }, (_, i): [number, Pose][] => [[i * 1.1, 'pickUp'], [i * 1.1 + 0.8, 'stand']]).flat(),
  count: { label: 'pebbles', total: 7, done: [[0, 0], ...Array.from({ length: 7 }, (_, i): [number, number] => [i * 1.1 + 0.6, i + 1])] },
}

const UMRAH: Shot[] = [
  shot('u1', 'U1', 'U1/dress', 7, ['@0,10', 'wash+0.6,0'], wide({ angle: 150, far: 10, high: 4 }), 'This is the miqat, a boundary point outside Makkah. We enter ihram before passing it.', { pace: 1.7 }),
  shot('u2', 'U1', 'U1/dress', 3, ['wash'], side({ angle: 120 }), 'First, we wash.'),
  shot('u3', 'U1', 'U1/dress', 10, ['clothes-1,0'], close(), 'Men wear two plain cloths and sandals, and nothing on the head. Women wear their own modest clothes, with no niqab and no gloves.', { face: '@0,8', but: { outfit: 'ihram' } }),
  shot('u4', 'U1', 'U1/intend', 9.5, ['prayer'], close({ angle: 40 }), 'The intention is in the heart. These words announce it.', { dua: 'D01' }),
  shot('u5', 'U1', 'U1/intend', 26, ['prayer', 'road'], orbit({ far: 5.5, sweep: 120 }), 'Then we begin the talbiyah.', { pace: 1.4, dua: 'D03' }),
  shot('u6', 'U2', 'U2/enter', 14.5, ['gate'], close({ angle: 25 }), 'We pause at the door. There is a dua for entering any mosque.', { dua: 'D05' }),
  shot('u7', 'U2', 'U2/enter', 5.5, ['gate+0,-3', 'view+0,-6'], wide({ far: 10, aim: 2 }), 'This is the Kaaba. Muslims everywhere face it when they pray.', { pace: 2.4 }),
  shot('u8', 'U2', 'U2/enter', 7.5, ['view+0,-6'], wide({ angle: 165, far: 7, high: 2.8, aim: 2.6 }), 'At the first sight of it, you may make your own dua.'),
  shot('u9', 'U3', 'U3/tawaf', 6, ['start+1.5,8', 'start'], side({ angle: 120, far: 9, high: 3.5 }), 'Tawaf starts level with the Black Stone, with the Kaaba on our left.', { pace: 1.4 }),
  shot('u10', 'U3', 'U3/tawaf', 9.5, ['start'], close({ angle: 60 }), 'Each time we reach it, we point and say the takbir.', { dua: 'D07', poses: [[0.6, 'point']], count: count(0, 7, 'circuits') }),
  shot('u11', 'U3', 'U3/tawaf', 6.5, { ring: [0.02, 0.33] }, travel(), 'Men walk briskly for the first three circuits. Women walk at their normal pace.', { pace: 4.1, count: count(0, 7, 'circuits') }),
  shot('u12', 'U3', 'U3/tawaf', 7.4, { ring: [0.38, 0.68] }, high({ angle: 150, far: 15, high: 13 }), 'We walk outside this low curved wall. Part of the Hijr, inside it, belongs to the House.', { pace: 3.9, count: count(0, 7, 'circuits') }),
  shot('u13', 'U3', 'U3/tawaf', 16.5, { ring: [0.81, 0.995] }, side({ angle: 60, far: 7, high: 2.6 }), '', { pace: 1, dua: 'D08', count: count(0, 7, 'circuits') }),
  shot('u14', 'U3', 'U3/tawaf', 7.5, { ring: [0.99, 1.1] }, travel(), 'That is one circuit. No set words are established for each circuit, so make your own dua.', { pace: 1.2, poses: [[0.6, 'point']], count: count(1, 7, 'circuits') }),
  shot('u15', 'U3', 'U3/tawaf', 2.4, { ring: [0.12, 0.235] }, side({ angle: 60, far: 8, high: 3 }), 'The film moves quickly through circuits 2 to 6. A pilgrim walks every one of them.', { pace: 4.1, count: count(2, 7, 'circuits') }),
  shot('u16', 'U3', 'U3/tawaf', 2.4, { ring: [0.3, 0.415] }, high({ angle: 150, far: 17, high: 14 }), null, { pace: 4.1, count: count(3, 7, 'circuits') }),
  shot('u17', 'U3', 'U3/tawaf', 2.4, { ring: [0.5, 0.57] }, side({ angle: 60, far: 8, high: 3 }), null, { pace: 2.5, count: count(4, 7, 'circuits') }),
  shot('u18', 'U3', 'U3/tawaf', 2.4, { ring: [0.7, 0.77] }, high({ angle: 150, far: 17, high: 14 }), null, { pace: 2.5, count: count(5, 7, 'circuits') }),
  shot('u19', 'U3', 'U3/tawaf', 2.4, { ring: [0.9, 0.97] }, side({ angle: 60, far: 8, high: 3 }), null, { pace: 2.5, count: count(6, 7, 'circuits') }),
  shot('u20', 'U3', 'U3/tawaf', 4, { ring: [0.86, 1] }, high(), 'Seven of seven. We end where we began.', { pace: 3, poses: [[2, 'point']], count: count(7, 7, 'circuits') }),
  shot('u21', 'U4', 'U4/prayer', 12, ['start', '@14,8.5', '@20,5', 'maqam'], follow(), 'Next we go to Maqam Ibrahim.', { pace: 1.6, dua: 'D09' }),
  shot('u22', 'U4', 'U4/prayer', 8, ['maqam'], side(), "Behind it, facing the Kaaba, we pray two rak'ahs. If it is crowded, pray anywhere in the mosque.", { poses: RAKAH, count: count(0, 2, "rak'ahs", 7.8) }),
  shot('u23', 'U4', 'U4/prayer', 4, ['maqam'], wide({ angle: 215, far: 10, high: 4 }), 'Surah al-Kafirun and Surah al-Ikhlas were recited here.', { poses: [[0, 'sit']], count: count(1, 2, "rak'ahs", 2.5) }),
  shot('u24', 'U5', 'U5/zamzam', 9.5, ['zamzam'], close({ angle: 20, far: 4.4, high: 2.5 }), 'We drink Zamzam water and make our own dua. It came to Hajar and baby Ismail in a valley with no water.', { poses: [[0.6, 'drink']] }),
  shot('u25', 'U6', 'U6/sai', 17, ['@0,25', 'safa'], follow(), "Sa'i begins at Safa.", { pace: 1.4, dua: 'D10', count: count(0, 7, 'lengths') }),
  shot('u26', 'U6', 'U6/sai', 31.5, ['safa'], close({ far: 6.4, high: 2.4 }), 'We face the Kaaba and say the takbir. Then we say the full words three times, with our own dua in between.', { dua: 'D11', poses: [[0, 'handsRaised']], count: count(0, 7, 'lengths') }),
  shot('u27', 'U6', 'U6/sai', 6.5, ['@2,30', '@2,20'], wide({ far: 11 }), 'We walk to Marwah. Hajar went between these hills seven times, looking for help.', { pace: 1.5, count: count(0, 7, 'lengths') }),
  shot('u28', 'U6', 'U6/sai', 5.5, ['@2,18.5', '@2,-4.5'], wide({ angle: 25, far: 9, high: 3 }), 'Men hurry between the green markers. Women walk at their normal pace.', { pace: 4.2, count: count(0, 7, 'lengths') }),
  shot('u29', 'U6', 'U6/sai', 7.5, ['marwah'], wide({ angle: 330, far: 7, high: 3 }), 'We do the same on Marwah. Safa to Marwah is one, and Marwah to Safa is two.', { poses: [[0, 'handsRaised']], count: count(1, 7, 'lengths') }),
  shot('u30', 'U6', 'U6/sai', 2.4, ['@-2,-14', '@-2,-6'], wide({ angle: 200, far: 9, high: 4 }), 'The film moves quickly through lengths 2 to 6. A pilgrim walks every one of them.', { pace: 3.3, count: count(2, 7, 'lengths') }),
  shot('u31', 'U6', 'U6/sai', 2.4, ['@2,14', '@2,6'], wide({ angle: 160, far: 9, high: 4 }), null, { pace: 3.3, count: count(3, 7, 'lengths') }),
  shot('u32', 'U6', 'U6/sai', 2.4, ['@-2,-2', '@-2,6'], wide({ angle: 200, far: 9, high: 4 }), null, { pace: 3.3, count: count(4, 7, 'lengths') }),
  shot('u33', 'U6', 'U6/sai', 2.4, ['@2,-6', '@2,-14'], wide({ angle: 160, far: 9, high: 4 }), null, { pace: 3.3, count: count(5, 7, 'lengths') }),
  shot('u34', 'U6', 'U6/sai', 2.4, ['@-2,10', '@-2,18'], wide({ angle: 200, far: 9, high: 4 }), null, { pace: 3.3, count: count(6, 7, 'lengths') }),
  shot('u35', 'U6', 'U6/sai', 3.5, ['@2,-24', 'marwah'], follow(), 'The seventh length ends at Marwah.', { pace: 3.2, count: count(7, 7, 'lengths') }),
  shot('u36', 'U7', 'U7/hair', 8, ['barber'], close({ angle: 320, far: 4, high: 2.1 }), 'Men shave the head or shorten the hair all over. Women cut a small piece from the ends.', { poses: [[0, 'sit']] }),
  shot('u37', 'U7', 'U7/hair', 4, ['@6,-32', '@-1,-31'], close({ angle: 20, far: 5.5, high: 2.2 }), 'The Umrah is complete, and ihram ends.', { pace: 1.8, but: { outfit: 'everyday' } }),
]

const HAJJ: Shot[] = [
  shot('h1', 'H0', 'U2/enter', 5.5, ['view+0,2', 'view+1,-8'], wide({ far: 10, aim: 2 }), "This is the tamattu' Hajj: a full Umrah, a rest, then Hajj.", { pace: 1.8 }),
  shot('h2', 'H0', 'U3/tawaf', 6.5, { ring: [0.86, 1.06] }, high(), 'The Umrah comes first. We enter ihram, and walk seven times around the Kaaba.', { pace: 2.6, note: 'Umrah: tawaf, 7 circuits' }),
  shot('h3', 'H0', 'U6/sai', 4, ['@2,22', '@2,11'], wide({ angle: 25, far: 9, high: 4 }), 'Then seven lengths between Safa and Marwah.', { pace: 2.8, note: "Umrah: sa'i, 7 lengths" }),
  shot('h4', 'H0', 'U7/hair', 7.5, ['@6,-32', '@-1,-31'], close({ angle: 20, far: 5.5, high: 2.2 }), 'After the hair is cut, we leave ihram until the 8th. The Umrah film shows it all.', { pace: 1.4, but: { outfit: 'everyday' } }),
  shot('h5', 'H1', 'H1/intend', 15, ['prayer'], close(), 'It is the 8th. We enter ihram again where we are staying, this time for Hajj.', { dua: 'D02' }),
  shot('h6', 'H1', 'H1/intend', 28.6, ['prayer'], orbit({ angle: 325, far: 4.2, high: 2, sweep: 70 }), 'We say the talbiyah from now. Most schools continue it until the 10th.', { dua: 'D03' }),
  shot('h7', 'H1', 'H1/mina', 6.5, ['@0,22', 'prayer'], wide({ high: 6 }), 'In Mina we pray each prayer at its own time, and stay the night.', { pace: 2.6 }),
  shot('h8', 'H2', 'H2/arrive', 7.5, ['@0,24', 'boundary+0,-3'], wide({ high: 6 }), 'On the 9th we go inside the boundaries of Arafat. Someone who misses it misses the Hajj.', { pace: 2.1 }),
  shot('h9', 'H2', 'H2/arrive', 8, ['prayer'], side(), 'We pray Dhuhr and Asr together.', { poses: RAKAH }),
  shot('h10', 'H2', 'H2/stand', 27, ['@0,-4'], close({ far: 5.6, high: 2.2 }), 'Then we face the qiblah, raise our hands and make dua.', { dua: 'D13', poses: [[0, 'handsRaised']] }),
  shot('h11', 'H2', 'H2/stand', 7, ['@0,-4'], high({ angle: 170, far: 17, high: 9 }), 'Beyond these words, nothing is fixed. We ask Allah for anything good, in our own words.', { poses: [[0, 'handsRaised']] }),
  shot('h12', 'H2', 'H2/sunset', 7, ['@0,-4'], orbit({ angle: 215, far: 7, sweep: -45 }), 'We stay until the sun has set. Someone who comes late can still stand before dawn.', { poses: [[0, 'handsRaised']] }),
  shot('h13', 'H3', 'H3/arrive', 7, ['@-1,18', 'prayer'], wide({ far: 11 }), 'That night we come to Muzdalifah. We pray Maghrib and Isha together, under the open sky.', { pace: 1.6 }),
  shot('h14', 'H3', 'H3/pebbles', 8, ['pebble6'], close({ angle: 30, far: 4.2, high: 1.9 }), 'We pick up seven small pebbles. They can be collected here or elsewhere.', { ...picks }),
  shot('h15', 'H3', 'H3/rest', 7.4, ['rest'], high({ angle: 200, far: 9, high: 8 }), 'Then we rest until Fajr. Women, and anyone weak, may leave after the middle of the night.', { poses: [[0, 'sleep']] }),
  shot('h16', 'H3', 'H3/dawn', 6.5, ['mashar'], wide({ angle: 200, far: 8, high: 3 }), 'After Fajr we remember Allah until the sky is bright. We leave before sunrise.', { poses: [[0, 'handsRaised']] }),
  shot('h17', 'H4', 'H4/aqabah', 7, ['@6.5,-14', '@6.5,-34'], follow(), 'On the 10th we go to the largest pillar only. Most schools end the talbiyah here.', { pace: 3.1 }),
  shot('h18', 'H4', 'H4/aqabah', 7.5, ['@6.5,-40'], wide({ angle: 145, far: 10, high: 4.5, aim: 2 }), 'The pillar is a marker, not a person or a devil. This is an act of worship.', { face: 'aqabah' }),
  shot('h19', 'H4', 'H4/aqabah', 13.5, ['@6.5,-40'], wide({ angle: 215, far: 6.5, high: 2.8, aim: 1.6 }), 'Seven small pebbles, one at a time, into the basin. If one misses, we throw another. We say the takbir with each.', { dua: 'D14', face: 'aqabah', ...throws('aqabah', 7) }),
  shot('h20', 'H5', 'H5/sacrifice', 14, ['office'], wide({ angle: 205, far: 7, high: 3 }), "Tamattu' includes a sacrifice. Most pilgrims appoint someone to do it for them.", { dua: 'D15' }),
  shot('h21', 'H5', 'H5/sacrifice', 4, ['food2'], side({ angle: 60, high: 2.4 }), 'The meat feeds people, including the poor.'),
  shot('h22', 'H6', 'H6/hair', 7.5, ['barber'], wide({ angle: 205, far: 6, high: 2.6 }), 'Men shave or shorten the hair, and women cut a small piece. Now most ihram rules end.', { poses: [[0, 'sit']] }),
  shot('h23', 'H7', 'H7/tawaf', 6.7, { ring: [0.02, 0.2] }, travel(), 'The big tawaf of Hajj is essential. We aim to do it by the 12th.', { pace: 2.8, count: count(1, 7, 'circuits') }),
  shot('h24', 'H7', 'H7/tawaf', 1.8, { ring: [0.12, 0.18] }, side({ angle: 60, far: 8, high: 3 }), 'Seven circuits again. The film moves quickly, but every one is walked.', { pace: 2.8, count: count(2, 7, 'circuits') }),
  shot('h25', 'H7', 'H7/tawaf', 1.8, { ring: [0.3, 0.36] }, high({ angle: 150, far: 17, high: 14 }), null, { pace: 2.8, count: count(3, 7, 'circuits') }),
  shot('h26', 'H7', 'H7/tawaf', 1.8, { ring: [0.5, 0.56] }, side({ angle: 60, far: 8, high: 3 }), null, { pace: 2.8, count: count(4, 7, 'circuits') }),
  shot('h27', 'H7', 'H7/tawaf', 1.8, { ring: [0.7, 0.76] }, high({ angle: 150, far: 17, high: 14 }), null, { pace: 2.8, count: count(5, 7, 'circuits') }),
  shot('h28', 'H7', 'H7/tawaf', 1.8, { ring: [0.9, 0.96] }, side({ angle: 60, far: 8, high: 3 }), null, { pace: 2.8, count: count(6, 7, 'circuits') }),
  shot('h29', 'H7', 'H7/prayer', 8, ['maqam'], side(), "Seven of seven. Then two rak'ahs.", { poses: RAKAH, count: count(7, 7, 'circuits') }),
  shot('h30', 'H7', 'H7/sai', 4, ['@2,28', '@2,18'], wide({ angle: 25, far: 9, high: 4 }), "Then the sa'i of Hajj, from Safa.", { pace: 2.5, count: count(1, 7, 'lengths') }),
  shot('h31', 'H7', 'H7/sai', 1.4, ['@-2,-14', '@-2,-9.5'], wide({ angle: 200, far: 9, high: 4 }), 'Seven lengths, as in Umrah.', { pace: 3.2, count: count(2, 7, 'lengths') }),
  shot('h32', 'H7', 'H7/sai', 1.4, ['@2,14', '@2,9.5'], wide({ angle: 160, far: 9, high: 4 }), null, { pace: 3.2, count: count(3, 7, 'lengths') }),
  shot('h33', 'H7', 'H7/sai', 1.4, ['@-2,-2', '@-2,2.5'], wide({ angle: 200, far: 9, high: 4 }), null, { pace: 3.2, count: count(4, 7, 'lengths') }),
  shot('h34', 'H7', 'H7/sai', 1.4, ['@2,-6', '@2,-10.5'], wide({ angle: 160, far: 9, high: 4 }), null, { pace: 3.2, count: count(5, 7, 'lengths') }),
  shot('h35', 'H7', 'H7/sai', 1.4, ['@-2,10', '@-2,14.5'], wide({ angle: 200, far: 9, high: 4 }), null, { pace: 3.2, count: count(6, 7, 'lengths') }),
  shot('h36', 'H7', 'H7/sai', 5, ['@2,-26', 'marwah'], follow(), 'Seven of seven, ending at Marwah. Now ihram ends completely.', { pace: 1.8, count: count(7, 7, 'lengths') }),
  shot('h37', 'H8', 'H8/day11', 8.5, ['@6.5,20'], wide({ angle: 215, far: 7.5, high: 3.2, aim: 1.6 }), 'On the 11th and 12th, after midday, we throw seven pebbles into each basin. The small one is first.', { face: 'small', ...throws('small', 3), count: count(0, 3, 'pillars', 4.6) }),
  shot('h38', 'H8', 'H8/day11', 7, ['smallDua'], close({ far: 4.6 }), 'Then we step aside, face the qiblah and make a long dua of our own.', { poses: [[0, 'handsRaised']], count: count(1, 3, 'pillars') }),
  shot('h39', 'H8', 'H8/day11', 5, ['@6.5,-10'], wide({ angle: 145, far: 7.5, high: 3.2, aim: 1.6 }), 'The middle one is the same: seven pebbles, then dua.', { face: 'middle', ...throws('middle', 2), count: count(1, 3, 'pillars', 3) }),
  shot('h40', 'H8', 'H8/day11', 5.5, ['@6.5,-42'], wide({ angle: 215, far: 10, high: 4.5, aim: 2 }), 'The largest is last. There is no dua after this one.', { face: 'aqabah', ...throws('aqabah', 2), count: count(2, 3, 'pillars', 3) }),
  shot('h41', 'H8', 'H8/night11', 8, ['tent'], close({ angle: 200, far: 7, high: 2.4 }), 'We stay the nights in Mina. Leaving on the 12th or staying for the 13th are both allowed.', { poses: [[0, 'sit']] }),
  shot('h42', 'H9', 'H9/tawaf', 4, { ring: [0.02, 0.12] }, travel(), 'Before leaving Makkah, we make a farewell tawaf.', { pace: 2.1, count: count(1, 7, 'circuits') }),
  shot('h43', 'H9', 'H9/tawaf', 1.4, { ring: [0.12, 0.17] }, side({ angle: 60, far: 8, high: 3 }), 'It is the last thing we do in Makkah.', { pace: 3, count: count(2, 7, 'circuits') }),
  shot('h44', 'H9', 'H9/tawaf', 1.4, { ring: [0.3, 0.35] }, high({ angle: 150, far: 17, high: 14 }), null, { pace: 3, count: count(3, 7, 'circuits') }),
  shot('h45', 'H9', 'H9/tawaf', 1.4, { ring: [0.5, 0.55] }, side({ angle: 60, far: 8, high: 3 }), null, { pace: 3, count: count(4, 7, 'circuits') }),
  shot('h46', 'H9', 'H9/tawaf', 1.4, { ring: [0.7, 0.75] }, high({ angle: 150, far: 17, high: 14 }), null, { pace: 3, count: count(5, 7, 'circuits') }),
  shot('h47', 'H9', 'H9/tawaf', 1.4, { ring: [0.9, 0.95] }, side({ angle: 60, far: 8, high: 3 }), null, { pace: 3, count: count(6, 7, 'circuits') }),
  shot('h48', 'H9', 'H9/tawaf', 4.5, { ring: [0.9, 1] }, high(), "Seven of seven. There is no sa'i this time.", { pace: 1.9, count: count(7, 7, 'circuits') }),
  shot('h49', 'H9', 'H9/leave', 13.5, ['gate'], close({ angle: 30, far: 4.4 }), 'At the door we say the dua for leaving a mosque.', { dua: 'D06', face: '@4,70' }),
]

export const FILMS: Record<JourneyId, Film> = { umrah: { journey: 'umrah', shots: UMRAH }, hajj: { journey: 'hajj', shots: HAJJ } }
