import { chromium } from '@playwright/test'
import { readdir, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

const LIVE = 'https://nj4israel.org'
const COPY = process.env.COPY_BASE || 'http://127.0.0.1:3000'
const OUT = 'parity-out'
await mkdir(OUT, { recursive: true })

async function walk(d, r = []) {
  for (const e of await readdir(d, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (/^(wp-content|wp-includes|_next|_ffc-assets|fonts\.g.*|404)$/.test(e.name)) continue
      await walk(path.join(d, e.name), r)
    } else if (e.name === 'index.html')
      r.push('/' + path.relative('out', d) + (d === 'out' ? '' : '/'))
  }
  return r
}
const pages = (await walk('out')).map((p) => (p === '/' ? '/' : p)).sort()

const browser = await chromium.launch()
async function shot(base, p, vp, tag) {
  const ctx = await browser.newContext({ viewport: vp, reducedMotion: 'no-preference' })
  await ctx.addInitScript(() => {
    try {
      document.cookie =
        'cookie-consent=' +
        encodeURIComponent(JSON.stringify({ necessary: true, analytics: false })) +
        ';path=/'
    } catch {}
  })
  const page = await ctx.newPage()
  const bad = [],
    errs = [],
    hosts = new Set()
  page.on('response', (r) => {
    if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().slice(0, 140))
  })
  page.on('request', (r) => {
    try {
      hosts.add(new URL(r.url()).hostname)
    } catch {}
  })
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)))
  let status = 0
  try {
    status = (await page.goto(base + p, { waitUntil: 'load', timeout: 40000 }))?.status()
  } catch (e) {
    errs.push('NAV ' + String(e).slice(0, 120))
  }
  await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {})
  // scroll so lazy images and Divi entrance animations run
  await page
    .evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 500) {
        window.scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 90))
      }
      window.scrollTo(0, 0)
    })
    .catch(() => {})
  await page.waitForTimeout(1500)
  const facts = await page
    .evaluate(() => {
      for (const s of ['#ffc-standard-footer', '#ffc-cookie-notice', '#ffc-cookie-settings'])
        document.querySelectorAll(s).forEach((e) => (e.style.display = 'none'))
      const vis = (e) => {
        const r = e.getBoundingClientRect()
        const c = getComputedStyle(e)
        return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && +c.opacity > 0
      }
      const norm = (u) => {
        try {
          const x = new URL(u, location.href)
          return (
            x.host.replace(
              /^(www\.)?nj4israel\.org$|^127\.0\.0\.1:3000$|^staging\.nj4israel\.org$/,
              'SITE'
            ) +
            x.pathname.replace(/\/$/, '') +
            x.search +
            x.hash
          )
        } catch {
          return u
        }
      }
      return {
        title: document.title,
        text: document.body.innerText
          .split('\n')
          .map((s) => s.replace(/\s+/g, ' ').trim())
          .filter(Boolean),
        links: [...document.querySelectorAll('a[href]')]
          .filter((a) => !a.closest('#ffc-standard-footer,#ffc-cookie-notice'))
          .map(
            (a) =>
              (a.innerText.trim().slice(0, 50) || '[img]') + ' -> ' + norm(a.getAttribute('href'))
          ),
        imgs: [...document.images].map((i) => ({
          s: norm(i.currentSrc || i.src)
            .split('/')
            .pop(),
          ok: i.naturalWidth > 0,
          w: Math.round(i.getBoundingClientRect().width),
          v: vis(i),
        })),
        iframes: [...document.querySelectorAll('iframe')].map((f) => f.src),
        forms: [...document.querySelectorAll('form')].map(
          (f) => f.className + ' ' + f.getAttribute('action')
        ),
        height: document.documentElement.scrollHeight,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }
    })
    .catch((e) => ({ err: String(e) }))
  const file = `${OUT}/${p === '/' ? 'home' : p.slice(1, -1).replace(/\//g, '_')}.${vp.width}.${tag}.png`
  await page.screenshot({ path: file, fullPage: true }).catch(() => {})
  await ctx.close()
  return { status, bad, errs, hosts: [...hosts], facts, file }
}
const diffList = (a = [], b = []) => {
  const c = new Map()
  a.forEach((x) => c.set(x, (c.get(x) || 0) + 1))
  const extra = []
  b.forEach((x) => {
    const n = c.get(x) || 0
    if (n) c.set(x, n - 1)
    else extra.push(x)
  })
  return { onlyLive: [...c].filter(([, n]) => n > 0).map(([x]) => x), onlyCopy: extra }
}
import { readFile } from 'node:fs/promises'
async function px(f1, f2, out) {
  try {
    const a = PNG.sync.read(await readFile(f1)),
      b = PNG.sync.read(await readFile(f2))
    const w = Math.min(a.width, b.width),
      h = Math.min(a.height, b.height)
    const crop = (i) => {
      const o = new PNG({ width: w, height: h })
      PNG.bitblt(i, o, 0, 0, w, h, 0, 0)
      return o
    }
    const d = new PNG({ width: w, height: h })
    const n = pixelmatch(crop(a).data, crop(b).data, d.data, w, h, { threshold: 0.15 })
    let first = -1
    for (let y = 0; y < h && first < 0; y++)
      for (let x = 0; x < w; x++) {
        const k = (y * w + x) * 4
        if (d.data[k] === 255 && d.data[k + 1] === 0) {
          first = y
          break
        }
      }
    await writeFile(out, PNG.sync.write(d))
    return {
      pct: +((100 * n) / (w * h)).toFixed(3),
      firstDiffY: first,
      live: `${a.width}x${a.height}`,
      copy: `${b.width}x${b.height}`,
    }
  } catch (e) {
    return { err: String(e).slice(0, 100) }
  }
}
const jobs = []
for (const p of pages)
  for (const vp of [
    { width: 1280, height: 900 },
    { width: 390, height: 844 },
  ])
    jobs.push([p, vp])
const report = []
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (jobs.length) {
      const [p, vp] = jobs.shift()
      const [l, c] = [await shot(LIVE, p, vp, 'live'), await shot(COPY, p, vp, 'copy')]
      const r = {
        p,
        w: vp.width,
        liveStatus: l.status,
        copyStatus: c.status,
        px: await px(l.file, c.file, l.file.replace('live', 'diff')),
      }
      r.text = diffList(l.facts.text, c.facts.text)
      r.links = diffList(l.facts.links, c.facts.links)
      r.imgs = { live: l.facts.imgs, copy: c.facts.imgs }
      r.iframes = [l.facts.iframes, c.facts.iframes]
      r.forms = [l.facts.forms, c.facts.forms]
      r.title = [l.facts.title, c.facts.title]
      r.overflow = [l.facts.overflowX, c.facts.overflowX]
      r.bad = c.bad
      r.liveBad = l.bad
      r.errs = c.errs
      r.liveErrs = l.errs
      r.hosts = c.hosts
      r.liveHosts = l.hosts
      report.push(r)
    }
  })
)
// live inventory
const ctx = await browser.newContext()
const pg = await ctx.newPage()
for (const u of [
  '/wp-sitemap.xml',
  '/sitemap.xml',
  '/wp-json/wp/v2/pages?per_page=100&_fields=link,status,title',
  '/wp-json/wp/v2/posts?per_page=100&_fields=link,title',
  '/wp-json/wp/v2/categories?per_page=100&_fields=link,count',
]) {
  const r = await ctx.request.get(LIVE + u).catch((e) => null)
  console.log('INV', u, r?.status(), (await r?.text().catch(() => ''))?.slice(0, 6000))
}
await browser.close()
report.sort((a, b) => a.p.localeCompare(b.p) || b.w - a.w)
await writeFile(`${OUT}/report.json`, JSON.stringify(report, null, 1))
for (const r of report) {
  const { imgs, ...x } = r
  console.log(
    'PAGE',
    JSON.stringify({
      ...x,
      imgsBrokenCopy: imgs.copy?.filter((i) => !i.ok),
      imgDiff: diffList(
        imgs.live?.map((i) => i.w + 'px'),
        imgs.copy?.map((i) => i.w + 'px')
      ),
    })
  )
}
