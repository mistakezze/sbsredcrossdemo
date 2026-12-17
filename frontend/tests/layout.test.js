import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

test('29a9804, 65e2703, e9ca04f: responsive pages, navigation and archive', async t => {
  const server = await createServer({ server: { host: '127.0.0.1', port: 0, open: false } })
  t.after(() => server.close())
  await server.listen()
  const browser = await chromium.launch({ channel: process.env.TEST_BROWSER || 'msedge' })
  t.after(() => browser.close())
  const baseURL = server.resolvedUrls.local[0]
  const page = await browser.newPage({ baseURL, reducedMotion: 'reduce' })
  await page.addInitScript(() => localStorage.setItem('redcross_current_role', 'guest'))
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(5000)
  await page.route('**/*', route => route.request().url().startsWith(baseURL)
    ? route.continue() : route.abort())
  const visible = selector => page.locator(selector).first().waitFor({ state: 'visible' })
  async function checkWidth() {
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(extra <= 1, page.url() + ': overflow ' + extra)
  }
  for (const width of [320, 375, 450, 584, 767, 768, 960, 1440]) {
    await t.test(width + 'px', async () => {
      await page.setViewportSize({ width, height: 700 })
      await page.goto('/')
      await visible('.cover')
      const poster = await page.locator('.poster').boundingBox()
      const title = await page.locator('.cover h1').boundingBox()
      assert.ok(title.x - poster.x >= 12 && title.x + title.width <= poster.x + poster.width - 12)
      await visible('.bund-scene .quay')
      assert.doesNotMatch(await page.locator('.cover').innerText(), /五站|五处|步行约/)
      const nav = page.locator(width < 768 ? '.mobile-tabbar' : '.pc-nav')
      await nav.waitFor()
      const navY = (await nav.boundingBox()).y
      await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior:'instant' }))
      assert.ok(await page.evaluate(() => window.scrollY > 0))
      assert.equal((await nav.boundingBox()).y, navY)
      const seen = new Set()
      for (const button of await page.locator('.subjects button').all()) {
        await button.click()
        assert.equal(await page.locator('.subjects [aria-pressed=true]').count(), 1)
        await page.waitForFunction(() => {
          const active = document.querySelector('.subjects [aria-pressed=true]')
          const pill = getComputedStyle(active.parentElement, '::before')
          return Math.abs(parseFloat(pill.width) - active.offsetWidth) < 1 &&
            Math.abs(new DOMMatrix(pill.transform).m41 - active.offsetLeft) < 1
        })
        const grid = page.locator('.archive > :is(.records,.chronicle)')
        seen.add(await grid.innerText())
        const rect = await grid.boundingBox()
        const extent = await page.evaluate(() => document.documentElement.clientWidth)
        assert.ok(Math.abs(rect.x * 2 + rect.width - extent) <= 2)
        await checkWidth()
      }
      assert.equal(seen.size, 4)
      await page.locator('.records button').first().click()
      await visible('dialog[open]')
      await page.keyboard.press('Escape')
      await page.getByRole('switch').click()
      for (const [path, selector] of [['/museum','.museum-content'], ['/activities','.act-list'],
        ['/checkins','.checkins'], ['/','.cover']]) {
        await page.goto(path)
        await visible(selector)
        if (path === '/') {
          await page.getByRole('link', { name: '查看地图', exact: true }).click()
          await visible('.pc-side-item')
          assert.equal(page.url(), new URL('/map', baseURL).href)
        }
        await checkWidth()
        if (path === '/museum') {
          for (const hall of await page.locator('.museum-hall-button').all()) {
            await hall.click()
            for (const topic of await page.locator('.museum-topic-button').all()) {
              await topic.click()
              assert.equal(await topic.getAttribute('aria-pressed'), 'true')
              await checkWidth()
            }
          }
        }
      }
      if (width < 768) assert.ok(await page.locator('.pc-side-list').evaluate(el => el.scrollHeight <= el.clientHeight + 1))
      await page.getByRole('tab', {name:'地点探索'}).press('ArrowRight')
      await visible('.route-package-stop')
      assert.equal(await page.locator('.route-package-stop').count(), 5)
      await checkWidth()
      await page.locator('.route-package-stop').first().click()
      await visible('.modal-card')
      assert.ok(await page.locator('.btn-checkin').isDisabled())
      assert.equal(await page.locator('.modal-note-input').count(), 0)
      await page.locator('.modal-close').click()
      await page.getByRole('tab', {name:'AI 规划'}).click()
      await page.getByRole('button', {name:/以红十字医疗/}).click()
      await visible('.pc-history-section')
      await visible('.pc-practical-section')
      await checkWidth()
    })
  }
  await t.test('home motion follows viewport and reduced motion preferences', async () => {
    await page.setViewportSize({ width: 390, height: 640 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    await visible('.bund-scene canvas.playing')
    const last = page.locator('.chronicle article').last()
    assert.equal(await last.evaluate(el => getComputedStyle(el).opacity), '0')
    await last.scrollIntoViewIfNeeded()
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.chronicle article:last-child')).opacity === '1')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.locator('.bund-scene canvas').waitFor({ state: 'hidden' })
    await visible('.bund-scene .ferry')
  })
  await t.test('each shortcut expands into its page and returns to the same card', async () => {
    await page.setViewportSize({ width: 390, height: 800 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    const targets = ['#journey-panel-explore .map-page', '#journey-panel-ai .route-ai-panel', '.act-page', '.checkins']
    async function checkFlight(direction) {
      await page.waitForFunction(expected =>
        document.documentElement.dataset.trip === expected &&
        document.getAnimations().some(a => a.animationName === 'carry'), direction)
      await page.waitForFunction(() => !document.documentElement.dataset.trip)
    }
    for (const [i, target] of targets.entries()) {
      const shortcut = page.locator('.portal a').nth(i)
      const href = await shortcut.getAttribute('href')
      await shortcut.click()
      await checkFlight('open')
      assert.equal(page.url(), new URL(href, baseURL).href)
      await visible(target)
      await page.goBack()
      await checkFlight('back')
      assert.equal(await shortcut.evaluate(el => getComputedStyle(el).opacity), '1')
    }
  })
  assert.deepEqual(errors, [])
})
