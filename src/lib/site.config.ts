// Written by integrate-clone-into-nextjs.mjs because this repo had no site.config.
// It exists only so the clone-derived sitemap can build absolute URLs.
export const siteConfig = { url: 'https://nj4israel.org' }

export function siteUrl(path = '/'): string {
  const base = siteConfig.url.replace(/\/$/, '')
  const p = path.startsWith('/') ? path : `/${path}`
  return p === '/' ? `${base}/` : `${base}${p}`
}
