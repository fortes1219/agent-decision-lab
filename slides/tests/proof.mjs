import { mkdirSync, readFileSync } from 'node:fs'
import { launch } from './chrome.mjs'
import { serve } from '../scripts/preview.mjs'
const { server, url } = await serve()
const browser = await launch()
try {
  mkdirSync('artifacts', { recursive: true })
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(4500)
  page.on('pageerror', (err) => console.log('error', err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 240))
  })
  await page.goto(url)
  let pictures = ''
  for (let n = 1; n <= 15; n++) {
    await page.goto(url + '#/' + n)
    const slide = page.locator('.talk.p' + n + ':visible').first()
    await slide.waitFor()
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map((img) => img.decode().catch(() => {})))
    })
    await page.waitForTimeout(120)
    const path = 'artifacts/' + n + '.png'
    await page.screenshot({ path, animations: 'disabled' })
    pictures += '<img src="data:image/png;base64,' + readFileSync(path).toString('base64') + '">'
  }
  const sheet = await browser.newPage({ viewport: { width: 1350, height: 1266 } })
  await sheet.setContent(
    '<style>body{margin:0;display:grid;grid-template-columns:repeat(3,1fr)}img{width:100%}@media print{body{display:block}img{display:block;break-after:page}}@page{size:1280px 720px;margin:0}</style>' +
      pictures,
  )
  await sheet.screenshot({ path: 'artifacts/overview.png', fullPage: true })
  await sheet.pdf({ path: 'artifacts/Agent-Decision-Lab.pdf', preferCSSPageSize: true })
} finally {
  await browser.close()
  server.close()
}
