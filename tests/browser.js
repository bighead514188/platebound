// Production build smoke test. Run after npm run build. Uses independent browser
// processes so each player has a foreground tab, separate storage and WebGL.
import test from 'node:test'
import assert from 'node:assert/strict'
import { access } from 'node:fs/promises'
import { chromium } from 'playwright'
import { runServer } from './ws-client.js'
import { checkHud, enterFromIntro } from './hud.js'

const bread = '.bread .identity'
const noodle = '.noodle .identity'
const dialog = 'dialog#modal[open]'

async function player(t, url, name, errors) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1024, height: 600 } })
  page.setDefaultTimeout(45000)
  const error = (message) => {
    errors.push(`${name} — ${message}`)
    t.diagnostic(errors.at(-1))
  }
  page.on('pageerror', (e) => error(e.stack || e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') error(msg.text())
  })
  page.on('response', (res) => {
    if (res.status() >= 400) error(`${res.status()} ${res.url()}`)
  })
  await page.goto(url)
  await page.locator('#menu').waitFor()
  await page.evaluate(() => document.fonts.ready.then(() => true))
  return page
}

async function identity(page, role, hasText) {
  const locator = page.locator(role).filter({ hasText })
  await locator.waitFor()
  return locator.innerText()
}

async function pressUntil(page, key, check) {
  await page.keyboard.down(key)
  try {
    await check()
  } finally {
    await page.keyboard.up(key)
  }
}

async function checkScene(page, name) {
  await page.locator('#hud').waitFor()
  await page.locator('#menu').waitFor({ state: 'hidden' })
  await page.locator('#cinema').waitFor({ state: 'hidden' })
  await page.locator('#division').waitFor()
  await checkHud(page)
  const pause = await page.locator('#pause').boundingBox()
  const { width, height } = page.viewportSize()
  assert.ok(
    pause && pause.x >= 0 && pause.x + pause.width <= width && pause.y >= 0 && pause.y + pause.height <= height,
    'Pause button is clipped'
  )
  // Sample the composited frame, avoiding the HUD and the centre separator.
  // Reading the WebGL buffer directly after a swap may legitimately give zero.
  const screenshot = await page.screenshot({
    path: process.env.SCREENSHOTS ? `.scratch/qa-${name}.png` : undefined,
  })
  const ranges = await page.evaluate(async (data) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + data
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 96
    canvas.height = 54
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0, 96, 54)
    return [4, 52].map((x) => {
      const pixels = ctx.getImageData(x, 12, 40, 28).data
      const values = []
      for (let i = 0; i < pixels.length; i += 4) {
        values.push((pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3)
      }
      return Math.max(...values) - Math.min(...values)
    })
  }, screenshot.toString('base64'))
  assert.ok(
    ranges.every((range) => range > 30),
    `Blank split viewport in ${name}: ${ranges}`
  )
}

test('production UI • local intro, controls, pause, rewind, room and sync', { timeout: 240000 }, async (t) => {
  await access(new URL('../dist/index.html', import.meta.url))
  const url = (await runServer(t)).replace('ws://', 'http://').replace('/play', '/')
  const errors = []
  const host = await player(t, url, 'host', errors)
  await host.locator('#guide').click()
  await host.locator('#modal table').filter({ hasText: '形变' }).waitFor()
  await host.locator('#done').click()
  await host.locator('#local').click()
  await enterFromIntro(host)
  await checkScene(host, 'local')
  const initial = [await identity(host, bread, '面包'), await identity(host, noodle, '挂面')]
  await pressUntil(host, 'KeyQ', () => identity(host, bread, '折叠'))
  await pressUntil(host, 'KeyL', () => identity(host, noodle, '中段'))
  await checkHud(host)
  await host.keyboard.press('Escape')
  const resume = host.locator(dialog).getByRole('button', { name: /继续冒险/ })
  await resume.click()
  await host.locator(dialog).waitFor({ state: 'hidden' })
  await host.keyboard.press('KeyR')
  await host.waitForFunction(
    ([b, n, labels]) =>
      document.querySelector(b)?.innerText === labels[0] && document.querySelector(n)?.innerText === labels[1],
    [bread, noodle, initial]
  )
  await host.keyboard.press('Escape')
  assert.doesNotMatch(await host.locator(dialog).innerText(), /解开两侧|踩着罐头|卡扣|卡槽|插销/)
  await host.locator('#saves').click()
  await host.locator('#saved').waitFor()
  assert.equal(await host.locator('#saved option').count(), 1)
  await host.locator('#reset').click()
  await host.locator('#pause').click()
  await host.locator('#home').click()
  await host.locator('#menu').waitFor()
  await host.locator('#hud').waitFor({ state: 'hidden' })

  const guest = await player(t, url, 'guest', errors)
  await guest.locator('#settings').click()
  await guest.locator('#quality').selectOption('fast')
  await guest.locator('#done').click()
  await host.locator('#online').click()
  await host.locator('#create').click()
  const room = (await host.locator('#code').innerText()).trim()
  assert.match(room, /^[A-Z2-9]{6}$/)
  await guest.locator('#online').click()
  await guest.locator('#roomId').fill(room)
  await guest.locator('#join').click()
  await Promise.all([checkScene(host, 'host'), checkScene(guest, 'guest')])
  await pressUntil(host, 'KeyQ', () => identity(guest, bread, '折叠'))
  await pressUntil(guest, 'KeyQ', () => identity(host, noodle, '中段'))
  await guest.keyboard.press('Escape')
  await guest.locator(dialog).waitFor()
  await resume.click()
  await guest.locator(dialog).waitFor({ state: 'hidden' })
  assert.deepEqual(errors, [])
})
