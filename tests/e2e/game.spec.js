import { test, expect } from '@playwright/test'
import { PROFANITY_ROOTS } from '../../server/game/profanity-words.js'

const BAD_WORD_MSG = 'Bu kelimeyi kullanamazsın 🙂'

async function newPlayer(browser, baseURL, opts = {}) {
  const context = await browser.newContext({ baseURL, ...opts })
  const page = await context.newPage()
  await page.goto('./')
  await expect(page.getByLabel('Takma adın')).toBeVisible()
  return { context, page }
}

async function createLobby(page, name) {
  await page.getByLabel('Takma adın').fill(name)
  await page.getByRole('button', { name: 'Lobi aç' }).click()
  const codeEl = page.locator('.code-giant')
  await expect(codeEl).toBeVisible()
  return (await codeEl.textContent()).replace(/\D/g, '')
}

async function requestJoin(page, name, code) {
  await page.getByLabel('Takma adın').fill(name)
  await page.getByLabel('Lobi kodu').fill(code)
  await page.getByRole('button', { name: 'Koda katıl' }).click()
}

async function approve(host, guest, name) {
  const btn = host.locator('.inbox-btn')
  await expect(btn).toBeVisible()
  if ((await btn.getAttribute('aria-expanded')) !== 'true') await btn.click()
  const row = host.locator('.inbox-row', { hasText: name })
  await row.getByRole('button', { name: 'Kabul' }).click()
  await expect(guest.locator('.lobby-screen')).toBeVisible()
  if ((await btn.getAttribute('aria-expanded')) === 'true') await host.keyboard.press('Escape')
}

async function answerAll(page, tag) {
  const ids = await page
    .locator('[data-testid^="answer-input-"]')
    .evaluateAll((els) => els.map((e) => e.dataset.testid.replace('answer-input-', '')))
  for (const id of ids) {
    await page.getByTestId(`answer-input-${id}`).fill(`${tag} ${id}`)
    await page.getByTestId(`answer-submit-${id}`).click()
    await expect(page.getByTestId(`answer-input-${id}`)).toHaveCount(0)
  }
  return ids
}

const closeAll = (...players) => Promise.all(players.map((p) => p.context.close()))

test.describe('2k4n', () => {
  test('full round', async ({ browser, baseURL }) => {
    const a = await newPlayer(browser, baseURL)
    const b = await newPlayer(browser, baseURL)
    const c = await newPlayer(browser, baseURL)
    try {
      const code = await createLobby(a.page, 'Ayse')
      await requestJoin(b.page, 'Burak', code)
      await approve(a.page, b.page, 'Burak')
      await requestJoin(c.page, 'Can', code)
      await approve(a.page, c.page, 'Can')

      await a.page.getByRole('button', { name: 'Başlat' }).click()
      const pages = [a.page, b.page, c.page]
      for (const p of pages) await expect(p.getByTestId('countdown')).toBeVisible()

      for (const [i, p] of pages.entries()) {
        const ids = await answerAll(p, `cevap${i}`)
        expect(ids.length).toBeGreaterThan(0)
      }

      for (const p of pages) await expect(p.getByTestId('sentence')).toBeVisible({ timeout: 30_000 })
      const sentences = await Promise.all(pages.map((p) => p.getByTestId('sentence').textContent()))
      expect(sentences[0].trim().length).toBeGreaterThan(10)
      expect(sentences[1]).toBe(sentences[0])
      expect(sentences[2]).toBe(sentences[0])
    } finally {
      await closeAll(a, b, c)
    }
  })

  test('kick and ban', async ({ browser, baseURL }) => {
    const a = await newPlayer(browser, baseURL)
    const b = await newPlayer(browser, baseURL)
    const c = await newPlayer(browser, baseURL)
    try {
      const code = await createLobby(a.page, 'Ayse')
      await requestJoin(b.page, 'Burak', code)
      await approve(a.page, b.page, 'Burak')
      await requestJoin(c.page, 'Can', code)
      await approve(a.page, c.page, 'Can')

      await a.page.locator('button.player', { hasText: 'Can' }).click()
      await a.page.getByRole('dialog', { name: 'Can' }).getByRole('button', { name: 'Engelle' }).click()
      await a.page.getByRole('dialog', { name: 'Can engellensin mi?' }).getByRole('button', { name: 'Engelle' }).click()

      await expect(c.page.getByText('Bu lobiye tekrar giremezsin.')).toBeVisible()
      await c.page.getByRole('button', { name: 'Ana sayfaya dön' }).click()
      await requestJoin(c.page, 'Can', code)
      await expect(c.page.getByRole('alert').filter({ hasText: 'Bu lobiye giremezsin.' })).toBeVisible()
    } finally {
      await closeAll(a, b, c)
    }
  })

  test('profanity blocked in UI', async ({ browser, baseURL }) => {
    const a = await newPlayer(browser, baseURL)
    try {
      await a.page.getByLabel('Takma adın').fill(PROFANITY_ROOTS[0])
      await expect(a.page.getByText(BAD_WORD_MSG)).toBeVisible()
      // The name is rejected: pressing "Lobi aç" must not open a lobby.
      await a.page.getByRole('button', { name: 'Lobi aç' }).click()
      await expect(a.page.getByText(BAD_WORD_MSG)).toBeVisible()
      await expect(a.page.locator('.code-giant')).toHaveCount(0)
    } finally {
      await closeAll(a)
    }
  })

  test('mobile no horizontal scroll', async ({ browser, baseURL }) => {
    const mobile = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }
    const a = await newPlayer(browser, baseURL, mobile)
    const b = await newPlayer(browser, baseURL, mobile)
    const noScroll = (p) =>
      expect.poll(() => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    try {
      await noScroll(a.page)
      const code = await createLobby(a.page, 'Ayse')
      await noScroll(a.page)

      await requestJoin(b.page, 'Burak', code)
      await noScroll(b.page) // waiting for approval
      await approve(a.page, b.page, 'Burak')
      await noScroll(b.page)
      await noScroll(a.page)

      await a.page.getByRole('button', { name: 'Başlat' }).click()
      for (const p of [a.page, b.page]) {
        await expect(p.getByTestId('countdown')).toBeVisible()
        await noScroll(p)
      }
      expect((await answerAll(a.page, 'x')).length).toBeGreaterThan(0)
      expect((await answerAll(b.page, 'y')).length).toBeGreaterThan(0)
      for (const p of [a.page, b.page]) {
        await expect(p.getByTestId('sentence')).toBeVisible({ timeout: 30_000 })
        await noScroll(p)
      }
    } finally {
      await closeAll(a, b)
    }
  })
})
