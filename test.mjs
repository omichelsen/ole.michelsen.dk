// Link checker for the built site in public/, replacing htmlproofer
// (and the Ruby/Bundler dependency that came with it).
//
// Checks, mirroring the old test.sh flags:
// - internal href/src/srcset targets exist on disk
// - external URLs do not return 4xx (except 400/401, and 429:
//   rate-limited is not broken)
// - <img> tags have an alt attribute (empty alt is fine)
// Ignores the archived mmt site and npmjs, which sits behind a
// Cloudflare JS challenge and 403s every non-browser client.

import { existsSync, readFileSync } from 'fs'
import { glob } from 'fs/promises'
import path from 'path'

const root = 'public'
const ignoreFiles = /\/mmt\/site\//
const ignoreUrls = /www\.npmjs\.(com|org)/
const ignoreStatus = new Set([400, 401, 429])
const concurrency = 10

const failures = new Set()
const external = new Map() // url -> Set of source pages

function fail(page, message) {
  failures.add(`${page}: ${message}`)
}

function checkInternal(page, ref) {
  const url = new URL(ref, `https://example.com/${page}`)
  const pathname = decodeURIComponent(url.pathname)
  const file = path.join(root, pathname)
  if (
    !existsSync(file) &&
    !existsSync(path.join(file, 'index.html')) &&
    !existsSync(`${file}.html`)
  ) {
    fail(page, `missing internal target ${ref}`)
  }
}

function collect(page, ref) {
  if (!ref || ref.startsWith('#')) return
  if (/^(mailto|tel|data|javascript):/.test(ref)) return
  if (/^https?:\/\//.test(ref)) {
    if (ignoreUrls.test(ref)) return
    if (!external.has(ref)) external.set(ref, new Set())
    external.get(ref).add(page)
  } else {
    checkInternal(page, ref)
  }
}

for await (const file of glob(`${root}/**/*.html`)) {
  const page = file.slice(root.length + 1)
  if (ignoreFiles.test(`/${page}`)) continue
  const html = readFileSync(file, 'utf8')

  for (const [, ref] of html.matchAll(/\b(?:href|src)="([^"]*)"/g)) {
    collect(page, ref)
  }
  for (const [, srcset] of html.matchAll(/\bsrcset="([^"]*)"/g)) {
    for (const candidate of srcset.split(',')) {
      collect(page, candidate.trim().split(/\s+/)[0])
    }
  }
  for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\balt=/.test(tag)) fail(page, `img without alt: ${tag.slice(0, 80)}`)
  }
}

async function checkExternal(url) {
  const options = {
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; link checker)' },
  }
  let response = await fetch(url, { ...options, method: 'HEAD' })
  if (response.status >= 400) {
    // Some servers mishandle HEAD (support.google.com 404s it);
    // only trust a failure that a GET confirms.
    await response.body?.cancel()
    response = await fetch(url, { ...options, method: 'GET' })
  }
  await response.body?.cancel()
  return response.status
}

const urls = [...external.keys()]
let index = 0
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (index < urls.length) {
      const url = urls[index++]
      const pages = [...external.get(url)].join(', ')
      try {
        const status = await checkExternal(url)
        if (status >= 400 && status < 500 && !ignoreStatus.has(status)) {
          fail(pages, `${status} ${url}`)
        }
      } catch (error) {
        fail(pages, `${error.cause?.code ?? error.name} ${url}`)
      }
    }
  })
)

console.log(
  `Checked ${urls.length} external URLs, ${failures.size} failures`
)
for (const failure of [...failures].sort()) console.log(`  ${failure}`)
process.exit(failures.size ? 1 : 0)
