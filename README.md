# Seven Circuits

A 3D game that teaches how Umrah and Hajj are performed, by walking through each step. It is for all ages, on phones and computers, and it needs no account.

**This content has not been reviewed by a scholar.** It is compiled from the Quran and authentic hadith, with sources. It is a learning aid, not a ruling. For questions about your own Umrah or Hajj, ask a scholar you trust.

![A pilgrim in the courtyard of the Sacred Mosque walks towards the Kaaba among other pilgrims. Arrows on the ground show the way to the Black Stone line.](docs/images/play-computer.jpg)

You choose a pilgrim and walk with a group through simple 3D places: the miqat, the Sacred Mosque, Safa and Marwah, Mina, Arafat, Muzdalifah and the Jamarat. At each place you do what a pilgrim does there and learn what is said. Umrah has 7 steps. Hajj has 17: an introduction, the same Umrah, then 9 of its own.

| Walk | Learn the words | Follow the road | Or watch |
|---|---|---|---|
| ![Walking to the edge of the courtyard, with the thumb stick](docs/images/phone-walk.jpg) | ![A dua in Arabic, in Latin letters and in English](docs/images/phone-dua.jpg) | ![The map of Hajj, with finished steps ticked](docs/images/phone-map.jpg) | ![The film at Arafat, with the words of a dua](docs/images/phone-film.jpg) |

- **Words:** each dua is shown in large Arabic with every vowel mark, then in Latin letters, then as an English meaning. "More detail" names the source and says where the four Sunni schools differ.
- **Help:** "Walk with the group" walks for you. "Do this step for me" goes through a step in words, without 3D.
- **Watch:** Umrah (4 min 41 s) and Hajj (5 min 15 s) also play as films in the same 3D world.
- **Extras:** people to meet, places to look closer at, practising the words of a dua, and a travel book. All optional.
- **No sound** in this version. No prophet, companion or angel is shown.

## Contents

[Try it](#try-it) · [How it works](#how-it-works) · [Where things are](#where-things-are) · [The religious text](#the-religious-text) · [Privacy](#privacy) · [Security](#security) · [Tests](#tests) · [The iPhone app](#the-iphone-app) · [Putting the website online](#putting-the-website-online) · [Limits](#limits) · [Licences](#licences)

## Try it

You need [Node](https://nodejs.org) 26 or newer.

```sh
npm ci --ignore-scripts
npm run dev
```

Then open http://127.0.0.1:5180.

| | Computer | Phone |
|---|---|---|
| Walk | WASD or arrow keys, or click the ground | Thumb stick on the right, or tap the ground |
| Do the act | Space, Enter or the button | The button |
| Look around | Drag, or Q and E | Drag on the left side |
| Face forward again | C | Double-tap |
| Map, menu, walk with the group | M, Escape, G | Buttons. On a phone, the map is in the menu |

Left-handed? **Settings**, **Thumb stick**, **Left** swaps the sides.

| Command | What it does |
|---|---|
| `npm test` | Runs all tests |
| `npm run typecheck` | Checks the types |
| `npm run check:build` | Builds the website into `dist/`, then checks its size, outside addresses and leftover test tools |
| `npm run preview` | Serves that build at http://127.0.0.1:5181, with the same server as online |
| `npm run content` | Rebuilds the game's religious text after a change to `docs/content.md` |
| `npm run app` | Builds the iPhone version and copies it into the Xcode project |

## How it works

One codebase makes the website and the iPhone app. The whole game runs on the player's own device: there is no database, no login and no server that plays along.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/architecture-dark.svg">
  <img src="docs/images/architecture-light.svg" alt="One codebase makes a website and an iPhone app. The steps below the picture say the same in words.">
</picture>

The same in words:

1. **This repository** holds the religious text (`docs/content.md`), the game (`src/`) and the privacy and support texts (`src/app-info.ts`).
2. **The website.** Vite builds the game into plain files. They are packed in a container with a small Node server, which runs on Google Cloud Run. The browser gets the files and runs the game. Progress stays in that browser.
3. **The visitor count.** On a first visit the browser sends one random number. The server writes it to its log. After that the browser only remembers that it was counted.
4. **The iPhone app.** The same game is built a second time and placed inside an app with [Capacitor](https://capacitorjs.com). All files are in the app, so it works without the internet. It has no visitor count.
5. **GitHub Pages** holds the app's [privacy policy](https://ahmadsiddiqi158.github.io/seven-circuits/privacy.html) and [support page](https://ahmadsiddiqi158.github.io/seven-circuits/), from the branch `gh-pages`.

### Inside the game

A step is a list of acts, such as "walk to the line, then circle the Kaaba seven times". `src/journey/plans.ts` lists them for every step. For each act:

- the **place** is plain data (where the walls are, where to go) and a 3D model that loads when it is first needed;
- the **rite** decides what counts. For tawaf it adds up the angle walked around the Kaaba, so going back, stepping over the line or walking the wrong way cannot count twice;
- the **controller** connects the two with the words on the screen and with saved progress.

The films use the same places and people. `src/film/shots.ts` lists every shot, one to a line, and a shot always lasts long enough to read its words.

### Technology, and why

| | Why |
|---|---|
| [Three.js](https://threejs.org) | Draws the 3D places in any modern browser. Smaller than a full game engine |
| TypeScript | Finds mistakes before the game runs |
| [Vite](https://vite.dev) | Runs the game during development and builds it |
| Plain HTML and CSS | All menus, duas and buttons, so that text stays sharp, scales and can be read aloud |
| Node, without a framework | The server only sends files and takes the visitor count. It uses no packages |
| Capacitor | Puts the web game inside an iPhone app |
| Node's own test runner | No extra packages for the tests |

Every model, movement, texture and icon is made by code in this repository. No picture, model or sound is downloaded.

## Where things are

| Folder or file | What is in it |
|---|---|
| `docs/content.md` | Every dua and rule with its source. The only place to change religious text |
| `src/journey/` | The acts of every step, the guide's short lines, and the code that runs a step |
| `src/rites/` | What counts as done: circuits, lengths, pebbles, prayers |
| `src/world/` | The eight 3D places. In each, `map.ts` is plain data and `index.ts` draws it |
| `src/characters/`, `src/engine/` | The people, and movement, camera and drawing |
| `src/film/` | The two films |
| `src/ui/` | Screens and buttons. They never use Three.js |
| `src/state/` | Saved progress and the visitor count in the browser |
| `server/` | The website's server |
| `ios/` | The Xcode project |
| `test/` | The tests |
| `scripts/` | Building the text and the pages, checking a build, putting the website online |
| `dev/` | Pages for trying one part alone, such as http://127.0.0.1:5180/dev/film.html |

## The religious text

The game teaches Sunni practice. The main thread is Jabir ibn Abdullah's account of the Prophet's ﷺ farewell Hajj (Sahih Muslim 1218).

1. **One source.** [`docs/content.md`](docs/content.md) has an entry for each dua and step: Arabic, Latin letters, meaning, source, and where the schools differ.
2. **Into the game.** `npm run content` turns it into `src/content/content.json`. The game shows the text from there. The guide's short lines and the film captions are written in the code, and only restate that file.
3. **Checked by tests.** They stop if the two files differ, if a letter has no vowel mark, if a count such as "seven" is wrong, or if a film changes a word of a dua.

How it was checked: each Arabic dua was compared with a published text by script, and the rules were compared with their sources twice by AI tools. That is not a scholar's review. The English meanings are plain paraphrases written for this project. What the four schools say comes mostly from summaries. Everything still in doubt is listed openly in Part 3 of `docs/content.md`.

Found a mistake? Please open an issue with the step or dua, what should change, and a source if you have one.

## Privacy

- **Progress** is kept on the player's device: in the browser, or in the phone's own settings store. It is never sent.
- **The website counts browsers**, each once, with a random number that says nothing about the person. No cookies and no names. Browsers that send "Do Not Track" or "Global Privacy Control" are not counted.
- **Google's own log** records every request to the website, with the internet address, the time and the type of browser. By default it is deleted after 30 days. The game does not use it to count or identify anyone.
- **The iPhone app** collects nothing and makes no network requests.

The count is of browsers, not people: a second device or a private window counts again, and fake visits are possible.

## Security

- The browser may load only the website's own files (a strict Content Security Policy). No other website can show the game inside its own page.
- The server knows a fixed list of files, read once at the start. It accepts one kind of message, a well-formed visit of at most 64 bytes, and refuses one that a browser sends from another website. A script can still send fake visits.
- It takes about one new visit a second (after the first 100), and at most 150,000 requests and 512 MB an hour for each running copy. After that it answers "very busy", which keeps the bill small.
- In the container the server runs without administrator rights, and Node refuses to let it write files, read outside its folder or start other programs.
- On Google Cloud it has its own identity with no permissions.
- Packages have fixed versions and are installed without running their install scripts.

## Tests

`npm test` runs 195 tests in about ten seconds, without a browser. They play every step of both journeys, and check among other things that:

- seven circuits count as seven, whichever way the pilgrim strays;
- nobody can walk through the Kaaba, the Hijr or a wall, in the game or in the films;
- every pebble lands in the basin;
- saved progress survives damage;
- the server refuses broken requests, floods and visits after the closing date.

They do not check how it looks. That was done by hand, in Chrome and the iPhone simulator.

## The iPhone app

You need a Mac with Xcode. It was built with Xcode 27.3, for iOS 16 and later.

```sh
npm ci --ignore-scripts
npm run app
open ios/App/App.xcodeproj
```

Choose an iPhone simulator in Xcode and press the play button. For a real iPhone, see [docs/iphone-app.md](docs/iphone-app.md): the app ID, the contact address and the pages belong to Seven Circuits.

The app is not in the App Store yet.

## Putting the website online

`scripts/deploy.sh` builds the container and puts it on Google Cloud Run. You need Docker, the `gcloud` tool with a sign-in, and a Google Cloud project with billing. **It can cost money.**

```sh
PROJECT=your-google-project CLOSES_AT=2027-06-30T22:00:00Z scripts/deploy.sh
```

- `CLOSES_AT` is required. After that moment every page says that this has ended.
- `REGION` and `SERVICE` can be set too. The script uses at most two running copies, and none when nobody visits.
- `PROJECT=your-google-project npm run visitors` prints how many browsers came in the last 30 days, in total and for each day. Google deletes older lines by default, so note the number in time.

Any other host for plain files can serve `dist/` too. Then there is no visitor count, closing date, traffic limit or protection against being shown inside another website. Take the `countVisit` call out of `src/main.ts` and correct "Counting visitors" in `src/ui/about.ts` first.

## Limits

- **No scholar has reviewed the religious content.**
- The places are simpler and smaller than the real ones, and distances are shorter.
- It teaches one way of doing Hajj, tamattu': Umrah first, then Hajj. It leaves out penalties, special cases and permits.
- English only. No sound.
- It needs WebGL 2. Without it, every step still works in words, and the films become a text to read.
- Not tested: Firefox, a real screen reader, and older iPhones over a longer time.
- On a small or sideways phone the longer duas do not fit on one screen, so the film waits there for a tap.

## Licences

**The code, texts and drawings of this project: all rights reserved**, until the author chooses a licence. The instructions above show how the project works. They are not a permission to publish it, or a changed version.

Work by others that is included, with its licence texts or links in [`public/licences.txt`](public/licences.txt):

| | Licence |
|---|---|
| Quran verses: text of the [Tanzil Project](https://tanzil.net) | Creative Commons Attribution 3.0 |
| Arabic font: Scheherazade New by SIL Global | SIL Open Font License 1.1 |
| Three.js | MIT |
| Capacitor and its Preferences plugin (iPhone app) | MIT |
| Vite and Rolldown (small helpers in the built files) | MIT |

All packages, with versions: [docs/libraries.md](docs/libraries.md).
