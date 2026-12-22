// Lets the site work under a subpath, such as the GitHub Pages default URL
// (https://freeforcharity.github.io/FFC-EX-nj4israel.org/). The captured pages
// hold addresses that start at the site root ("/wp-content/...", "/contact/"),
// and Next's basePath does not touch files copied from public/. Runs last in
// `pnpm run build`; does nothing when NEXT_PUBLIC_BASE_PATH is empty, which is
// how the site is built for its own domain.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Prefixes root-relative addresses whose first segment is one of `names`. */
export function addBasePath(text, base, names) {
  const known = names.map(escape).join('|')
  return (
    text
      // "/contact/", '/x.css', url(/x), srcset lists, &quot;/x
      .replace(
        new RegExp(`(["'(,\\s]|&quot;|&#0?39;)/(?=(?:${known})(?:[/"'?#)\\s,]|&quot;|$))`, 'g'),
        `$1${base}/`
      )
      // JSON inside scripts: "\/wp-content\/..."
      .replace(
        new RegExp(`(["'])\\\\/(?=(?:${known})(?:\\\\/|["'?#]))`, 'g'),
        `$1${base.split('/').join('\\/')}\\/`
      )
      // links to the home page itself
      .replace(/(\s(?:href|action)=["'])\/(?=["'?#])/g, `$1${base}/`)
  )
}

function main() {
  const base = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/+$/, '')
  if (!base) return
  if (!/^(\/[\w.-]+)+$/.test(base)) throw new Error(`Bad NEXT_PUBLIC_BASE_PATH: ${base}`)
  const out = join(process.cwd(), 'out')
  const names = readdirSync(out).filter((n) => n !== '_next')
  let changed = 0
  for (const e of readdirSync(out, { recursive: true, withFileTypes: true })) {
    if (!e.isFile() || !/\.(html|css|webmanifest)$/.test(e.name)) continue
    const file = join(e.parentPath, e.name)
    if (file.startsWith(join(out, '_next'))) continue
    const before = readFileSync(file, 'utf8')
    const after = addBasePath(before, base, names)
    if (after !== before) {
      writeFileSync(file, after)
      changed++
    }
  }
  const index = join(out, 'search-index.json')
  const pages = JSON.parse(readFileSync(index, 'utf8'))
  writeFileSync(index, JSON.stringify(pages.map((p) => ({ ...p, url: base + p.url }))))
  console.log(`apply-base-path: ${base} added in ${changed} files`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
