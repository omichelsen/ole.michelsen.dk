// validator.nu (the old Nu Html Checker host) now answers 502, and the
// official W3C service at validator.w3.org/nu/ rate-limits its GET
// ?doc= interface with 429s (measured roughly half of requests, even
// spaced seconds apart, and persistently from Netlify's shared egress
// IPs). POSTing the document itself is the checker's recommended
// service interface and is not throttled the same way, so fetch the
// page here and POST its HTML instead of asking W3C to fetch it.
const api = 'https://validator.w3.org/nu/?level=error&out=json'
const reportBase = 'https://validator.w3.org/nu/?level=error&doc='

const headers = {
  Accept: 'application/json',
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
}

const fail = (statusCode, message) => ({
  statusCode,
  headers,
  body: JSON.stringify({ error: message }),
})

// Async handler: callback-based handlers were removed in Node.js 24,
// which Netlify functions now run on (they 502 with
// Runtime.CallbackHandlerDeprecated).
exports.handler = async (event) => {
  const doc = event.queryStringParameters?.url
  if (!doc) {
    return fail(400, 'Missing url')
  }

  try {
    const page = await fetch(doc, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    })
    if (!page.ok) {
      // Pass the upstream status through (404 stays 404, not 502)
      return fail(page.status, `fetch ${doc}: ${page.status} ${page.statusText}`)
    }
    const html = await page.text()

    const res = await fetch(api, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'User-Agent': 'Mozilla/5.0',
      },
      body: html,
    })
    if (!res.ok) {
      // Pass 429 through as 429 so the client knows to wait and retry
      // instead of treating it as a hard failure.
      return fail(res.status, `validator: ${res.status} ${res.statusText}`)
    }

    const data = await res.json()
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        valid: data.messages.length ? 'Failed' : 'Passed',
        error: `${data.messages.length} error(s)`,
        report: `${reportBase}${encodeURIComponent(doc)}`,
      }),
    }
  } catch (err) {
    console.error(err.message)
    return fail(502, err.message)
  }
}
