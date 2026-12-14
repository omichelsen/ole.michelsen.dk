const http = require('http')
const https = require('https')

const protocol = (url) => (url.startsWith('https') ? https : http)

const fetchRaw = (url) =>
  new Promise((resolve, reject) => {
    protocol(url)
      .get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
        if (res.statusCode !== 200) {
          res.resume()
          const err = new Error(
            `fetch ${url}: ${res.statusCode} ${res.statusMessage}`
          )
          err.status = res.statusCode
          return reject(err)
        }

        let raw = ''
        res.setEncoding('utf8')
        res.on('data', (chunk) => (raw += chunk))
        res.on('end', () => resolve(raw))
      })
      .on('error', (err) => reject(err))
  })

const parseUrlsFromXml = (xml) =>
  [...xml.matchAll(/<loc>(.+?)<\/loc>/gi)].map(([, g1]) => g1)

const parseUrlsFromTxt = (txt) =>
  [...txt.matchAll(/(https?:\/\/.+?)$/gim)].map(([, g1]) => g1)

// Async handler: callback-based handlers were removed in Node.js 24,
// which Netlify functions now run on (they 502 with
// Runtime.CallbackHandlerDeprecated).
exports.handler = async (event) => {
  const url = event.queryStringParameters?.url
  if (!url) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Missing url' }) }
  }

  try {
    const data = await fetchRaw(url)
    const response = data.includes('<?xml')
      ? parseUrlsFromXml(data)
      : parseUrlsFromTxt(data)

    return {
      statusCode: 200,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify(response),
    }
  } catch (err) {
    console.error(err.message)
    return {
      // Pass the upstream status through (404 stays 404, not 502)
      statusCode: err.status || 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ error: err.message }),
    }
  }
}
