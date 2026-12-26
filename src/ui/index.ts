import '@fontsource/scheherazade-new/arabic-400.css'
import './css/tokens.css'
import './css/base.css'
import './css/screens.css'
import './css/dialogs.css'
import './css/hud.css'
import './css/extras.css'
import './css/watch.css'
import type { SaveV1 } from '../types.ts'
import type { Interface } from './contract.ts'
import { showAbout } from './about.ts'
import { ask } from './ask.ts'
import { showCompletion } from './completion.ts'
import { createHud } from './hud.ts'
import { showBook } from './book.ts'
import { showFilmEnd } from './film-end.ts'
import { guardDoubleTaps } from './guard.ts'
import { showIntro } from './intro.ts'
import { showLearned } from './learned.ts'
import { showMap } from './map.ts'
import { showMenu } from './menu.ts'
import { showPilgrims } from './pilgrims.ts'
import { showSettings } from './settings.ts'
import { showStart } from './start.ts'
import { showMeeting, showSight } from './meeting.ts'
import { showPractice } from './practice.ts'
import { showStory } from './story.ts'
import { createTextHud } from './text-hud.ts'
import { showWatch } from './watch.ts'

// Fetch the Arabic font at once, so the first dua does not change shape.
void document.fonts?.load('38px "Scheherazade New"', 'ا').catch(() => {})

guardDoubleTaps(document)

function applySettings(save: SaveV1): void {
  const { classList } = document.documentElement
  classList.toggle('arabic-large', save.settings.arabicSize === 'large')
  classList.toggle('stick-left', save.settings.stick === 'left')
  classList.toggle('motion-reduced', save.settings.motion === 'reduced')
  classList.toggle('motion-full', save.settings.motion === 'full')
}

export const ui: Interface = {
  showStart, showPilgrims, showMap, showIntro, showLearned, showCompletion, showSettings, showMenu, showAbout,
  ask, showWatch, showStory, showFilmEnd, showMeeting, showSight, showBook, showPractice, createHud, createTextHud, applySettings,
}
