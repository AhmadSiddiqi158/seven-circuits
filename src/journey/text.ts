// Guidance spoken by Salma, button labels and questions. This only restates docs/content.md;
// it adds no rule and no words of dua. Needs the same review as that file.
import type { Act } from '../types.ts'

export const HINTS: Record<string, string> = {
  startAtLine: 'Tawaf starts level with the Black Stone. Follow the arrows to the line.',
  stepBackToLine: 'You are a little past the line. Step back, so your tawaf starts level with the Black Stone.',
  wrongWay: 'Turn around. The Kaaba stays on your left.',
  beginAtSafa: "Sa'i begins at Safa. Walk to the other hill first.",
  tooBig: 'That one is too big. Pebbles for the jamarat are small.',
  pillarOrder: 'Start with the small one, then the middle, then the largest.',
  onlyAqabah: 'Today is only for the largest pillar, at the end.',
  missed: 'That one missed the basin, so it does not count. Step closer and throw another.',
  duaFirst: 'The Prophet ﷺ stepped aside here, faced the qiblah and made dua. We do the same before the next one.',
  notHere: 'Not here yet. Follow the arrows to the next place.',
}

type Lines = { start?: string; men?: string; women?: string; at?: Record<string, string> }

/** Captions for each act, by "step/act". `at` uses the same cue names as the plans. */
export const CAPTIONS: Record<string, Lines> = {
  'U1/dress': { start: 'We enter ihram before passing the miqat. Wash first, then get dressed.' },
  'U1/intend': {
    start: 'The intention is in your heart. Then we say the words.',
    men: 'Two plain cloths, nothing on the head, and sandals that leave the ankles uncovered.',
    women: 'Your own modest clothes, with no niqab and no gloves.',
    at: { 'spot:0': 'Until ihram ends we avoid perfume, cutting hair or nails, hunting, marital relations and making a marriage contract.' },
  },
  'U2/enter': { start: 'Pause at the door. There is a dua for entering any mosque.' },
  'U3/tawaf': {
    start: 'Most schools stop the talbiyah here, as tawaf begins. Stand on the line, level with the Black Stone.',
    men: 'In most schools men bare the right shoulder in this tawaf. Walk briskly for the first three circuits.',
    at: {
      start: 'Keep the Kaaba on your left. Walk outside the low curved wall: part of the space inside it belongs to the House.',
      'unit:2': 'The brisk walk began when the Muslims were told to walk with energy.',
      'unit:3': 'Now everyone walks at an ordinary pace.',
      'unit:5': 'Too crowded to get near? Pointing is enough. We never push.',
      'unit:6': 'This is the last one.',
      complete: 'Seven of seven. You ended where you began.',
    },
  },
  'U4/prayer': { start: 'Stand behind Maqam Ibrahim, with it between you and the Kaaba.', men: 'Cover your shoulder again before the prayer.' },
  'U5/zamzam': { start: 'Hajar and baby Ismail were in a valley with no water, and Zamzam came to them there.' },
  'U6/sai': {
    start: "Sa'i begins at Safa. Hajar went between these two hills seven times, looking for help.",
    at: {
      'mark:green': 'This was the valley floor. Men hurry between the green markers, and women walk at their normal pace.',
      'unit:1': 'Safa to Marwah is one. Marwah to Safa is two.',
      'unit:6': 'One length is left, and it ends at Marwah.',
      complete: 'Seven of seven, ending at Marwah.',
    },
  },
  'U7/hair': {
    start: 'One thing is left: your hair.',
    men: 'Men shave the head or shorten the hair all over.',
    women: 'Women cut a small piece from the ends, about a fingertip length.',
    at: { complete: 'Your Umrah is complete and ihram ends.' },
  },
  'H1/dress': { start: 'It is the 8th. We enter ihram again, right where we are staying.' },
  'H1/intend': { start: 'This time the intention is for Hajj.' },
  'H1/mina': { start: 'We pray each prayer at its own time in Mina, and stay the night.', at: { complete: 'The sun is up. Now we go to Arafat.' } },
  'H2/arrive': { start: 'Arafat starts past the signs. Come inside: standing outside its boundaries does not count.' },
  'H2/stand': { start: 'All of Arafat is a place of standing, so there is no need to climb the hill. For most scholars, part of Namirah mosque is outside it.' },
  'H2/sunset': { start: 'The sun is low. We stay until it has set. Someone who arrives late can still stand here before dawn on the 10th.' },
  'H3/arrive': { start: 'We pray Maghrib and Isha together here, under the open sky.' },
  'H3/pebbles': { start: 'Pick up seven small pebbles. They can be collected here or elsewhere.' },
  'H3/rest': { start: 'Now we rest until Fajr. Women, and anyone weak, may leave late in the night, after the middle of it.' },
  'H3/dawn': { start: 'After Fajr we remember Allah until the sky is bright, and leave before sunrise.' },
  'H4/aqabah': {
    start: 'Most schools end the talbiyah here. Each pebble must fall into the basin. If one misses, throw another. The pillar is a marker, not a person or a devil. This is an act of worship.',
    at: { complete: 'There is no standing dua after this one. We walk on.' },
  },
  'H5/sacrifice': { start: 'Most pilgrims appoint someone to do the sacrifice for them. The meat feeds people, including the poor.' },
  'H6/hair': {
    men: 'Men shave the head or shorten the hair.', women: 'Women cut a small piece from the ends.',
    at: { complete: 'Now most ihram rules end. The rest end after the next tawaf and sa\'i.' },
  },
  'H7/tawaf': {
    start: 'Now you lead. You know the way. This tawaf can be later than the 10th, but aim for the 12th.',
    at: { 'unit:1': 'Time is passing faster here. Every circuit is still counted.' },
  },
  'H7/prayer': { start: 'Two rak\'ahs, as after your first tawaf.' },
  'H7/sai': { start: "This is the sa'i of Hajj. Which hill comes first?", at: { complete: 'Now ihram ends completely.' } },
  'H8/day11': { start: 'It is after midday. The small pillar first, then the middle, then the largest. Each pebble must fall into the basin.' },
  'H8/night11': { start: 'These are days of eating, drinking and remembering Allah.' },
  'H8/day12': { start: 'The same again today: small, middle, largest.' },
  'H8/night12': { start: 'One more night in Mina.' },
  'H8/day13': { start: 'The last day: small, middle, largest.' },
  'H9/tawaf': {
    start: 'This tawaf is the last thing we do in Makkah.',
    at: { 'unit:1': 'Time is passing faster here. Every circuit is still counted.' },
  },
  'H9/leave': { start: 'There is no sa\'i this time. We say the dua for leaving a mosque.' },
}

export type Question = {
  title: string; text?: string; choices: { id: string; label: string }[]
  right: string | null                                              // null: every choice is accepted
  wrong?: string; menOnly?: boolean
}
const which = (right: string, wrong: string, title: string, a: [string, string], b: [string, string]): Question => ({
  title, right, wrong, choices: [{ id: a[0], label: a[1] }, { id: b[0], label: b[1] }],
})
const KAABA_SIDE = which('left', 'Not this side. The Kaaba stays on your left, all the way round.', 'Which side is the Kaaba on as you walk?', ['left', 'On my left'], ['right', 'On my right'])
const HAIR: Question = {
  title: 'What will you do?', right: null, menOnly: true,
  text: 'Both are right. The Prophet ﷺ prayed three times for those who shave and once for those who shorten.',
  choices: [{ id: 'shorten', label: 'Shorten my hair' }, { id: 'shave', label: 'Shave my head' }],
}

/** Asked before the act starts. */
export const QUESTIONS: Record<string, Question> = {
  'U3/tawaf': KAABA_SIDE,
  'U7/hair': HAIR,
  'H1/intend': which('hajj', 'Umrah is done. This time we intend Hajj.', 'What do we intend today?', ['umrah', 'Umrah'], ['hajj', 'Hajj']),
  'H6/hair': HAIR,
  'H7/tawaf': which('stone', HINTS.startAtLine!, 'Where does tawaf start?', ['maqam', 'At Maqam Ibrahim'], ['stone', 'Level with the Black Stone']),
  'H7/sai': which('safa', "Sa'i begins at Safa.", "Which hill does sa'i begin at?", ['safa', 'Safa'], ['marwah', 'Marwah']),
}

export const LEAVE_QUESTION: Question = {
  title: 'Leave today, or stay for the 13th?', right: null,
  text: 'Both are allowed. Most scholars say to leave before sunset on the 12th.',
  choices: [{ id: '12', label: 'Leave Mina today' }, { id: '13', label: 'Stay for the 13th' }],
}

export const UNIT_LABELS: Record<Act['rite']['kind'], string> = {
  circuits: 'circuits', legs: 'lengths', collect: 'pebbles', throws: 'pebbles', visit: '',
}

const WOMENS_LABELS: Record<string, string> = {
  'Put on ihram clothes': 'Get my clothes ready', 'Cut the hair': 'Cut a small piece from the ends',
}
export const labelFor = (action: string, man: boolean): string => (man ? action : WOMENS_LABELS[action] ?? action)
