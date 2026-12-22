// Builds out/search-index.json from the exported pages, so the site search
// (public/search/index.html) works on a static host. Runs after `next build`.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const OUT = join(process.cwd(), 'out')
const SKIP = /^(_|\.|search$|404$|category$|fonts\.|wp-content|_next)/
// What a page's empty post list says; the page itself must stay findable.
const EMPTY_LIST = /No Results Found The page you requested could not be found\.[^.]*\./g

// The live WordPress search lists pages newest first; pages added on the copy
// (not in this list) come last.
const LIVE_ORDER = [
  ['Oct 29, 2023', 'ru-donate ru-volunteer ru-financial-reports ru-media-coverage ru-our-partners'],
  ['Oct 29, 2023', 'ru-leadership ru-our-history ru-operating-principles'],
  ['Oct 26, 2023', 'our-partners'],
  ['Oct 25, 2023', 'ru ru-contact media-coverage volunteer leadership financial-reports'],
  ['Oct 25, 2023', 'operating-principles . our-history events donate'],
  ['Oct 24, 2023', 'contact'],
].flatMap(([date, slugs]) =>
  slugs.split(' ').map((slug) => ({ date, url: slug === '.' ? '/' : `/${slug}/` }))
)

const decode = (s) =>
  s
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;|&#8220;|&#8221;/g, '"')
    .replace(/&#8217;|&#8216;|&#039;|&#39;/g, "'")
    .replace(/&#8211;/g, '–')
    .replace(/&#8212;/g, '—')
    .replace(/&raquo;|&laquo;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))

// Tags that sit inside a word or sentence, so removing them adds no space.
const INLINE_TAG = /^\/?(a|b|em|i|span|strong)\b/

function pageText(html) {
  const art = html.match(/<article\b[\s\S]*?<\/article>/)
  // No article means the page only holds an empty post list: nothing but its
  // title is worth finding, and the rest is menu and footer.
  if (!art) return ''
  return decode(
    art[0]
      .replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/g, ' ')
      .replace(/<([^>]+)>/g, (_, tag) => (INLINE_TAG.test(tag) ? '' : ' '))
  )
    .replace(/\s+/g, ' ')
    .trim()
}

const pages = []
function walk(dir, url) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) {
      if (!SKIP.test(name)) walk(p, `${url}${name}/`)
    } else if (name === 'index.html') {
      const html = readFileSync(p, 'utf8')
      const title = decode(
        (html.match(/<title>([^<]*)<\/title>/) || [, ''])[1].split(' | ')[0]
      ).trim()
      const text = pageText(html).replace(EMPTY_LIST, '').trim()
      if (!title) continue
      const lang = (html.match(/<html lang="([^"]+)"/) || [, 'en-US'])[1]
      pages.push({ url, title, lang, text })
    }
  }
}
walk(OUT, '/')
const rank = (page) => {
  const i = LIVE_ORDER.findIndex((live) => live.url === page.url)
  return i < 0 ? LIVE_ORDER.length : i
}
pages.sort((a, b) => rank(a) - rank(b) || a.url.localeCompare(b.url))
for (const page of pages) page.date = LIVE_ORDER.find((live) => live.url === page.url)?.date
writeFileSync(join(OUT, 'search-index.json'), JSON.stringify(pages))
console.log(`search-index.json: ${pages.length} pages`)
