# Libraries

Every package is pinned to an exact version in `package.json` and `package-lock.json`, and comes from the official npm registry. Nothing is loaded from the internet while the app runs. Checked on 2026-12-23.

| Library | Version | Licence | Why it is here | Sent to players |
|---|---|---|---|---|
| `three` | 0.188.0 | MIT | Draws the 3D world | Yes |
| `@fontsource/scheherazade-new` | 5.3.1 | SIL Open Font License 1.1 | Arabic font with clear vowel marks | Yes |
| `@capacitor/core`, `@capacitor/ios` | 9.2.1 | MIT | Run the game as an iPhone app | In the app only |
| `@capacitor/preferences` | 9.0.3 | MIT | Keeps progress safely on the phone | In the app only |
| `@capacitor/cli` | 9.2.1 | MIT | Fills the Xcode project | No |
| `vite` | 8.4.5 | MIT | Development server and build | No |
| `typescript` | 7.1.2 | Apache-2.0 | Finds mistakes before the app runs | No |
| `@types/three` | 0.188.0 | MIT | Type information for Three.js | No |

Capacitor's command line tool reports usage unless `CAP_TELEMETRY_DISABLED=1` is set. `npm run app` sets it: do the same for any other `cap` command.

The licence texts of the shipped libraries are in `public/licences.txt`, which is part of the built app. The Quran verses follow the text of the Tanzil Project (Creative Commons Attribution 3.0), which asks for its name and a link to tanzil.net: both are under About. There are no downloaded models, pictures or sounds: everything seen is drawn by this project's code.
