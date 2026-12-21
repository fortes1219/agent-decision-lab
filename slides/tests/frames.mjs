import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { launch } from './chrome.mjs'

const vite = await createServer({
  configFile: false,
  server: { host: 'localhost', port: 0 },
  appType: 'custom',
})
vite.middlewares.use((req, res, next) => {
  if (req.url.startsWith('/?frames')) {
    res.setHeader('Content-Type', 'text/html')
    res.end('<link rel="icon" href="data:,"><div id="stage"></div>')
  } else next()
})
await vite.listen()
const browser = await launch()
try {
  const page = await browser.newPage()
  page.on('console', (msg) => console.log(msg.text().slice(0, 450)))
  await page.goto(vite.resolvedUrls.local[0] + '?frames')
  mkdirSync('public', { recursive: true })
  for (const n of [1, 2, 4, 5, 6]) {
    const result = await page.evaluate(async (n) => {
      const { mount } = await import('/scene/stage.ts')
      const release = mount(document.querySelector('#stage'), n, () => {})
      const canvas = document.querySelector('canvas')
      const url = canvas.toDataURL('image/webp', 0.82)
      release()
      return url
    }, n)
    const bytes = Buffer.from(result.split(',')[1], 'base64')
    if (bytes.length < 10000) throw Error('Empty render')
    writeFileSync('public/frame-' + n + '.webp', bytes)
    console.log(n, bytes.length)
  }
} finally {
  await browser.close()
  await vite.close()
}
