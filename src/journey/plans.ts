// How each step is played: its acts, places and counts. Religious text is never written here,
// only the IDs of duas and the names of "no set dua" entries from docs/content.md.
import type { Act, DuaRef, JourneyId, Pose, StepPlan, VisitSpot } from '../types.ts'

const dua = (id: string): DuaRef => ({ dua: id })
const none = (place: string): DuaRef => ({ none: place })
const on = (at: string, show: DuaRef) => ({ at, show })
const spot = (zone: string, action: string, pose: Pose = 'stand', times = 1): VisitSpot => ({ zone, action, pose, times })
const visit = (...spots: VisitSpot[]): Act['rite'] => ({ kind: 'visit', spots })

const TAWAF: Act['rite'] = { kind: 'circuits', total: 7 }
const SAI: Act['rite'] = { kind: 'legs', total: 7, from: 'safa', to: 'marwah' }
const tawafCues = [
  on('start', dua('D07')), on('mark:yemeni', dua('D08')), on('unit', dua('D07')),
  on('unit:1', none('Each separate circuit of tawaf')),
]
const saiCues = [
  on('start', dua('D10')), on('start', dua('D11')), on('mark:green', dua('D12')),
  ...[1, 2, 3, 4, 5, 6].map((n) => on(`unit:${n}`, dua('D11'))),
  on('unit:1', none("Each separate length of sa'i")),
]
const HAIR = none('Cutting or shaving the hair')
const prayTwo = (outfit: Act['outfit'], time: Act['time'] = 'day'): Act => ({
  id: 'prayer', title: 'Two rak\'ahs', place: 'haram', time, outfit,
  rite: visit(spot('maqam', "Pray a rak'ah", 'pray', 2)), cues: [on('start', dua('D09'))],
})
const allPillars: Act['rite'] = {
  kind: 'throws',
  order: [
    { pillar: 'small', count: 7, duaAfter: true },
    { pillar: 'middle', count: 7, duaAfter: true },
    { pillar: 'aqabah', count: 7, duaAfter: false },
  ],
}
const stoneCues = [on('unit', dua('D14')), on('dua', none('After the small and the middle jamrah'))]
const stoneDay = (day: 11 | 12 | 13): Act => ({
  id: `day${day}`, title: `The ${day}th: the three pillars`, place: 'jamarat', time: 'day', outfit: 'everyday',
  rite: allPillars, cues: stoneCues, ...(day === 13 ? { onlyIf: 'staying13th' as const } : {}),
})
const minaNight = (day: 11 | 12): Act => ({
  id: `night${day}`, title: `The night after the ${day}th`, place: 'mina', time: 'night', outfit: 'everyday',
  rite: visit(spot('tent', 'Remember Allah', 'sit'), spot('tent', 'Sleep in Mina', 'sleep')), cues: [on('spot:0', dua('D16'))],
  ...(day === 12 ? { onlyIf: 'staying13th' as const } : {}),
})

export const PLANS: Record<string, StepPlan> = {
  U1: { stepId: 'U1', acts: [
    { id: 'dress', title: 'Get ready', place: 'miqat', time: 'day', outfit: 'everyday', cues: [],
      rite: visit(spot('wash', 'Wash'), spot('clothes', 'Put on ihram clothes')) },
    { id: 'intend', title: 'Enter ihram', place: 'miqat', time: 'day', outfit: 'ihram',
      rite: visit(spot('prayer', 'Make the intention for Umrah', 'stand'), spot('road', 'Say the talbiyah')),
      cues: [on('spot:0', dua('D01')), on('spot:1', dua('D03'))] },
  ] },
  U2: { stepId: 'U2', acts: [
    { id: 'enter', title: 'Enter the mosque', place: 'haram', time: 'day', outfit: 'ihram',
      rite: visit(spot('gate', 'Say the dua for entering'), spot('view', 'Look at the Kaaba')),
      cues: [on('spot:0', dua('D05')), on('spot:1', none('First sight of the Kaaba'))] },
  ] },
  U3: { stepId: 'U3', acts: [
    { id: 'tawaf', title: 'Tawaf', place: 'haram', time: 'day', outfit: 'ihramShoulder', rite: TAWAF, cues: tawafCues },
  ] },
  U4: { stepId: 'U4', acts: [prayTwo('ihram')] },
  U5: { stepId: 'U5', acts: [
    { id: 'zamzam', title: 'Zamzam', place: 'haram', time: 'day', outfit: 'ihram',
      rite: visit(spot('zamzam', 'Drink Zamzam water', 'drink')), cues: [on('spot:0', none('Drinking Zamzam'))] },
  ] },
  U6: { stepId: 'U6', acts: [
    { id: 'sai', title: "Sa'i", place: 'masaa', time: 'day', outfit: 'ihram', rite: SAI, cues: saiCues },
  ] },
  U7: { stepId: 'U7', acts: [
    { id: 'hair', title: 'Hair', place: 'masaa', time: 'day', outfit: 'ihram',
      rite: visit(spot('barber', 'Cut the hair', 'sit')), cues: [on('spot:0', HAIR)] },
  ] },
  H1: { stepId: 'H1', acts: [
    { id: 'dress', title: 'Get ready', place: 'lodging', time: 'day', outfit: 'everyday', cues: [],
      rite: visit(spot('wash', 'Wash'), spot('clothes', 'Put on ihram clothes')) },
    { id: 'intend', title: 'Enter ihram for Hajj', place: 'lodging', time: 'day', outfit: 'ihram',
      rite: visit(spot('prayer', 'Make the intention for Hajj'), spot('road', 'Say the talbiyah')),
      cues: [on('spot:0', dua('D02')), on('spot:1', dua('D03'))] },
    { id: 'mina', title: 'A day and night in Mina', place: 'mina', time: 'day', outfit: 'ihram',
      rite: visit(spot('prayer', 'Pray Dhuhr', 'pray'), spot('prayer', 'Pray Asr', 'pray'), spot('prayer', 'Pray Maghrib', 'pray'),
        spot('prayer', 'Pray Isha', 'pray'), spot('tent', 'Sleep in Mina', 'sleep'), spot('prayer', 'Pray Fajr', 'pray')),
      cues: [on('start', none('Mina on the 8th'))] },
  ] },
  H2: { stepId: 'H2', acts: [
    { id: 'arrive', title: 'Arrive at Arafat', place: 'arafat', time: 'day', outfit: 'ihram',
      rite: visit(spot('boundary', 'Enter Arafat'), spot('prayer', 'Pray Dhuhr and Asr together', 'pray')),
      cues: [on('start', dua('D03'))] },
    { id: 'stand', title: 'Stand in dua', place: 'arafat', time: 'day', outfit: 'ihram',
      rite: visit(spot('stand', 'Say the words for this day', 'handsRaised'), spot('stand', 'Make your own dua', 'handsRaised', 2)),
      cues: [on('spot:0', dua('D13')), on('spot:1', none('The rest of the day at Arafat'))] },
    { id: 'sunset', title: 'Until the sun has set', place: 'arafat', time: 'dusk', outfit: 'ihram', cues: [],
      rite: visit(spot('stand', 'Keep making dua', 'handsRaised'), spot('leave', 'Leave after sunset')) },
  ] },
  H3: { stepId: 'H3', acts: [
    { id: 'arrive', title: 'Arrive at Muzdalifah', place: 'muzdalifah', time: 'night', outfit: 'ihram', cues: [],
      rite: visit(spot('prayer', 'Pray Maghrib and Isha together', 'pray')) },
    { id: 'pebbles', title: 'Collect pebbles', place: 'muzdalifah', time: 'night', outfit: 'ihram', cues: [],
      rite: { kind: 'collect', total: 7 } },
    { id: 'rest', title: 'Rest', place: 'muzdalifah', time: 'night', outfit: 'ihram', cues: [],
      rite: visit(spot('rest', 'Lie down and rest', 'sleep')) },
    { id: 'dawn', title: 'Dawn', place: 'muzdalifah', time: 'dawn', outfit: 'ihram',
      rite: visit(spot('prayer', 'Pray Fajr', 'pray'), spot('mashar', 'Remember Allah and make dua', 'handsRaised')),
      cues: [on('spot:1', none('Muzdalifah'))] },
  ] },
  H4: { stepId: 'H4', acts: [
    { id: 'aqabah', title: 'Jamrat al-Aqabah', place: 'jamarat', time: 'day', outfit: 'ihram',
      rite: { kind: 'throws', order: [{ pillar: 'aqabah', count: 7, duaAfter: false }] }, cues: [on('unit', dua('D14'))] },
  ] },
  H5: { stepId: 'H5', acts: [
    { id: 'sacrifice', title: 'The sacrifice', place: 'mina', time: 'day', outfit: 'ihram',
      rite: visit(spot('office', 'Appoint someone for the sacrifice'), ...['food1', 'food2', 'food3'].map((zone) => spot(zone, 'Give a box of food'))),
      cues: [on('spot:0', dua('D15'))] },
  ] },
  H6: { stepId: 'H6', acts: [
    { id: 'hair', title: 'Hair', place: 'mina', time: 'day', outfit: 'ihram',
      rite: visit(spot('barber', 'Cut the hair', 'sit')), cues: [on('spot:0', HAIR)] },
  ] },
  H7: { stepId: 'H7', acts: [
    { id: 'tawaf', title: 'Tawaf al-ifadah', place: 'haram', time: 'day', outfit: 'everyday', rite: TAWAF, cues: tawafCues },
    prayTwo('everyday'),
    { id: 'sai', title: "Sa'i of Hajj", place: 'masaa', time: 'day', outfit: 'everyday', rite: SAI, cues: saiCues },
  ] },
  H8: { stepId: 'H8', acts: [stoneDay(11), minaNight(11), stoneDay(12), minaNight(12), stoneDay(13)] },
  H9: { stepId: 'H9', acts: [
    { id: 'tawaf', title: 'Farewell tawaf', place: 'haram', time: 'dusk', outfit: 'everyday', rite: TAWAF,
      cues: [...tawafCues, on('complete', none('Farewell tawaf'))] },
    { id: 'leave', title: 'Leave the mosque', place: 'haram', time: 'dusk', outfit: 'everyday',
      rite: visit(spot('gate', 'Say the dua for leaving')), cues: [on('spot:0', dua('D06'))] },
  ] },
}

const UMRAH = ['U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7']
export const JOURNEYS: Record<JourneyId, readonly string[]> = {
  umrah: UMRAH,
  // H0 is an explanation, so it has no plan of its own.
  hajj: ['H0', ...UMRAH, 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'H8', 'H9'],
}

/** Shown on the completion screen of both journeys. */
export const RETURN_DUA = 'D17'

export const actsFor = (stepId: string, leaveMinaOn: '12' | '13'): readonly Act[] =>
  (PLANS[stepId]?.acts ?? []).filter((act) => act.onlyIf !== 'staying13th' || leaveMinaOn === '13')
