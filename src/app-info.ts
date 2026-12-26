// Privacy and support, for the iPhone app and for its two web pages (`npm run app:pages`). Written once, here.

/** THE ONE SETTING. Where the two pages are online, without a slash at the end.
    If it is empty the app shows no link to them, and Xcode refuses to make a version for the App Store. */
export const PAGES = 'https://ahmadsiddiqi158.github.io/seven-circuits'

export const EMAIL = 'ahmad.siddiqi158@gmail.com'
export const UPDATED = 'December 25, 2026'

export type Part = { heading?: string; text: string[]; list?: string[] }

export const POLICY: Part[] = [
  { text: ['The Seven Circuits app for iPhone collects no information about you. It has no accounts, no advertising and no tracking. It works without the internet, and nothing you do in it is sent to us or to anyone else.'] },
  { heading: 'What stays on your iPhone', text: ['The app saves these on your iPhone, so that you can go on where you stopped:'],
    list: ['the steps you have finished, and your place in the step you are on', 'the pilgrim you chose, your settings and your travel book'] },
  { heading: 'How long it is kept, and how to delete it', text: [
    'It stays on your iPhone until you delete it. We never have a copy, so there is nothing for us to delete.',
    'To delete it and keep the app, open Settings in the app and choose “Clear all progress”. To delete everything, delete the app from your iPhone.',
    'If you back up your iPhone, the backup may hold a copy. You manage that backup in your iPhone’s settings, and Apple’s privacy policy covers it.'] },
  { heading: 'What Apple tells us', text: [
    'You get the app from Apple. Apple gives us totals, such as the number of downloads. If you chose in your iPhone’s settings to share information with app developers, Apple may also give us usage figures and reports of crashes. They do not tell us who you are.'] },
  { heading: 'If you write to us', text: [
    'We then have your email address and what you wrote. We use them only to answer you and to correct the app. We do not share them or add you to a list. We delete your message when it is no longer needed for that, or sooner if you ask.'] },
  { heading: 'Children', text: ['The app is for all ages, and it collects nothing from anyone, children included.'] },
  { heading: 'Changes', text: ['If this policy changes, the new text and its date will be on this page and in the app.'] },
]

export const SUPPORT: Part[] = [
  { heading: 'Did you find a mistake in the religious content?', text: [
    'Please tell us. Say which step or dua it is and what should change, with a source if you have one. A person with knowledge of the rites has not reviewed the content yet, and the app says so.',
    'For a question about your own Umrah or Hajj, ask a scholar you trust. We cannot give rulings.'] },
  { heading: 'I cannot finish a step', text: ['Open Menu and choose “Do this step for me”. It takes you through the same step in words, one part at a time.'] },
  { heading: 'The picture is slow, or my iPhone gets warm', text: ['Open Settings in the app and choose “Lighter” under Graphics.'] },
  { heading: 'The words are too small', text: [
    'The app follows the text size of your iPhone. In the iPhone’s Settings, open Accessibility, then Display & Text Size, then Larger Text. The Arabic can also be made larger in the app’s own Settings.'] },
  { heading: 'The thumb stick is on the wrong side', text: ['Open Settings in the app and choose Left or Right under Thumb stick.'] },
  { heading: 'Where is my progress?', text: [
    'It is saved on your iPhone only. It does not move between devices or from the website, unless you set up a new iPhone from a backup. Deleting the app deletes it.'] },
  { heading: 'What do I need?', text: ['An iPhone with iOS 16 or later. After the download, the app needs no internet.'] },
]
