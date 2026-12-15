import { minify } from 'terser'

const MASONRY_URL =
  'https://cdnjs.cloudflare.com/ajax/libs/masonry/4.1.0/masonry.pkgd.min.js'

export default async function () {
  const response = await fetch(MASONRY_URL)
  if (!response.ok) {
    throw new Error(
      `Failed to fetch Masonry from ${MASONRY_URL}: ${response.status} ${response.statusText}`
    )
  }
  const text = await response.text()

  const result = await minify(text, {
    compress: true,
    mangle: true,
    format: {
      comments: false,
    },
  })

  return result.code
}
