import assert from 'node:assert/strict'

// The tutorial may explain controls. The puzzle solution must stay off the HUD.
export function assertNoPuzzleAnswers(text) {
  assert.doesNotMatch(text, /[↶◀▶]|卡扣|撬动叉子|解开左扣|等搭档|撬开右扣|跳上台阶|卡槽|插销/)
  assert.doesNotMatch(
    text,
    /弹簧楔槽|止逆齿|同步起跳|同时落地|压水辊|双弯接头|只煮两端|先左后右|配重筐|踩住开关/
  )
  assert.doesNotMatch(text, /阀门|水碗|锅铲|配重|摇柄|风箱|安全锁|抽屉|冷气口|只留中段|只煮前端/)
}

export async function checkHud(page) {
  const hud = page.locator('#hud[data-cp="0"]')
  await hud.waitFor()
  await hud.locator('#location').filter({ hasText: '垃圾桶' }).waitFor()
  assert.equal(await hud.locator('.tag, .tip').count(), 0, 'A legacy objective marker or hint is present')
  assertNoPuzzleAnswers(await hud.innerText())
  assert.equal(await hud.locator('.overlook:visible').count(), 0, 'Camera rotation is disabled in the bin')
  const positions = await hud
    .locator('.side')
    .evaluateAll((sides) => sides.map(({ dataset: p }) => [Number(p.x), Number(p.y), Number(p.z)]))
  assert.equal(positions.length, 2)
  for (const pos of positions) assert.ok(pos.every(Number.isFinite), 'Missing character coordinates')
  return positions
}

// Begin observing before the skip input. Slow software rendering may take
// longer than the tutorial itself before Playwright returns from the click.
export async function enterFromIntro(page, touch = false) {
  await page.locator('#cinema').waitFor()
  const lesson = page.locator('#lesson')
  const skip = page.locator('#skip')
  await Promise.all([lesson.waitFor({ state: 'visible' }), touch ? skip.tap() : skip.click()])
  const positions = await checkHud(page)
  assert.match(await lesson.textContent(), /移动.*跳跃/)
  assertNoPuzzleAnswers(await lesson.textContent())
  assert.equal(await page.locator('dialog[open]').count(), 0, 'The welcome panel must not stop play')
  assert.ok(
    await page.locator('#pause').evaluate((button) => {
      const r = button.getBoundingClientRect()
      return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    }),
    'The overlay blocked the pause button'
  )
  // A slow software renderer may take several seconds to commit a frame.
  await lesson.waitFor({ state: 'hidden', timeout: 90000 })
  await checkHud(page)
  return positions
}
