import { test, expect } from '@playwright/test'

test('site-root addresses gain the base path, everything else is left alone', async () => {
  const { addBasePath } = await import('../scripts/apply-base-path.mjs')
  const add = (s: string) =>
    addBasePath(s, '/repo', ['contact', 'wp-content', 'index.html', 'search-index.json'])

  expect(add('<a href="/contact/">')).toBe('<a href="/repo/contact/">')
  expect(add('<a href="/">')).toBe('<a href="/repo/">')
  expect(add('srcset="/wp-content/a.jpg 1x, /wp-content/b.jpg 2x"')).toBe(
    'srcset="/repo/wp-content/a.jpg 1x, /repo/wp-content/b.jpg 2x"'
  )
  expect(add('url(/wp-content/f.woff)')).toBe('url(/repo/wp-content/f.woff)')
  expect(add('["\\/wp-content\\/x.css"]')).toBe('["\\/repo\\/wp-content\\/x.css"]')
  expect(add('fetch("/search-index.json")')).toBe('fetch("/repo/search-index.json")')

  for (const same of [
    '<a href="../contact/">',
    '<a href="https://nj4israel.org/contact/">',
    '<script src="//cdn.example/wp-content/x.js">',
    '<br />',
  ])
    expect(add(same)).toBe(same)
})
