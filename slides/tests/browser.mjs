import assert from 'node:assert/strict'
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { cpus, totalmem } from 'node:os'
import { output, pages, serve } from '../scripts/preview.mjs'
import { launch } from './chrome.mjs'

const browser = await launch()
const { server, url } = await serve()
const issues = []
mkdirSync('artifacts', { recursive: true })
const result = {
  browser: browser.version(),
  cpu: cpus()[0].model,
  ramGiB: Math.round(totalmem() / 2 ** 30),
  buildBytes: readdirSync(output, { recursive: true })
    .map((p) => statSync(output + '/' + p))
    .filter((f) => f.isFile())
    .reduce((s, f) => s + f.size, 0),
}
async function open(width, height, mode = 'no-preference') {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: mode })
  page.setDefaultTimeout(5500)
  page.on('pageerror', (err) => issues.push(err.message))
  page.on('request', (req) => {
    if (!req.url().startsWith(url) && /^http/.test(req.url())) issues.push(req.url())
  })
  page.on('response', (res) => {
    if (res.status() >= 400) issues.push(res.status() + ' ' + res.url())
  })
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    window.contexts = new Set()
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      const ctx = get.call(this, type, ...args)
      if (type === 'webgl2' && ctx) {
        window.contexts.add(ctx)
        const ext = ctx.getExtension('WEBGL_debug_renderer_info')
        if (ext) window.gpu = ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      }
      return ctx
    }
  })
  return page
}
const visible = (p, n) =>
  p
    .locator('.p' + n + ':visible')
    .first()
    .waitFor()
async function go(p, n) {
  await p.goto(url + (p.url().includes('?measure') ? '?measure' : '') + '#/' + n)
  await visible(p, n)
}
try {
  const page = await open(1920, 1080)
  // Chrome automation may decompress before Resource Timing (the response
  // then carries x-content-encoding-over-network). Count the bytes sent.
  const sent = []
  server.on('request', (req, res) =>
    res.once('finish', () => {
      sent.push({ name: req.url.split('/').at(-1), bytes: Number(res.getHeader('Content-Length') || 0) })
    }),
  )
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 20,
    downloadThroughput: 2500000,
    uploadThroughput: 1000000,
  })
  await cdp.send('HeapProfiler.enable')
  async function heap() {
    await cdp.send('HeapProfiler.collectGarbage')
    return Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1024)
  }
  await page.goto(url + '?measure')
  await visible(page, 1)
  await page.waitForSelector('.p1 .machine[data-ready]')
  await page.waitForTimeout(350)
  Object.assign(
    result,
    await page.evaluate(() => {
      const marks = Object.fromEntries(
        performance.getEntriesByType('mark').map((e) => [e.name, Math.round(e.startTime)]),
      )
      return {
        gpu: window.gpu,
        marks,
        firstPaint: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime),
        calls: document.querySelector('.machine canvas').dataset.calls,
      }
    }),
  )
  const size = (arr) => arr.reduce((sum, e) => sum + e.bytes, 0)
  result.sceneBytes = size(sent.filter((r) => r.name.startsWith('stage-')))
  result.baseBytes = size(sent) - result.sceneBytes
  result.large = sent.filter((r) => r.bytes > 18000)
  console.log(result)
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: false })
  result.beforeKiB = await heap()
  await page.keyboard.press('ArrowRight')
  await visible(page, 2)
  await page.waitForTimeout(2900)
  const sample = await page.evaluate(() =>
    performance.getEntriesByName('draw-2').map((e) => e.startTime),
  )
  result.frames = sample.length
  result.fps = Math.round(((sample.length - 1) * 1000) / (sample.at(-1) - sample[0]))
  result.staticFallback = !(await page.locator('.p2 .machine canvas').count())
  assert(
    result.baseBytes > 0 &&
      result.baseBytes <= 500000 &&
      result.sceneBytes > 0 &&
      result.sceneBytes <= 2000000 &&
      result.buildBytes <= 10000000,
  )
  assert(result.frames > 0)
  assert(await page.locator('.p2 .reveal:not(.waiting)').isVisible())
  if (!result.staticFallback) {
    await page.locator('.p2 .replay').click()
    await page.waitForSelector('.p2 .waiting')
  }
  await page.keyboard.press('ArrowLeft')
  await visible(page, 1)
  for (let i = 0; i < 4; i++) for (const n of [4, 5, 6, 12, 1]) await go(page, n)
  await page.waitForTimeout(350)
  result.afterKiB = await heap()
  result.contexts = await page.evaluate(() => window.contexts.size)
  assert.equal(result.contexts, 1)
  await go(page, 12)
  if (!result.staticFallback) {
    await page.waitForSelector('.p12 .outlet:visible')
    await page.waitForTimeout(1700)
    const frames = () => page.evaluate(() => performance.getEntriesByName('draw-12').length)
    const entry = await frames()
    assert(entry > 5)
    await page.locator('.p12 .left-exit').click()
    await page.waitForTimeout(1900)
    assert.match(await page.locator('.verdict').innerText(), /查錯/)
    assert((await frames()) > entry + 5)
    await page.screenshot({ path: 'artifacts/quote.png' })
    await page.locator('.p12 .right-exit').click()
    await page.waitForTimeout(2700)
    assert.match(await page.locator('.verdict').innerText(), /答對/)
    await page.screenshot({ path: 'artifacts/ask.png' })
    await page.getByText('再選一次', { exact: false }).first().click()
    await page.getByRole('button', { name: '先追問公司' }).click()
  }
  await go(page, 1)
  if (!result.staticFallback) {
    await page.evaluate(() => [...window.contexts][0].getExtension('WEBGL_lose_context').loseContext())
    await page.waitForSelector('.p1 .machine img:visible')
  }
  await page.close()
  console.log('Navigation', result.fps, result.staticFallback, result.beforeKiB, result.afterKiB)
  for (const [w, h] of [
    [1366, 768],
    [390, 844],
  ]) {
    const p = await open(w, h, 'reduce')
    for (let n = 1; n <= 15; n++) {
      await go(p, n)
      const problem = await p
        .locator('.p' + n + ':visible')
        .first()
        .evaluate(async (slide) => {
          await document.fonts.ready
          const box = slide.getBoundingClientRect()
          const outside = [...slide.querySelectorAll('section *')].filter((el) => {
            const r = el.getBoundingClientRect()
            return (
              r.width &&
              (r.right > box.right + 1 ||
                r.bottom > box.bottom + 1 ||
                r.left < box.left - 1 ||
                r.top < box.top - 1)
            )
          })
          if (
            box.left < -1 ||
            box.top < -1 ||
            box.right > innerWidth + 1 ||
            box.bottom > innerHeight + 1
          )
            return 'canvas'
          return outside.map((el) => el.tagName + ' ' + el.className).join(',')
        })
      assert(!problem, [w, n, problem].join(' '))
      if (n === 8 || n === 1) await p.screenshot({ path: 'artifacts/' + w + '-' + n + '.png' })
    }
    assert.equal(await p.evaluate(() => window.contexts.size), 0)
    await go(p, 8)
    const board = p.locator('.p8 canvas')
    await board.focus()
    await p.keyboard.press('End')
    assert.match(await p.locator('.detail').innerText(), /te-0300/)
    await p.keyboard.press('ArrowLeft')
    assert.match(await p.locator('.detail').innerText(), /te-0299/)
    await p.keyboard.press('Escape')
    await p.getByRole('button', { name: '乙 · 42' }).click()
    assert.match(await p.locator('.board').innerText(), /253/)
    await go(p, 9)
    assert.match(await p.locator('.trade').innerText(), /40.74/)
    await p.locator('.p9 .swap').click()
    await p.getByRole('button', { name: '丙 · 1234' }).click()
    assert.doesNotMatch(await p.locator('.comparison').innerText(), /time_range/)
    await p.reload()
    await visible(p, 9)
    await p.locator('.p9 .swap').click()
    assert.match(await p.locator('.comparison').innerText(), /time_range/)
    await go(p, 12)
    await p.getByRole('button', { name: '直接查行情' }).focus()
    await p.keyboard.press('Enter')
    await p.waitForSelector('.p12 img[src$="/frame-12-quote.webp"]')
    await p.getByRole('button', { name: '先追問公司' }).click()
    await p.waitForSelector('.p12 img[src$="/frame-12-ask.webp"]')
    await p.locator('.p12 a').click()
    await visible(p, 13)
    await go(p, 14)
    await p.locator('.p14 .swap').click()
    assert.match(await p.locator('.train').innerText(), /234/)
    await go(p, 15)
    await p.locator('.p15 a').click()
    await visible(p, 12)
    assert.match(await p.locator('.verdict').innerText(), /資訊就夠/)
    await go(p, 11)
    for (const [i, t] of ['略過', '兩個工具', '第二次成功', '上限就停止'].entries()) {
      await p.locator('.playback button').nth(i).click()
      assert((await p.locator('.story').innerText()).includes(t))
    }
    await p.locator('.playback button').last().click()
    await p.waitForSelector('.events .pending')
    await p.locator('.playback button').last().click()
    await p.goto(url + '#/presenter/8')
    await p
      .getByText(/每顆燈固定對應一題/)
      .first()
      .waitFor()
    await p.close()
    console.log(w, 'all pages, controls and presenter passed')
  }
  const noGL = await open(1366, 768)
  await noGL.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : original.call(this, type, ...args)
    }
  })
  await go(noGL, 6)
  await noGL.waitForTimeout(650)
  assert(await noGL.locator('.p6 .machine img').isVisible())
  assert(await noGL.locator('.p6 .reveal:not(.waiting)').isVisible())
  assert.deepEqual(issues, [])
  console.log('Offline and WebGL fallback passed')
  writeFileSync(pages?'artifacts/pages-measurements.json':'artifacts/measurements.json', JSON.stringify(result, null, 2))
} finally {
  if (issues.length) console.error(issues.slice(0, 4))
  await browser.close()
  server.close()
}
