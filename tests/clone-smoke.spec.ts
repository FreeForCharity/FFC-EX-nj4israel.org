import { test, expect } from '@playwright/test'

/**
 * Smoke tests for the static copy of the live nj4israel.org WordPress site.
 *
 * The template's own E2E specs assert the template's sections and were parked
 * when the site was replaced by a faithful clone. These check the things that
 * matter for this copy instead: key pages render their real content, the
 * English and Russian sections exist, the FFC attribution footer is present,
 * the Divi entrance-animated content is visible, and the contact pages use an
 * email link rather than a form that cannot submit on GitHub Pages.
 */

const pages = [
  '/',
  '/our-history/',
  '/financial-reports/',
  '/donate/',
  '/contact/',
  '/events/',
  '/ru/',
  '/ru-contact/',
]

for (const path of pages) {
  test(`${path} returns 200 and carries the FFC footer`, async ({ page }) => {
    const response = await page.goto(path)
    expect(response?.status()).toBe(200)
    await expect(page.getByText('Supported by', { exact: false }).first()).toBeAttached()
    await expect(page.locator('a[href="https://freeforcharity.org/"]').first()).toBeAttached()
  })
}

test('home page shows its real content, including the animated left column', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('How We Started').first()).toBeVisible()
  await expect(page.getByText('Our Mission').first()).toBeVisible()
})

test('contact pages offer an email link instead of a form', async ({ page }) => {
  for (const path of ['/contact/', '/ru-contact/']) {
    await page.goto(path)
    await expect(page.locator('form.et_pb_contact_form')).toHaveCount(0)
    await expect(page.locator('a[href="mailto:info@nj4israel.org"]').first()).toBeVisible()
  }
})

test('no request goes back to the old WordPress host', async ({ page }) => {
  const legacy: string[] = []
  page.on('request', (r) => {
    const host = new URL(r.url()).hostname
    if (host === 'nj4israel.org' || host === 'www.nj4israel.org') legacy.push(r.url())
  })
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  expect(legacy).toEqual([])
})

test('policy pages use the site header and footer, and the footer links to all three', async ({
  page,
}) => {
  for (const path of ['/privacy-policy/', '/terms-of-service/', '/cookie-policy/']) {
    const response = await page.goto(path)
    expect(response?.status()).toBe(200)
    await expect(page.getByText('Get in Touch. Get Involved.').first()).toBeAttached()
    const footer = page.locator('footer #ffc-standard-footer')
    await expect(footer.getByText('Supported by', { exact: false })).toBeAttached()
    for (const link of ['/privacy-policy/', '/terms-of-service/', '/cookie-policy/']) {
      await expect(footer.locator(`a[href="${link}"]`)).toHaveCount(1)
    }
  }
})

test('the not-found page uses the site design', async ({ page }) => {
  const response = await page.goto('/no-such-page-here/')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await expect(page.locator('#ffc-standard-footer')).toBeAttached()
})

test('the not-found page keeps its styles and images at any depth', async ({ page }) => {
  const missing: string[] = []
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().endsWith('/old/deep/link/')) missing.push(r.url())
  })
  await page.goto('/old/deep/link/')
  await page.waitForLoadState('networkidle')
  expect(missing).toEqual([])
})

test('the Contact menu item opens the contact page from every added page', async ({ page }) => {
  for (const path of [
    '/privacy-policy/',
    '/terms-of-service/',
    '/cookie-policy/',
    '/search/',
    '/no-such-page-here/',
  ]) {
    await page.goto(path)
    const contact = page.locator('header li.menu-item-776 a').first()
    await expect(contact).toHaveAttribute('href', '/contact/')
  }
})

test('Google Tag Manager loads only after the visitor accepts cookies', async ({ page }) => {
  const gtm: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('googletagmanager.com')) gtm.push(r.url())
  })
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  expect(gtm).toEqual([])
  await page.locator('[data-ffc-consent="accept"]').click()
  await expect.poll(() => gtm.some((u) => u.includes('id=GTM-K94LFHND'))).toBe(true)
})

test('every page footer links to Free For Charity and the editing instructions', async ({
  page,
}) => {
  for (const path of ['/', '/ru/', '/contact/', '/privacy-policy/', '/404.html']) {
    await page.goto(path)
    const link = page.locator(
      '#ffc-standard-footer a[href="https://github.com/FreeForCharity/FFC-EX-nj4israel.org#how-to-edit-this-site"]'
    )
    await expect(link).toHaveText(path === '/ru/' ? 'Управление сайтом' : 'Manage this site')
    await expect(
      page.locator('#ffc-standard-footer a[href="https://freeforcharity.org/"]')
    ).toHaveText('Free For Charity')
  }
})

test('the phone menu opens and lists the site pages', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const page = await context.newPage()
  for (const path of ['/', '/ru/', '/contact/']) {
    await page.goto(path)
    await page.locator('.mobile_menu_bar').first().tap()
    await expect(page.locator('.et_mobile_menu a', { hasText: /\S/ }).first()).toBeVisible()
    expect(await page.locator('.et_mobile_menu a:visible').count()).toBeGreaterThan(5)
  }
  await context.close()
})

test('no page calls WordPress admin-ajax, and every email link is a mailto', async ({ page }) => {
  const ajax: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('admin-ajax')) ajax.push(r.url())
  })
  for (const path of ['/', '/donate/', '/contact/', '/ru-donate/']) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    await expect(page.locator('a[href*="cdn-cgi/l/email-protection"]')).toHaveCount(0)
  }
  expect(ajax).toEqual([])
})

test('old WordPress shortlinks land on the right page', async ({ page }) => {
  await page.goto('/?page_id=97')
  await expect(page).toHaveURL(/\/contact\/$/)
  await page.goto('/?p=205')
  await expect(page).toHaveURL(/\/donate\/$/)
})

test('page heads point at the real site, not dead WordPress endpoints', async ({ page }) => {
  for (const [path, lang] of [
    ['/contact/', 'en-US'],
    ['/ru-contact/', 'ru-RU'],
  ]) {
    await page.goto(path)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://nj4israel.org${path}`
    )
    await expect(
      page.locator('link[href*="xmlrpc"], link[href*="wp-json"], link[rel="shortlink"]')
    ).toHaveCount(0)
  }
})

test('site search finds pages on a static host', async ({ page }) => {
  await page.goto('/events/')
  await page.locator('form[role="search"] input[name="s"]').first().fill('financial reports')
  await page.locator('form[role="search"] button[type="submit"]').first().click()
  await expect(page).toHaveURL(/\/search\/\?s=financial/)
  await expect(page.locator('#ffc-results a[href="/financial-reports/"]')).toBeVisible()
})

test('search lists results the way the live site does', async ({ page }) => {
  const titles = page.locator('#ffc-results .entry-title a')
  await page.goto('/search/?s=')
  await expect(titles).toHaveCount(5)
  await expect(titles.first()).toHaveText('Сделать пожертвование')
  await page.getByRole('link', { name: 'Older Entries' }).click()
  await expect(titles.first()).toHaveText('Руководство организации')
  await page.goto('/search/?s=%22our+history%22')
  await expect(titles.first()).toHaveText('Our History')
  await expect(titles).toHaveCount(2)
  await page.goto('/search/?s=zzqq')
  await expect(page.locator('#ffc-results h1')).toHaveText('No Results Found')
  await page.goto('/?s=donate')
  await expect(page).toHaveURL(/\/search\/\?s=donate/)
  await expect(titles.first()).toHaveText('Donate')
})

test('capital-letter and shortened addresses reach the page, as on WordPress', async ({ page }) => {
  for (const [from, to] of [
    ['/VOLUNTEER/', '/volunteer/'],
    ['/leader/', '/leadership/'],
    ['/financial', '/financial-reports/'],
    ['/home/', '/'],
  ]) {
    await page.goto(from)
    await expect(page).toHaveURL((url) => url.pathname === to)
  }
  await page.goto('/partners/')
  await expect(page.locator('h1')).toHaveText('Page not found')
})

test('Russian pages show the footer strip and cookie notice in Russian', async ({ page }) => {
  await page.goto('/ru/')
  await expect(page.locator('#ffc-standard-footer')).toContainText('Политика конфиденциальности')
  await expect(page.locator('#ffc-standard-footer')).toContainText('Supported by')
  await expect(page.locator('#ffc-cookie-notice button[data-ffc-consent="accept"]')).toHaveText(
    'Принять'
  )
})

test('phone visitors can zoom', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    'content',
    'width=device-width, initial-scale=1.0'
  )
})

test('the Venmo name on the donate pages is plain text, not an email link', async ({ page }) => {
  for (const path of ['/donate/', '/ru-donate/']) {
    await page.goto(path)
    await expect(page.getByText('njsi2013@gmail.com')).toHaveCount(1)
    await expect(page.locator('a[href^="mailto:njsi2013"]')).toHaveCount(0)
  }
})
