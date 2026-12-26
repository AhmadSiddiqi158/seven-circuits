import './main.css'
import { startApp } from './app.ts'
import { countVisit, thisBrowser } from './state/visit.ts'

const root = document.getElementById('app')!
if (import.meta.env.MODE === 'app') {                               // the iPhone app: counts nobody, and asks nothing of the internet
  document.documentElement.classList.add('in-app')
  void import('./text-size.ts').then(({ followTextSize }) => followTextSize())
  void import('./state/phone-storage.ts').then(({ phoneStorage }) => phoneStorage()).then((storage) => startApp(root, storage))
} else {
  void startApp(root)
  if (import.meta.env.PROD) void countVisit(thisBrowser())
}
