# The iPhone app

The app is the same game as the website, with every file inside it. [Capacitor](https://capacitorjs.com) shows it in a web view.

| | Website | iPhone app |
|---|---|---|
| Files | From the server | All inside the app |
| Progress | In the browser | In the phone's settings store, which is not cleared when space is low |
| Visitor count | Yes | Left out. The build check stops if it gets in |
| Text size | The browser's own | Follows the iPhone's setting, up to twice the normal size |
| Zoom and text selection | As in any page | Off |

## Run it in the simulator

```sh
npm ci --ignore-scripts
npm run app
open ios/App/App.xcodeproj
```

Choose an iPhone simulator at the top of the Xcode window and press the play button. No Apple account is needed. After any change to the game, run `npm run app` again.

`npm run app` also switches off the usage reports of Capacitor's command line tool. Set `CAP_TELEMETRY_DISABLED=1` for any other `cap` command.

## On a real iPhone

These belong to Seven Circuits, so another Apple team has to change them first:

- **The app ID** `com.ahmadsiddiqi.sevencircuits`, in `capacitor.config.json` and in Xcode under Signing & Capabilities.
- **The contact address and the two pages**, `EMAIL` and `PAGES` in `src/app-info.ts`.

Then choose your team in Xcode under **Signing & Capabilities**. Xcode writes the team's ID into `project.pbxproj`: look at the change before you commit it.

## Privacy and support pages

The words are in `src/app-info.ts`, once. The app shows them under **About**. `npm run app:pages` makes two web pages from them, in [`docs/pages`](pages/). Both files are online at the address in `PAGES`, from the branch `gh-pages` of this repository. After a change, that branch must be updated too.

## A version for the App Store

`npm run app:store` does the same as `npm run app`, but first opens both pages online and stops if one is missing or older than the text here. Xcode refuses to make a Release version for a real iPhone until that check has passed.

## Not tested

VoiceOver, and heat and smoothness over a longer time on a phone.
