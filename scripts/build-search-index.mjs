// Builds out/search-index.json from the exported pages, so the site search
// (public/search/index.html) works on a static host. Runs after `next build`.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const OUT = join(process.cwd(), 'out')
const SKIP = /^(_|\.|search$|404$|fonts\.|wp-content|_next)/

const decode = (s) =>
  s
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;|&#8220;|&#8221;/g, '"')
    .replace(/&#8217;|&#8216;|&#039;|&#39;/g, "'")
    .replace(/&#8211;|&#8212;/g, '-')
    .replace(/&raquo;|&laquo;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))

function pageText(html) {
  const art = html.match(/<article\b[\s\S]*?<\/article>/)
  const body = art ? art[0] : html
  return decode(
    body.replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')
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
      const text = pageText(html)
      if (!title || !text || /No Results Found/.test(text)) continue
      const lang = (html.match(/<html lang="([^"]+)"/) || [, 'en-US'])[1]
      pages.push({ url, title, lang, text })
    }
  }
}
walk(OUT, '/')
pages.sort((a, b) => a.url.localeCompare(b.url))
writeFileSync(join(OUT, 'search-index.json'), JSON.stringify(pages))
console.log(`search-index.json: ${pages.length} pages`)
