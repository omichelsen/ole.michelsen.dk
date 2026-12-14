const https = require('https')

// validator.nu (the old Nu Html Checker host) now answers 502; the
// official W3C service serves the same API at validator.w3.org/nu/.
const api = 'https://validator.w3.org/nu/?level=error&out=json&doc='

const fetchJson = (url) =>
  new Promise((resolve, reject) => {
    https
      .get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
        if (res.statusCode !== 200) {
          res.resume()
          return reject(
            new Error(
              `fetch statusCode=${res.statusCode} statusMessage=${res.statusMessage}`
            )
          )
        }

        let raw = ''
        res.setEncoding('utf8')
        res.on('data', (chunk) => (raw += chunk))
        res.on('end', () => resolve(JSON.parse(raw)))
      })
      .on('error', (err) => reject(err))
  })

// Async handler: callback-based handlers were removed in Node.js 24,
// which Netlify functions now run on (they 502 with
// Runtime.CallbackHandlerDeprecated).
exports.handler = async (event) => {
  const doc = event.queryStringParameters?.url
  if (!doc) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Missing url' }) }
  }

  // queryStringParameters arrive decoded, so re-encode before appending,
  // otherwise a doc URL with its own query string breaks the API call.
  const url = `${api}${encodeURIComponent(doc)}`

  try {
    const data = await fetchJson(url)
    const response = {
      valid: data.messages.length ? 'Failed' : 'Passed',
      error: `${data.messages.length} error(s)`,
      report: url.replace('&out=json', ''),
    }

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
      statusCode: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ error: err.message }),
    }
  }
}
