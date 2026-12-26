import { defineConfig } from 'vite'

import { PAGE_POLICY } from './server/policy.mjs'
import { PAGES } from './src/app-info.ts'

export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 0, target: 'es2022' },
  server: { host: '127.0.0.1', port: 5180, strictPort: true },
  plugins: [{
    name: 'content-security-policy',
    apply: 'build',
    // Not in development: Vite's own server needs inline code.
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: PAGE_POLICY }, injectTo: 'head-prepend' },
      // Only `npm run app:store` sets this, after it has opened both pages. Xcode looks for it before it makes a version for the App Store.
      ...(process.env.STORE ? [{ tag: 'meta', attrs: { name: 'store-pages', content: PAGES }, injectTo: 'head' as const }] : []),
    ],
  }],
})
