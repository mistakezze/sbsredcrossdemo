import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { strFromU8, unzipSync } from 'fflate'
import { SIMULATED_REGISTERED_USERS } from '../src/data/demoUsers.js'

test('29a9804, 65e2703, e9ca04f: responsive pages, navigation and archive', async t => {
  // tests 目录里可能同时有别的测试进程创建临时文件；Vite 监听它们会在 Windows 上触发 EBUSY。
  const server = await createServer({
    optimizeDeps: { include: ['qrcode', 'jsqr', 'write-excel-file/browser'] },
    server: { host: '127.0.0.1', port: 0, open: false, watch: { ignored: ['**/tests/**'] } }
  })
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
  await t.test('recommendation check page loads the current demo data and passes all checks', async () => {
    await page.goto('/recommendation-check.html')
    await page.locator('html[data-status]').waitFor({ state: 'attached' })
    const output = await page.locator('#result').innerText()
    assert.equal(await page.title(), 'PASS', output)
    const report = JSON.parse(output)
    assert.ok(report.passed && report.assertions.length > 0)
  })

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
  await t.test('guest access, demo login, isolated check-ins and logout', async () => {
    const account = await browser.newPage({
      baseURL, reducedMotion: 'reduce', viewport: { width: 390, height: 844 }
    })
    account.setDefaultTimeout(5000)
    account.on('pageerror', error => errors.push(error.message))
    await account.goto('/checkins')
    await account.evaluate(() => localStorage.setItem('redcross_checkins',
      JSON.stringify([{ id: 1, locationId: 1, note: 'member only' }])))
    await account.click('.profile-link')
    await account.waitForSelector('.sample')
    const sample = await account.locator('#contacts').innerText()
    const seen = new Set([sample])
    await account.click('.sheet .primary')
    assert.ok(await account.locator('.fields button').isDisabled())
    for (const role of ['注册用户', '志愿者', '企业/地点用户', '管理员']) {
      await account.click('.modes button:last-child')
      await account.locator('.choice').filter({ hasText: role }).click()
      if (role === '管理员') {
        await account.waitForURL('**/admin/places')
        await account.click('.profile-link')
      } else {
        const visits = await account.locator('.totals strong').first().innerText()
        assert.equal(visits, role === '注册用户' ? '1' : '0')
      }
      assert.ok((await account.locator('.identity h2').innerText()).includes(role))
      const contacts = account.locator('#contacts')
      const masked = await contacts.innerText()
      assert.equal(seen.has(masked), false)
      seen.add(masked)
      assert.match(masked, /\*{4}.*@example\.com/s)
      assert.equal(await account.locator('.details dd').count(), 6)
      await account.click('.reveal')
      assert.match(await contacts.innerText(), /\d{3} \d{4} \d{4}.*sh\d{4}@example\.com/s)
      await account.click('.reveal')
      assert.equal(await contacts.innerText(), masked)
      await account.click('.exit')
      await account.waitForSelector('.fields')
    }
    await account.click('.browse')
    await account.waitForURL(baseURL)
    await account.reload()
    await account.click('.profile-link')
    await account.waitForSelector('.sheet .primary')
    assert.equal(await account.locator('#contacts').innerText(), sample)
    await account.close()
  })
  await t.test('profile edits, local avatar, role isolation and reset', async () => {
    const p = await browser.newPage({ baseURL, reducedMotion: 'reduce', viewport: { width: 375, height: 812 } })
    p.setDefaultTimeout(5000)
    p.on('pageerror', error => errors.push(error.message))
    await p.goto('/profile')
    await p.waitForSelector('.sample')
    assert.equal(await p.locator('.edit-profile').count(), 0)
    assert.equal(await p.getByText('参观偏好').count(), 0)
    await p.click('.sheet .primary')
    const login = async role => {
      await p.click('.modes button:last-child')
      await p.locator('.choice').filter({ hasText: role }).click()
      await p.waitForSelector('.edit-profile')
    }
    await login('注册用户')
    const original = await p.locator('.identity h2').innerText()
    await p.click('.edit-profile')
    await p.fill('[name=nickname]', '取消的昵称')
    await p.getByText('取消', { exact: true }).click()
    await p.waitForSelector('dialog', { state: 'detached' })
    assert.equal(await p.locator('.identity h2').innerText(), original)
    await p.click('.edit-profile')
    const save = p.getByRole('button', { name: '保存修改' })
    await p.fill('[name=nickname]', '走读申城')
    await p.fill('[name=phone]', '123')
    await save.click()
    await p.waitForSelector('dialog [role=alert]')
    await p.fill('[name=phone]', '10012345678')
    await p.fill('[name=email]', 'new@example.org')
    await p.selectOption('[aria-label=生日月份]', '2')
    await p.selectOption('[aria-label=生日日期]', '29')
    await p.setInputFiles('input[type=file]', 'src/assets/bund-scene/moon.webp')
    await p.waitForSelector('.preview img')
    await save.click()
    await p.waitForSelector('.profile-link img')
    await p.reload()
    await p.waitForSelector('.portrait img')
    assert.match(await p.locator('.identity h2').innerText(), /走读申城/)
    assert.match(await p.locator('.details').innerText(), /2 月 29 日/)
    assert.match(await p.locator('#contacts').innerText(), /100 \*{4} 5678/)
    await p.click('.reveal')
    assert.match(await p.locator('#contacts').innerText(), /new@example.org/)
    await p.click('.exit')
    await login('志愿者')
    assert.equal(await p.locator('.profile-link img').count(), 0)
    assert.doesNotMatch(await p.locator('.identity h2').innerText(), /走读申城/)
    await p.click('.exit')
    await login('注册用户')
    await p.waitForSelector('.profile-link img')
    await p.click('.edit-profile')
    p.once('dialog', dialog => dialog.accept())
    await p.click('.reset')
    await p.waitForSelector('.notice')
    assert.equal(await p.locator('.identity h2').innerText(), original)
    assert.equal(await p.locator('.profile-link img').count(), 0)
    await p.close()
  })
  await t.test('author profiles follow edits across open reviews, roles and tabs', async () => {
    const context = await browser.newContext({ baseURL, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } })
    await context.route('**/*', route => route.request().url().startsWith(baseURL)
      ? route.continue() : route.abort())
    const [editor, place, activity] = await Promise.all([context.newPage(), context.newPage(), context.newPage()])
    context.setDefaultTimeout(6000)
    context.on('weberror', event => errors.push(event.error().message))
    await editor.goto('/register')
    await editor.click('.modes button:last-child')
    await editor.locator('.choice').filter({ hasText: '志愿者' }).click()
    await editor.waitForSelector('.edit-profile')
    // 旧的演示评价已被迁移清理；按新规则给志愿者补一条本场签到，
    // 才能通过活动详情页写出活动评价，继续验证作者资料的跨页面更新。
    await editor.waitForSelector('.totals')
    await editor.evaluate(() => {
      const key = 'redcross_activity_state_v2'
      const data = JSON.parse(localStorage.getItem(key))
      const event = data.activities.find(activity => activity.id === 2005)
      const row = data.enrollments.find(item => item.activityId === 2005 && item.roleKey === 'volunteer')
      row.checkedInAt = event.endTime - 3600000
      row.checkInMethod = 'manual'
      row.checkedInBy = 'venue'
      localStorage.setItem(key, JSON.stringify(data))
    })
    await place.goto('/map?view=route')
    await place.locator('.route-package-stop').first().click()
    await place.locator('.review-form .star').last().click()
    await place.fill('.review-textarea', '旧评论的内容应当保留')
    await place.click('.review-submit')
    await place.waitForSelector('.review-user')
    await activity.goto('/activities')
    await activity.locator('.act-card').filter({ hasText: '无偿献血公益行动' }).click()
    await activity.waitForSelector('.review-user')
    await activity.locator('.review-form').waitFor({ state: 'visible' })
    await activity.locator('.review-form .star').last().click()
    await activity.fill('.review-textarea', '献血流程顺畅，志愿者服务贴心。')
    await activity.click('.review-submit')
    await activity.waitForSelector('.review-mine-tip')
    await editor.click('.edit-profile')
    await editor.fill('[name=nickname]', '梧桐漫步')
    await editor.setInputFiles('input[type=file]', 'src/assets/bund-scene/moon.webp')
    await editor.waitForSelector('.preview img')
    await editor.getByRole('button', { name: '保存修改' }).click()
    const photo = await editor.locator('.profile-link img').getAttribute('src')
    for (const tab of [place, activity]) {
      const head = tab.locator('.review-item-head').filter({ hasText: '梧桐漫步' })
      assert.equal(await head.locator('.review-avatar img').getAttribute('src'), photo)
      assert.equal(await tab.locator('.mine-avatar img').getAttribute('src'), photo)
    }
    assert.equal(await place.locator('.review-content').first().innerText(), '旧评论的内容应当保留')
    assert.equal(await activity.locator('.review-avatar img').count(), 1)
    await editor.click('.exit')
    await editor.click('.modes button:last-child')
    await editor.locator('.choice').filter({ hasText: '管理员' }).click()
    await editor.waitForURL('**/admin/places')
    await editor.goto('/admin/reviews')
    const authors = editor.locator('.review-author').filter({ hasText: '梧桐漫步' })
    assert.equal(await authors.first().locator('img').getAttribute('src'), photo)
    assert.ok(await authors.count() >= 2)
    await editor.goto('/profile')
    await editor.click('.exit')
    await editor.click('.browse')
    await editor.waitForURL(baseURL)
    await editor.goto('/map?view=route')
    await editor.locator('.route-package-stop').first().click()
    await editor.waitForSelector('.review-avatar img')
    assert.equal(await editor.locator('.review-user').first().innerText(), '梧桐漫步')
    await context.close()
  })
  await t.test('profile counters manage only my visits, registrations and both review types', async () => {
    const p = await browser.newPage({ baseURL, reducedMotion: 'reduce', viewport: { width: 375, height: 812 } })
    p.setDefaultTimeout(5000)
    p.on('pageerror', error => errors.push(error.message))
    await p.goto('/register')
    await p.evaluate(() => localStorage.setItem('redcross_checkins', JSON.stringify([
      { id: 2, locationId: 101, locationName: '测试地点', timestamp: Date.now(), note: '原有笔记' }
    ])))
    await p.click('.modes button:last-child')
    await p.locator('.choice').first().click()
    await p.waitForSelector('.totals')
    // 按新规则，活动评价需要“已结束 + 已报名 + 已签到”。追加一条专属的已签到报名，
    // 让个人中心继续同时覆盖地点评价与活动评价的编辑、删除和计数。
    await p.evaluate(() => {
      const key = 'redcross_activity_state_v2'
      const data = JSON.parse(localStorage.getItem(key))
      const end = Date.now() - 2 * 86400000
      data.activities.push({
        id: 990201, title: '个人中心评价测试活动', type: 'training', venue: '上海市红十字会 · 测试教室',
        desc: '个人中心评价覆盖。', highlights: [], startTime: end - 3 * 3600000, endTime: end,
        capacity: 20, organizerRole: 'venue', organizerName: '企业/地点用户', reviewStatus: 'approved',
        reviewNote: '测试活动审核通过', reviewedAt: end - 86400000, reviewedBy: '管理员',
        createdAt: end - 5 * 86400000
      })
      data.enrollments.push({
        id: 990202, activityId: 990201, roleKey: 'member', userName: '签到测试用户',
        fullName: '个人中心报名人', phone: '10000000041', emergencyContact: '测试家属',
        emergencyPhone: '10000000042', notes: '个人中心测试', consentedAt: end - 86400000,
        timestamp: end - 86400000, checkedInAt: end - 1800000, checkInMethod: 'manual', checkedInBy: 'venue'
      })
      localStorage.setItem(key, JSON.stringify(data))
    })
    await p.reload()
    await p.waitForSelector('.totals')
    await p.evaluate(async () => {
      const url = new URL('/src/stores/activityStore.js', location.origin).href
      const store = (await import(url)).useActivityStore()
      store.addReview(990201, { roleKey: 'member', rating: 5, content: '活动评价原内容' })
    })
    await p.reload()
    await p.waitForSelector('.totals')
    const totals = p.locator('.totals button')
    const panel = p.locator('dialog.records')
    const edit = () => panel.locator('.edit').first().click()
    const confirm = () => panel.locator('.confirm').click()
    const close = () => panel.locator('.close').click()
    const remove = async () => {
      await panel.locator('.remove').first().click()
      await confirm()
    }
    await totals.first().click()
    await edit()
    await panel.locator('textarea').fill('更新后的笔记')
    await confirm()
    await panel.getByText('更新后的笔记').waitFor()
    await panel.locator('.remove').click()
    await p.keyboard.press('Escape')
    await panel.getByText('更新后的笔记').waitFor()
    await close()
    await totals.nth(1).click()
    await edit()
    await panel.getByLabel('真实姓名').fill('演示用户')
    await panel.getByLabel('手机号码').fill('10012345678')
    await confirm()
    const editedSignup = panel.locator('article').filter({ hasText: '演示用户' })
    await editedSignup.locator('summary').click()
    await editedSignup.getByText(/100 \*{4} 5678/).waitFor()
    await close()
    await totals.last().click()
    for (const type of ['地点', '活动']) {
      await panel.locator('.filters button').filter({ hasText: type }).click()
      await edit()
      await panel.locator('.rating .star').nth(1).click()
      await panel.locator('textarea').fill(type + '修改评价')
      await confirm()
      await panel.getByText(type + '修改评价').waitFor()
    }
    await p.reload()
    await totals.last().click()
    for (const type of ['地点', '活动']) {
      const row = panel.locator('article').filter({ hasText: type + '修改评价' })
      assert.equal(await row.locator('.star-value').innerText(), '2.0')
      await row.locator('.remove').click()
      await confirm()
    }
    await close()
    await totals.first().click()
    await panel.getByText('更新后的笔记').waitFor()
    await remove()
    await panel.locator('.empty').waitFor()
    await close()
    await totals.nth(1).click()
    const remainingSignup = panel.locator('article').filter({ hasText: '演示用户' })
    await remainingSignup.locator('summary').click()
    await remainingSignup.getByText(/演示用户/).waitFor()
    await remove()
    // 另一场未签到的报名仍可取消，已签到的报名受保护。
    assert.equal(await panel.locator('article').count(), 2)
    assert.equal(await panel.locator('.remove').count(), 1)
    await remove()
    await panel.locator('article').filter({ hasText: '个人中心报名人' }).waitFor()
    assert.equal(await panel.locator('article').count(), 1)
    assert.equal(await panel.locator('.remove').count(), 0)
    await close()
    assert.deepEqual(await totals.locator('strong').allTextContents(), ['0','1','1'])
    await p.click('.exit')
    await p.click('.modes button:last-child')
    await p.locator('.choice').filter({ hasText: '志愿者' }).click()
    await totals.nth(1).click()
    await panel.getByText('删除报名记录', { exact: true }).waitFor()
    assert.deepEqual(await totals.locator('strong').allTextContents(), ['0','2','2'])
    await p.close()
  })
  await t.test('new enrollments copy current profile contacts without sharing edits', async () => {
    const p = await browser.newPage({ baseURL, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } })
    p.setDefaultTimeout(5000)
    p.on('pageerror', error => errors.push(error.message))
    await p.goto('/register')
    await p.click('.modes button:last-child')
    await p.locator('.choice').first().click()
    await p.click('.edit-profile')
    await p.fill('[name=name]', '演示同学')
    await p.fill('[name=phone]', '100 2345 6789')
    await p.click('.contact-defaults summary')
    await p.fill('[name=emergencyContact]', '演示亲友')
    await p.fill('[name=emergencyPhone]', '10012345678')
    await p.click('dialog [type=submit]')
    await p.waitForSelector('.notice')

    const openForm = async title => {
      await p.goto('/activities')
      await p.locator('.act-card').filter({ hasText: title }).click()
      await p.getByRole('button', { name: '立即报名' }).click()
      await p.waitForSelector('.enroll-panel')
    }
    const inputs = p.locator('.enroll-grid input')
    const values = () => inputs.evaluateAll(fields => fields.map(field => field.value))
    const defaults = ['演示同学', '10023456789', '演示亲友', '10012345678']
    await openForm('红十字应急救援演练开放日')
    assert.deepEqual(await values(), defaults)
    await inputs.first().fill('临时姓名')
    await p.fill('.enroll-panel textarea', '仅本场活动')
    await p.click('.contact-hint button')
    assert.deepEqual(await values(), defaults)
    assert.equal(await p.inputValue('.enroll-panel textarea'), '仅本场活动')
    await inputs.first().fill('本次参与人')
    await inputs.nth(1).fill('10099998888')
    await inputs.nth(2).fill('本次联系人')
    assert.ok(await p.locator('.consent-check input').isDisabled())
    await p.locator('.consent-body').evaluate(el => { el.scrollTop = el.scrollHeight })
    await p.check('.consent-check input')
    await p.getByRole('button', { name: '提交报名' }).click()
    await p.waitForSelector('.btn-enroll.joined')
    await openForm('社区急救员认证培训班（周末班）')
    assert.deepEqual(await values(), defaults)
    assert.equal(await p.inputValue('.enroll-panel textarea'), '')
    assert.equal(await p.isChecked('.consent-check input'), false)

    await p.goto('/profile')
    await p.click('.edit-profile')
    assert.equal(await p.inputValue('[name=name]'), '演示同学')
    await p.fill('[name=name]', '新的资料')
    await p.click('dialog [type=submit]')
    await p.waitForSelector('.notice')
    await p.locator('.totals button').nth(1).click()
    await p.locator('dialog article').filter({ hasText: '红十字应急救援演练开放日' }).locator('.edit').click()
    assert.equal(await p.getByLabel('真实姓名').inputValue(), '本次参与人')
    assert.equal(await p.getByLabel('手机号码').inputValue(), '10099998888')
    assert.equal(await p.getByLabel('紧急联系人').inputValue(), '本次联系人')
    await p.click('.contact-hint button')
    assert.equal(await p.getByLabel('真实姓名').inputValue(), '新的资料')
    assert.equal(await p.getByLabel('参与备注').inputValue(), '仅本场活动')
    await p.close()
  })
  await t.test('activity roster shows submitted details, supports search and exports only the selected activity', async () => {
    const p = await browser.newPage({ baseURL, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } })
    p.setDefaultTimeout(6000)
    p.on('pageerror', error => errors.push(error.message))
    const login = async role => {
      await p.goto('/register')
      await p.click('.modes button:last-child')
      await p.locator('.choice').filter({ hasText: role }).click()
      await p.waitForURL(role === '管理员' ? '**/admin/places' : '**/profile')
    }
    const title = '造血干细胞捐献科普讲座'
    const own = p.locator('.act-card').filter({ hasText: title })
    await login('志愿者')
    await p.goto('/activities')
    await own.waitFor()
    assert.equal(await p.locator('.roster-trigger').count(), 0)
    await own.click()
    await p.getByRole('button', {name:'立即报名'}).click()
    const fields = p.locator('.enroll-grid input')
    for (const [i, value] of ['报名示例', '10076543210', '示例亲属', '02100001234'].entries()) {
      await fields.nth(i).fill(value)
    }
    await p.fill('.enroll-panel textarea', '=1+2 & 备注')
    await p.locator('.consent-body').evaluate(el => { el.scrollTop = el.scrollHeight })
    await p.check('.consent-check input')
    await p.getByRole('button', { name: '提交报名' }).click()
    await p.waitForSelector('.btn-enroll.joined')
    await login('企业/地点用户')
    await p.goto('/activities')
    await own.waitFor()
    assert.equal(await p.locator('.act-card').filter({hasText:'救援演练开放日'}).locator('.roster-trigger').count(), 0)
    await own.locator('.roster-trigger').click()
    const panel = p.locator('dialog.roster')
    await panel.waitFor()
    assert.equal(await panel.locator('details').count(), 54)
    await panel.locator('input').fill('765432')
    await panel.locator('summary').click()
    const data = await panel.locator('dl').innerText()
    for (const value of ['报名示例', '10076543210', '示例亲属', '02100001234', '=1+2 & 备注']) assert.ok(data.includes(value))
    const downloaded = p.waitForEvent('download')
    await panel.locator('.export').click()
    const file = await downloaded
    assert.equal(file.suggestedFilename(), title + '_报名名单_筛选结果.xlsx')
    assert.equal(await file.failure(), null)
    await panel.locator('.close').click()
    await login('管理员')
    await p.goto('/admin/activities')
    await p.locator('.activity-admin-card').filter({hasText:title}).locator('.roster-trigger').click()
    await panel.waitFor()
    assert.equal(await panel.locator('details').count(), 54)
    await panel.locator('.close').click()
    await p.locator('.activity-admin-card').filter({hasText:'救援演练开放日'}).locator('.roster-trigger').click()
    await panel.locator('summary').first().waitFor()
    assert.equal(await panel.locator('details').count(), 41)
    await panel.locator('input').fill('不存在的报名记录')
    await panel.locator('.empty').waitFor()
    assert.ok(await panel.locator('.export').isDisabled())
    await p.close()
  })
  assert.deepEqual(errors, [])
})

// ---------------------------------------------------------------------------
// 活动签到：以下用例只操作各自独立的 browser context / localStorage。
// 活动与报名均为测试内构造，不依赖真实日期，不会写到任何真实用户的数据。
// ---------------------------------------------------------------------------

const attendanceKey = 'redcross_activity_state_v2'
const attendanceTitles = {
  ongoing: '活动签到测试·进行中场',
  adminOwned: '活动签到测试·管理员发布场',
  upcoming: '活动签到测试·即将开始场',
  ended: '活动签到测试·已结束场',
  pending: '活动签到测试·待审核场',
  legacy: '活动签到测试·旧数据兼容场'
}
const attendanceIds = {
  ongoing: 990101,
  adminOwned: 990102,
  upcoming: 990103,
  ended: 990104,
  pending: 990105,
  legacy: 990106
}

function attendanceActivity(id, title, now, overrides = {}) {
  return {
    id,
    title,
    type: 'training',
    venue: '上海市红十字会 · 签到测试教室',
    desc: '仅用于本地签到端到端测试的已审批活动。',
    highlights: ['二维码签到', '手动签到'],
    startTime: now - 3600000,
    endTime: now + 3600000,
    capacity: 30,
    organizerRole: 'venue',
    organizerName: '企业/地点用户',
    reviewStatus: 'approved',
    reviewNote: '签到测试活动审核通过',
    reviewedAt: now - 7200000,
    reviewedBy: '管理员',
    createdAt: now - 172800000,
    ...overrides
  }
}

function attendanceEnrollment(id, activityId, roleKey, fullName, phone, now, overrides = {}) {
  return {
    id,
    activityId,
    roleKey,
    userName: fullName,
    fullName,
    phone,
    emergencyContact: fullName + '家属',
    emergencyPhone: '10000000088',
    notes: '签到端到端测试报名',
    consentedAt: now - 86400000,
    timestamp: now - 86400000,
    ...overrides
  }
}

// xlsx 是 zip 包；解出所有 XML 文本即可断言导出的列名和值，不依赖额外的表格读取库。
function attendanceWorkbookText(buffer) {
  const files = unzipSync(new Uint8Array(buffer))
  return Object.values(files).map(bytes => strFromU8(bytes)).join('\n')
}

test('activity attendance: QR tickets, manual check-in and review eligibility end to end', async t => {
  const server = await createServer({
    optimizeDeps: { include: ['qrcode', 'jsqr', 'write-excel-file/browser'] },
    server: { host: '127.0.0.1', port: 0, open: false, watch: { ignored: ['**/tests/**'] } }
  })
  t.after(() => server.close())
  await server.listen()
  const browser = await chromium.launch({ channel: process.env.TEST_BROWSER || 'msedge' })
  t.after(() => browser.close())
  const baseURL = server.resolvedUrls.local[0]
  const now = Date.now()
  const tempDir = await mkdtemp(path.join(tmpdir(), 'redcross-attendance-'))
  t.after(() => rm(tempDir, { recursive: true, force: true }))
  const pageErrors = []
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms))

  // 每个子用例新建独立 context：独立的 localStorage、cookie 与测试时钟。
  const newSession = async (subtest, {
    viewport = { width: 390, height: 844 },
    deviceScaleFactor = 2
  } = {}) => {
    const context = await browser.newContext({ baseURL, reducedMotion: 'reduce', viewport, deviceScaleFactor })
    subtest.after(() => context.close())
    await context.route('**/*', route => route.request().url().startsWith(baseURL)
      ? route.continue() : route.abort())
    await context.clock.install({ time: now })
    context.on('weberror', event => pageErrors.push(event.error().message))
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    await page.goto('/activities')
    await page.locator('.act-list').waitFor()
    return { context, page }
  }

  const addFixture = async (page, activities, enrollments) => {
    await page.evaluate(({ activities, enrollments, key }) => {
      const data = JSON.parse(localStorage.getItem(key))
      data.activities.unshift(...activities)
      data.enrollments.push(...enrollments)
      localStorage.setItem(key, JSON.stringify(data))
    }, { activities, enrollments, key: attendanceKey })
    await page.reload()
    await page.locator('.act-list').waitFor()
  }

  const stateOf = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), attendanceKey)
  const rowOf = async (page, id) => (await stateOf(page)).enrollments.find(row => row.id === id)

  const loginAs = async (page, role) => {
    // 管理员不能直接打开 /register（路由会把他送回工作台），先从个人页退出。
    await page.goto('/profile')
    await page.locator('.details').waitFor()
    if (await page.locator('.exit').count()) {
      await page.locator('.exit').first().click()
      await page.waitForURL('**/register')
    } else {
      await page.goto('/register')
    }
    await page.locator('.modes button').last().click()
    await page.locator('.choice').filter({ hasText: role }).first().click()
    await page.waitForURL(role === '管理员' ? '**/admin/places' : '**/profile')
  }

  // 通过应用同一份 Vite 模块调用 store 契约，而不是重新实现业务规则。
  const storeCall = (page, method, ...args) => page.evaluate(async ({ method, args }) => {
    const url = new URL('/src/stores/activityStore.js', location.origin).href
    const store = (await import(url)).useActivityStore()
    return store[method](...args)
  }, { method, args })

  const myEnrollments = page => page.evaluate(async () => {
    const url = new URL('/src/stores/activityStore.js', location.origin).href
    const store = (await import(url)).useActivityStore()
    return JSON.parse(JSON.stringify(store.enrollments.value))
  })

  const openActivity = async (page, title) => {
    await page.goto('/activities')
    const card = page.locator('.act-card').filter({ hasText: title }).first()
    await card.locator('.act-card-body').click()
    const modal = page.locator('.act-modal')
    await modal.waitFor()
    return modal
  }

  const openPublisherRoster = async (page, title) => {
    await page.goto('/activities')
    const card = page.locator('.act-card').filter({ hasText: title }).first()
    await card.locator('.roster-trigger').click()
    const roster = page.locator('dialog.roster')
    await roster.waitFor()
    return roster
  }

  const openAdminRoster = async (page, title) => {
    await page.goto('/admin/activities')
    await page.locator('.admin-review-filters .admin-filter-btn').filter({ hasText: '全部' }).click()
    const card = page.locator('.activity-admin-card').filter({ hasText: title }).first()
    await card.locator('.roster-trigger').click()
    const roster = page.locator('dialog.roster')
    await roster.waitFor()
    return roster
  }

  const waitForCount = async (roster, expected) => {
    const count = roster.getByTestId('attendance-count')
    await count.waitFor()
    let seen = NaN
    for (let attempt = 0; attempt < 180; attempt++) {
      const text = await count.innerText()
      seen = Number(text.match(/\d+/)?.[0])
      if (seen === expected) return
      await pause(50)
    }
    assert.equal(seen, expected, '签到数应为 ' + expected)
  }

  const revealManualButton = async (roster, fullName) => {
    const row = roster.locator('details').filter({ hasText: fullName }).first()
    await row.waitFor()
    let button = row.getByTestId('manual-checkin').first()
    try {
      await button.waitFor({ state: 'visible', timeout: 1500 })
    } catch {
      await row.locator('summary').first().click()
      button = row.getByTestId('manual-checkin').first()
      await button.waitFor({ state: 'visible' })
    }
    return button
  }

  const manualCheckIn = async (roster, fullName) => {
    const button = await revealManualButton(roster, fullName)
    await button.click()
  }

  // 状态不允许签到时，UI 可以隐藏或禁用按钮，也可以在点击后提示失败；
  // 三种做法都接受，但必须保证签到数不变。
  const tryManualCheckIn = async (page, roster, fullName) => {
    const row = roster.locator('details').filter({ hasText: fullName }).first()
    if (!(await row.count())) return false
    let button = row.getByTestId('manual-checkin').first()
    if (!(await button.count())) return false
    if (!(await button.isVisible())) {
      await row.locator('summary').first().click().catch(() => {})
      if (!(await button.isVisible())) return false
    }
    if (!(await button.isEnabled())) return false
    await button.click()
    await pause(300)
    return true
  }

  const scanTicketImage = async (page, roster, file) => {
    if (!(await roster.getByTestId('scan-image').count())) {
      await roster.getByTestId('scan-ticket').first().click()
    }
    const input = roster.getByTestId('scan-image').first()
    await input.waitFor({ state: 'attached' })
    await input.setInputFiles(file)
  }

  const captureTicket = async (page, modal, file) => {
    await modal.getByTestId('show-ticket').first().click()
    const ticket = page.locator('dialog.attendance-ticket')
    await ticket.waitFor()
    const qr = ticket.getByTestId('ticket-qr')
    await qr.waitFor({ state: 'visible' })
    await page.waitForFunction(() => {
      const img = document.querySelector('dialog.attendance-ticket [data-testid="ticket-qr"]')
      return !!img && img.complete && img.naturalWidth > 0
    })
    await writeFile(file, await qr.screenshot())
    return ticket
  }

  const assertOpaqueTicket = (raw, row) => {
    assert.equal(typeof raw, 'string')
    assert.ok(raw.length >= 8, '报名凭证应为非空字符串')
    let decoded = raw
    try { decoded = decodeURIComponent(raw) } catch { /* 凭证不一定是 URI 编码 */ }
    const text = raw + '\n' + decoded
    for (const secret of [row.fullName, row.phone, row.emergencyContact, row.emergencyPhone]) {
      if (secret) assert.equal(text.includes(secret), false, '签到凭证不应包含敏感信息：' + secret)
    }
  }

  const assertFitsViewport = async (page, label) => {
    const extra = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(extra <= 1, label + ': horizontal overflow ' + extra + 'px')
  }

  await t.test('管理员从导航直接签到，支持连续扫码、手动签到和多场切换', async st => {
    const { page } = await newSession(st, { viewport: { width: 320, height: 780 } })
    await loginAs(page, '注册用户')
    await page.goto('/admin/attendance')
    await page.waitForURL(baseURL)
    const file = path.join(tempDir, 'direct-ticket.png')
    await captureTicket(page, await openActivity(page, '模拟签到测试'), file)
    await loginAs(page, '管理员')
    await page.locator('nav a[href="/admin/attendance"]').click()
    const roster = page.locator('section.roster.embedded')
    await waitForCount(roster, 0)
    await assertFitsViewport(page, '签到页')
    assert.equal(await roster.getByTestId('manual-checkin').count(), 2)
    await scanTicketImage(page, roster, file)
    await waitForCount(roster, 1)
    await roster.getByText(/可以继续扫描/).waitFor()
    await roster.getByTestId('undo-checkin').click()
    const prompt = roster.locator('.undo-dialog')
    await prompt.getByText(/模拟签到测试/).waitFor()
    assert.equal(await roster.getByTestId('scan-image').count(), 0)
    await prompt.getByText('取消', { exact:true }).click()
    await waitForCount(roster, 1)
    await roster.getByTestId('undo-checkin').click()
    await prompt.getByText('确认撤销').click()
    await waitForCount(roster, 0)
    await page.reload()
    await waitForCount(roster, 0)
    await scanTicketImage(page, roster, file)
    await waitForCount(roster, 1)
    await roster.getByTestId('scan-ticket').click()
    await roster.getByTestId('manual-checkin').click()
    await waitForCount(roster, 2)
    const extra = attendanceActivity(attendanceIds.ongoing, attendanceTitles.ongoing, now)
    await page.evaluate(({ key, extra }) => {
      const data = JSON.parse(localStorage.getItem(key))
      data.activities.unshift(extra)
      localStorage.setItem(key, JSON.stringify(data))
    }, { key: attendanceKey, extra })
    await page.reload()
    await page.getByRole('combobox').selectOption(String(extra.id))
    await roster.getByText(extra.title).waitFor()
    await waitForCount(roster, 0)
    await assertFitsViewport(page, '多场签到')
  })

  await t.test('发布者签到页仅显示本人场次，支持扫码和手动签到，其他用户无法进入', async st => {
    const { page } = await newSession(st, { viewport: { width: 320, height: 780 } })
    const own = attendanceActivity(attendanceIds.ongoing, attendanceTitles.ongoing, now)
    const other = attendanceActivity(attendanceIds.adminOwned, attendanceTitles.adminOwned, now,
      { organizerRole: 'admin', organizerName: '管理员' })
    const member = attendanceEnrollment(991001, own.id, 'member', '扫码报名人', '10000000001', now)
    const volunteer = attendanceEnrollment(991002, own.id, 'volunteer', '手动报名人', '10000000002', now)
    const foreign = attendanceEnrollment(991003, other.id, 'member', '其他场次报名人', '10000000003', now)
    await addFixture(page, [own, other], [member, volunteer, foreign])
    const entry = page.locator('nav a[href="/attendance"]')
    assert.equal(await entry.count(), 0)
    await loginAs(page, '注册用户')
    assert.equal(await entry.count(), 0)
    await page.goto('/attendance')
    await page.waitForURL('**/map')
    const ticket = path.join(tempDir, 'publisher-ticket.png')
    await captureTicket(page, await openActivity(page, own.title), ticket)
    await loginAs(page, '企业/地点用户')
    await page.locator('.shortcuts a[href="/attendance"]').waitFor()
    await entry.click()
    const roster = page.locator('section.roster.embedded')
    await roster.waitFor()
    const selector = page.getByRole('combobox')
    const options = await selector.locator('option').allTextContents()
    assert.ok(options.some(text => text.includes(own.title)))
    assert.ok(!options.some(text => text.includes(other.title)))
    await selector.selectOption(String(own.id))
    await assertFitsViewport(page, '发布者签到')
    await waitForCount(roster, 0)
    await scanTicketImage(page, roster, ticket)
    await waitForCount(roster, 1)
    await roster.getByTestId('scan-ticket').click()
    await manualCheckIn(roster, volunteer.fullName)
    await waitForCount(roster, 2)
    assert.equal((await rowOf(page, member.id)).checkInMethod, 'qr')
    assert.equal((await rowOf(page, volunteer.id)).checkInMethod, 'manual')
    await roster.locator('details').filter({ hasText:volunteer.fullName }).getByTestId('undo-checkin').click()
    await roster.locator('.undo-dialog').getByText(volunteer.fullName).waitFor()
    await roster.locator('.undo-confirm').click()
    await waitForCount(roster, 1)
    assert.equal((await rowOf(page, volunteer.id)).checkedInAt, null)
    assert.equal((await rowOf(page, member.id)).checkInMethod, 'qr')
    await manualCheckIn(roster, volunteer.fullName)
    await waitForCount(roster, 2)
    const foreignRow = await rowOf(page, foreign.id)
    assert.equal((await storeCall(page, 'checkInQr', other.id, foreignRow.attendanceToken)).ok, false)
    assert.equal((await storeCall(page, 'checkInManual', other.id, foreign.id)).ok, false)
    assert.ok(!(await rowOf(page, foreign.id)).checkedInAt)
    await page.setViewportSize({ width: 1280, height: 820 })
    await page.locator('.pc-nav a[href="/attendance"]').waitFor()
    await assertFitsViewport(page, '发布者桌面签到')
    const popup = await openPublisherRoster(page, own.title)
    await popup.locator('details').filter({ hasText:member.fullName }).getByTestId('undo-checkin').click()
    await popup.locator('.undo-confirm').click()
    await waitForCount(popup, 1)
    assert.ok(await popup.isVisible())
  })

  await t.test('成员出示真实二维码，发布者扫码并手动签到，结束后签到者才能评价并持久化', async st => {
    const { context, page } = await newSession(st)
    const ongoing = attendanceActivity(attendanceIds.ongoing, attendanceTitles.ongoing, now)
    const people = {
      member: attendanceEnrollment(991001, ongoing.id, 'member', '签到测试甲', '10000000001', now),
      volunteer: attendanceEnrollment(991002, ongoing.id, 'volunteer', '签到测试乙', '10000000002', now),
      admin: attendanceEnrollment(991003, ongoing.id, 'admin', '签到测试丙', '10000000003', now),
      venue: attendanceEnrollment(991004, ongoing.id, 'venue', '签到测试丁', '10000000004', now)
    }
    await addFixture(page, [ongoing], Object.values(people))
    assert.equal(await storeCall(page, 'attendanceQr', ongoing.id), '', '游客没有签到凭证')

    await loginAs(page, '注册用户')
    const modal = await openActivity(page, ongoing.title)
    assert.equal(await modal.locator('.review-form').count(), 0, '活动进行中不应出现评价表单')
    assert.equal(await storeCall(page, 'canReview', ongoing.id, 'member'), false)
    const seededState = await stateOf(page)
    const notEnrolled = seededState.activities.find(item =>
      item.reviewStatus === 'approved' && item.id !== ongoing.id &&
      !seededState.enrollments.some(row => row.activityId === item.id && row.roleKey === 'member'))
    assert.ok(notEnrolled)
    assert.equal(await storeCall(page, 'attendanceQr', notEnrolled.id), '', '未报名的活动不应返回凭证')
    const memberQrText = await storeCall(page, 'attendanceQr', ongoing.id)
    assertOpaqueTicket(memberQrText, people.member)
    const qrFile = path.join(tempDir, 'member-ticket.png')
    await captureTicket(page, modal, qrFile)
    await assertFitsViewport(page, 'member ticket (mobile)')
    assert.equal(await storeCall(page, 'attendanceQr', ongoing.id), memberQrText)

    await loginAs(page, '企业/地点用户')
    let roster = await openPublisherRoster(page, ongoing.title)
    await waitForCount(roster, 0)
    await assertFitsViewport(page, 'publisher roster (mobile)')
    assert.ok(await roster.getByTestId('manual-checkin').count() >= 4)
    await roster.getByTestId('scan-ticket').first().waitFor()
    await scanTicketImage(page, roster, qrFile)
    await waitForCount(roster, 1)
    let memberRow = await rowOf(page, people.member.id)
    assert.equal(memberRow.checkInMethod, 'qr')
    assert.ok(Number.isFinite(memberRow.checkedInAt) && memberRow.checkedInAt > 0)
    assert.ok(memberRow.checkedInBy)
    const memberCheckedAt = memberRow.checkedInAt

    // 重复扫码 / 重复手动签到都应返回明确的 {ok,message}，并且不能重复计数或覆盖首次签到。
    const duplicateQr = await storeCall(page, 'checkInQr', ongoing.id, memberQrText)
    assert.equal(typeof duplicateQr.ok, 'boolean')
    assert.equal(typeof duplicateQr.message, 'string')
    assert.ok(duplicateQr.message.trim())
    const duplicateManual = await storeCall(page, 'checkInManual', ongoing.id, people.member.id)
    assert.equal(typeof duplicateManual.ok, 'boolean')
    assert.equal(typeof duplicateManual.message, 'string')
    assert.ok(duplicateManual.message.trim())
    await waitForCount(roster, 1)
    memberRow = await rowOf(page, people.member.id)
    assert.equal(memberRow.checkedInAt, memberCheckedAt)
    assert.equal(memberRow.checkInMethod, 'qr')

    await manualCheckIn(roster, people.volunteer.fullName)
    await waitForCount(roster, 2)
    let volunteerRow = await rowOf(page, people.volunteer.id)
    assert.equal(volunteerRow.checkInMethod, 'manual')
    assert.ok(volunteerRow.checkedInAt > 0)
    assert.ok(volunteerRow.checkedInBy)

    // 重新加载后签到状态仍在。
    await page.reload()
    await page.locator('.act-list').waitFor()
    roster = await openPublisherRoster(page, ongoing.title)
    await waitForCount(roster, 2)
    const downloading = page.waitForEvent('download')
    await roster.locator('.export').click()
    const downloaded = await downloading
    assert.equal(downloaded.suggestedFilename(), ongoing.title + '_报名名单.xlsx')
    assert.equal(await downloaded.failure(), null)
    const exported = attendanceWorkbookText(await readFile(await downloaded.path()))
    for (const value of ['签到状态', '签到时间', '签到方式', '签到操作人', '签到测试甲', '签到测试乙',
      '已签到', '未签到', '扫码签到', '手动签到']) {
      assert.ok(exported.includes(value), '导出的报名名单应包含：' + value)
    }
    let ownRows = await myEnrollments(page)
    const publisherOwn = ownRows.find(row => row.activityId === ongoing.id)
    assert.ok(publisherOwn)
    assert.ok(!publisherOwn.checkedInAt, '发布者自己的报名不能被自动签到')

    await loginAs(page, '注册用户')
    ownRows = await myEnrollments(page)
    const memberOwn = ownRows.find(row => row.activityId === ongoing.id)
    assert.ok(memberOwn)
    assert.equal(memberOwn.checkedInAt, memberCheckedAt)
    assert.equal(memberOwn.checkInMethod, 'qr')
    const ongoingModal = await openActivity(page, ongoing.title)
    assert.equal(await ongoingModal.locator('.review-form').count(), 0, '签到后但活动未结束仍不能评价')
    assert.equal(await storeCall(page, 'canReview', ongoing.id, 'member'), false)

    // 将测试时钟推进到活动结束之后，不需要改动或等待真实日期。
    await context.clock.setSystemTime(now + 3 * 3600000)
    const endedModal = await openActivity(page, ongoing.title)
    await endedModal.locator('.review-form').waitFor({ state: 'visible' })
    assert.equal(await storeCall(page, 'canReview', ongoing.id, 'member'), true)
    await endedModal.locator('.review-form .star').last().click()
    const reviewText = '签到后参加活动：组织有序，流程清晰。'
    await endedModal.locator('.review-textarea').fill(reviewText)
    await endedModal.locator('.review-submit').click()
    await endedModal.locator('.review-mine-tip').waitFor()
    assert.ok((await endedModal.locator('.act-reviews').innerText()).includes(reviewText))
    let state = await stateOf(page)
    const review = state.reviews.find(item => item.activityId === ongoing.id && item.roleKey === 'member')
    assert.ok(review)
    assert.equal(review.rating, 5)
    assert.equal(review.content, reviewText)

    const reopened = await openActivity(page, ongoing.title)
    assert.equal(await reopened.locator('.review-form').count(), 0)
    await reopened.locator('.review-mine-tip').waitFor()
    assert.ok((await reopened.locator('.act-reviews').innerText()).includes(reviewText), '刷新后评价应保留')

    // 已报名但从未签到的发布者，活动结束后依然不能评价。
    await loginAs(page, '企业/地点用户')
    const venueModal = await openActivity(page, ongoing.title)
    assert.equal(await venueModal.locator('.review-form').count(), 0)
    assert.equal(await storeCall(page, 'canReview', ongoing.id, 'venue'), false)
    roster = await openPublisherRoster(page, ongoing.title)
    await waitForCount(roster, 2)
    const endedManual = await storeCall(page, 'checkInManual', ongoing.id, people.venue.id)
    assert.equal(endedManual.ok, false)
    assert.equal(typeof endedManual.message, 'string')
    assert.ok(endedManual.message.trim())
    const endedQr = await storeCall(page, 'checkInQr', ongoing.id, memberQrText)
    assert.equal(endedQr.ok, false)
    await tryManualCheckIn(page, roster, people.venue.fullName)
    await waitForCount(roster, 2)
    state = await stateOf(page)
    assert.ok(!state.enrollments.find(row => row.id === people.venue.id).checkedInAt)
    assert.equal(state.enrollments.find(row => row.id === people.member.id).checkedInAt, memberCheckedAt)
    volunteerRow = state.enrollments.find(row => row.id === people.volunteer.id)
    assert.equal(volunteerRow.checkInMethod, 'manual')
  })

  await t.test('管理员手动签到；普通报名人和非本场发布者都不能查看名单或签到', async st => {
    const { page } = await newSession(st, { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })
    const ongoing = attendanceActivity(attendanceIds.ongoing, attendanceTitles.ongoing, now)
    const adminOwned = attendanceActivity(attendanceIds.adminOwned, attendanceTitles.adminOwned, now,
      { organizerRole: 'admin', organizerName: '管理员' })
    const people = {
      member: attendanceEnrollment(991001, ongoing.id, 'member', '签到测试甲', '10000000001', now),
      volunteer: attendanceEnrollment(991002, ongoing.id, 'volunteer', '签到测试乙', '10000000002', now),
      admin: attendanceEnrollment(991003, ongoing.id, 'admin', '签到测试丙', '10000000003', now),
      venue: attendanceEnrollment(991004, ongoing.id, 'venue', '签到测试丁', '10000000004', now)
    }
    const adminOwnedMember = attendanceEnrollment(991011, adminOwned.id, 'member', '管理员发布场报名人', '10000000011', now)
    await addFixture(page, [ongoing, adminOwned], [...Object.values(people), adminOwnedMember])

    await loginAs(page, '管理员')
    let roster = await openAdminRoster(page, ongoing.title)
    await waitForCount(roster, 0)
    await manualCheckIn(roster, people.admin.fullName)
    await waitForCount(roster, 1)
    let adminRow = await rowOf(page, people.admin.id)
    assert.equal(adminRow.checkInMethod, 'manual')
    assert.ok(adminRow.checkedInAt > 0)
    assert.ok(adminRow.checkedInBy)
    await page.reload()
    await page.locator('.admin-review-filters').waitFor()
    roster = await openAdminRoster(page, ongoing.title)
    await waitForCount(roster, 1)

    await loginAs(page, '志愿者')
    const volunteerModal = await openActivity(page, ongoing.title)
    const volunteerFile = path.join(tempDir, 'volunteer-ticket.png')
    await captureTicket(page, volunteerModal, volunteerFile)
    const volunteerQrText = await storeCall(page, 'attendanceQr', ongoing.id)
    assertOpaqueTicket(volunteerQrText, people.volunteer)

    // 普通报名人既没有名单入口，即使直接调用 store 也会被权限校验拒绝。
    await loginAs(page, '注册用户')
    await page.goto('/activities')
    const ongoingCard = page.locator('.act-card').filter({ hasText: ongoing.title }).first()
    assert.equal(await ongoingCard.locator('.roster-trigger').count(), 0)
    assert.equal(await page.getByTestId('scan-ticket').count(), 0)
    assert.equal(await page.getByTestId('manual-checkin').count(), 0)
    const deniedManual = await storeCall(page, 'checkInManual', ongoing.id, people.volunteer.id)
    assert.equal(deniedManual.ok, false)
    assert.ok(deniedManual.message.trim())
    const deniedQr = await storeCall(page, 'checkInQr', ongoing.id, volunteerQrText)
    assert.equal(deniedQr.ok, false)
    assert.equal(typeof deniedQr.message, 'string')
    assert.ok(deniedQr.message.trim())
    let state = await stateOf(page)
    assert.ok(!state.enrollments.find(row => row.id === people.volunteer.id).checkedInAt)

    // 拥有发布权限但不是本场发布者的企业账号，同样不是本场签到员。
    await loginAs(page, '企业/地点用户')
    await page.goto('/activities')
    const foreignCard = page.locator('.act-card').filter({ hasText: adminOwned.title }).first()
    assert.equal(await foreignCard.locator('.roster-trigger').count(), 0)
    assert.equal(await storeCall(page, 'canViewRoster', adminOwned.id), false)
    const deniedOwner = await storeCall(page, 'checkInManual', adminOwned.id, adminOwnedMember.id)
    assert.equal(deniedOwner.ok, false)
    assert.ok(deniedOwner.message.trim())

    // 本场发布者用真实二维码图片给志愿者签到；之前管理员手动签到的记录仍然存在。
    roster = await openPublisherRoster(page, ongoing.title)
    await waitForCount(roster, 1)
    await scanTicketImage(page, roster, volunteerFile)
    await waitForCount(roster, 2)
    state = await stateOf(page)
    const volunteerRow = state.enrollments.find(row => row.id === people.volunteer.id)
    assert.equal(volunteerRow.checkInMethod, 'qr')
    assert.ok(volunteerRow.checkedInAt > 0)
    assert.ok(volunteerRow.checkedInBy)
    assert.ok(state.enrollments.find(row => row.id === people.admin.id).checkedInAt)
  })

  await t.test('只有已审批且进行中的活动可以签到；已结束未签到者不能评价，签到者可以', async st => {
    const { page } = await newSession(st, { viewport: { width: 1024, height: 800 }, deviceScaleFactor: 1 })
    const upcoming = attendanceActivity(attendanceIds.upcoming, attendanceTitles.upcoming, now,
      { startTime: now + 3600000, endTime: now + 7200000 })
    const ended = attendanceActivity(attendanceIds.ended, attendanceTitles.ended, now,
      { startTime: now - 7200000, endTime: now - 3600000 })
    const pending = attendanceActivity(attendanceIds.pending, attendanceTitles.pending, now,
      { reviewStatus: 'pending', reviewNote: '', reviewedAt: null, reviewedBy: null })
    const rows = {
      upcoming: attendanceEnrollment(991021, upcoming.id, 'member', '即将开始报名人', '10000000021', now),
      endedMember: attendanceEnrollment(991022, ended.id, 'member', '已结束未签到人', '10000000022', now),
      endedVolunteer: attendanceEnrollment(991023, ended.id, 'volunteer', '已结束已签到人', '10000000023', now,
        { checkedInAt: now - 5400000, checkInMethod: 'manual', checkedInBy: '管理员' }),
      pending: attendanceEnrollment(991024, pending.id, 'member', '待审核报名人', '10000000024', now)
    }
    await addFixture(page, [upcoming, ended, pending], Object.values(rows))

    await loginAs(page, '注册用户')
    let modal = await openActivity(page, upcoming.title)
    const upcomingQr = await storeCall(page, 'attendanceQr', upcoming.id)
    assertOpaqueTicket(upcomingQr, rows.upcoming)
    await captureTicket(page, modal, path.join(tempDir, 'upcoming-ticket.png'))
    modal = await openActivity(page, ended.title)
    assert.equal(await modal.locator('.review-form').count(), 0, '已结束但未签到不能评价')
    assert.equal(await storeCall(page, 'canReview', ended.id, 'member'), false)

    await loginAs(page, '志愿者')
    modal = await openActivity(page, ended.title)
    await modal.locator('.review-form').waitFor({ state: 'visible' })
    assert.equal(await storeCall(page, 'canReview', ended.id, 'volunteer'), true)

    await loginAs(page, '企业/地点用户')
    let roster = await openPublisherRoster(page, upcoming.title)
    await waitForCount(roster, 0)
    let result = await storeCall(page, 'checkInManual', upcoming.id, rows.upcoming.id)
    assert.equal(result.ok, false)
    assert.ok(result.message.trim())
    result = await storeCall(page, 'checkInQr', upcoming.id, upcomingQr)
    assert.equal(result.ok, false)
    await tryManualCheckIn(page, roster, rows.upcoming.fullName)
    await waitForCount(roster, 0)
    let state = await stateOf(page)
    assert.ok(!state.enrollments.find(row => row.id === rows.upcoming.id).checkedInAt)

    roster = await openPublisherRoster(page, ended.title)
    await waitForCount(roster, 1)
    result = await storeCall(page, 'checkInManual', ended.id, rows.endedMember.id)
    assert.equal(result.ok, false)
    await tryManualCheckIn(page, roster, rows.endedMember.fullName)
    await waitForCount(roster, 1)
    state = await stateOf(page)
    assert.ok(!state.enrollments.find(row => row.id === rows.endedMember.id).checkedInAt)
    assert.ok(state.enrollments.find(row => row.id === rows.endedVolunteer.id).checkedInAt)

    await page.goto('/activities')
    assert.equal(await page.locator('.act-card').filter({ hasText: pending.title }).count(), 0)
    const pendingStrip = page.locator('.activity-review-strip-item').filter({ hasText: pending.title }).first()
    await pendingStrip.waitFor()
    await pendingStrip.locator('.roster-trigger').click()
    roster = page.locator('dialog.roster')
    await roster.waitFor()
    await waitForCount(roster, 0)
    result = await storeCall(page, 'checkInManual', pending.id, rows.pending.id)
    assert.equal(result.ok, false)
    assert.ok(result.message.trim())
    await waitForCount(roster, 0)
    state = await stateOf(page)
    assert.ok(!state.enrollments.find(row => row.id === rows.pending.id).checkedInAt)
  })

  await t.test('100 个模拟账号都有模拟签到且模拟评价有签到支撑；旧格式报名仍能出码和签到', async st => {
    const { page } = await newSession(st)
    let state = await stateOf(page)
    const simulatedIds = new Set(SIMULATED_REGISTERED_USERS.map(user => user.id))
    const attended = new Set()
    for (const row of state.enrollments) {
      if (!simulatedIds.has(row.roleKey) || !row.checkedInAt) continue
      attended.add(row.roleKey)
      assert.equal(row.checkInMethod, 'simulated')
      assert.ok(Number.isFinite(row.checkedInAt) && row.checkedInAt > 0)
      assert.ok(row.checkedInBy)
      const activity = state.activities.find(item => item.id === row.activityId)
      assert.ok(activity)
      assert.equal(activity.reviewStatus, 'approved')
      assert.ok(activity.endTime <= now, '模拟签到只能补在已经结束的已审批活动上')
    }
    assert.equal(attended.size, SIMULATED_REGISTERED_USERS.length, '100 个模拟用户都应有签到记录')
    for (const review of state.reviews.filter(item => item.simulated && item.enrollmentId)) {
      const enrollment = state.enrollments.find(row => row.id === review.enrollmentId)
      assert.ok(enrollment?.checkedInAt, '模拟评价必须有对应的签到记录')
    }

    const legacy = attendanceActivity(attendanceIds.legacy, attendanceTitles.legacy, now)
    const legacyRow = attendanceEnrollment(991031, legacy.id, 'member', '旧数据报名人', '10000000031', now)
    await addFixture(page, [legacy], [legacyRow])
    // 模拟升级前的浏览器存储：报名行只有旧字段，没有任何签到字段。
    await page.evaluate(key => {
      const data = JSON.parse(localStorage.getItem(key))
      for (const row of data.enrollments) {
        delete row.checkedInAt
        delete row.checkInMethod
        delete row.checkedInBy
      }
      localStorage.setItem(key, JSON.stringify(data))
    }, attendanceKey)
    await page.reload()
    await page.locator('.act-list').waitFor()
    state = await stateOf(page)
    const kept = state.enrollments.find(row => row.id === legacyRow.id)
    assert.ok(kept)
    assert.equal(kept.fullName, legacyRow.fullName)
    assert.equal(kept.phone, legacyRow.phone)
    assert.equal(kept.notes, legacyRow.notes)
    assert.equal(kept.checkedInAt, null)
    const backfilled = new Set(state.enrollments
      .filter(row => simulatedIds.has(row.roleKey) && row.checkedInAt)
      .map(row => row.roleKey))
    assert.equal(backfilled.size, SIMULATED_REGISTERED_USERS.length, '旧数据升级后模拟签到应补齐')

    await loginAs(page, '注册用户')
    const modal = await openActivity(page, legacy.title)
    await modal.getByTestId('show-ticket').waitFor()
    assert.ok((await storeCall(page, 'attendanceQr', legacy.id)).length >= 8, '旧报名仍应能出示签到码')
    await loginAs(page, '企业/地点用户')
    let roster = await openPublisherRoster(page, legacy.title)
    await waitForCount(roster, 0)
    await manualCheckIn(roster, legacyRow.fullName)
    await waitForCount(roster, 1)
    state = await stateOf(page)
    const checked = state.enrollments.find(row => row.id === legacyRow.id)
    assert.equal(checked.checkInMethod, 'manual')
    assert.ok(checked.checkedInAt > 0)
    assert.ok(checked.checkedInBy)
    assert.equal(checked.fullName, legacyRow.fullName)
    assert.equal(checked.phone, legacyRow.phone)
    assert.equal(checked.notes, legacyRow.notes)
    await page.reload()
    await page.locator('.act-list').waitFor()
    roster = await openPublisherRoster(page, legacy.title)
    await waitForCount(roster, 1)
  })

  assert.deepEqual(pageErrors, [])
})
