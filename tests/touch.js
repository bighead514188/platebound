// Run after npm run build with node --test tests/touch.js. Exercise the
// production client with native Chromium touch events and no game-state hooks.
import test from 'node:test'
import assert from 'node:assert/strict'
import { access } from 'node:fs/promises'
import { chromium } from 'playwright'
import { runServer } from './ws-client.js'

const portrait = { width: 390, height: 844 }
const landscape = { width: 844, height: 390 }
const pad = (i) => `#touch .pad[data-player="${i}"]`

async function inspectLayout(page, size) {
  await page.waitForFunction(({ width, height }) => innerWidth === width && innerHeight === height, size)
  await page.locator('#touch').waitFor()
  assert.equal(await page.locator('#touch .pad:visible').count(), 2)
  const sticks = []
  for (const i of [0, 1]) {
    for (const action of ['stick', 'jump', 'act', 'skill']) {
      const child = action === 'stick' ? '.stick' : `[data-action="${action}"]`
      const control = page.locator(`${pad(i)} ${child}`)
      await control.waitFor()
      const { inside, reachable, x, y, radius } = await control.evaluate((el) => {
        const box = el.getBoundingClientRect()
        const x = box.left + box.width / 2
        const y = box.top + box.height / 2
        return {
          inside: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight,
          reachable: el.contains(document.elementFromPoint(x, y)),
          x, y, radius: Math.min(box.width, box.height) / 2,
        }
      })
      const label = `${size.width}×${size.height}, player ${i + 1}, ${action}`
      assert.ok(inside, 'Clipped control: ' + label)
      assert.ok(reachable, 'Covered control: ' + label)
      if (action === 'stick') sticks.push({ x, y, radius, id: i + 1 })
    }
  }
  return sticks
}

async function moveTogether(page, cdp, sticks) {
  // The first two objective markers point back only after their respective
  // characters have walked past the latches. This verifies movement through the
  // rendered HUD, not just that the thumbstick received a pointer event.
  const markers = () => [...document.querySelectorAll('#hud .side .tag')].map((tag) => tag.textContent)
  const before = await page.evaluate(markers)
  assert.equal(before.length, 2)
  assert.ok(before.every((text) => text && !text.includes('↶')))
  const touch = (type, distance) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : sticks.map(({ id, x, y, radius }) => ({
        id, x, y: y - radius * distance, force: 1,
      })),
    })
  await touch('touchStart', 0)
  try {
    await touch('touchMove', 0.45)
    await touch('touchMove', 0.95)
    await page.waitForFunction(() => {
      const tags = document.querySelectorAll('#hud .side .tag')
      return tags.length === 2 && [...tags].every((tag) => tag.textContent.includes('↶'))
    })
  } finally {
    await touch('touchEnd')
  }
}

test('phone • portrait two-finger play, release, rotate and use both skills', { timeout: 180000 }, async (t) => {
  await access(new URL('../dist/index.html', import.meta.url))
  const url = (await runServer(t)).replace('ws://', 'http://').replace('/play', '/')
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: portrait, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.setDefaultTimeout(45000)
  await page.goto(url)
  await page.locator('#local').tap()
  await page.locator('#cinema').waitFor()
  await page.locator('#skip').tap()
  await page.locator('#hud').waitFor()
  await page.locator('#location').filter({ hasText: '垃圾桶' }).waitFor()
  const sticks = await inspectLayout(page, portrait)
  await moveTogether(page, cdp, sticks)
  await page.setViewportSize(landscape)
  await inspectLayout(page, landscape)
  for (const i of [0, 1]) await page.locator(`${pad(i)} [data-action="skill"]`).tap()
  await page.waitForFunction(() =>
    document.querySelector('.bread .identity')?.textContent.includes('折叠') &&
    document.querySelector('.noodle .identity')?.textContent.includes('中段')
  )
  assert.deepEqual(errors, [])
})
