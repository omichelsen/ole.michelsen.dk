const apiSitemap = '/.netlify/functions/validator-sitemap'
// W3C serves Access-Control-Allow-Origin: *, so validation runs
// client-side. Only the sitemap fetch still needs a function, since
// arbitrary sites don't send CORS headers for their sitemap files.
const apiValidator = 'https://validator.w3.org/nu/?level=error&out=json&doc='

const delay = 1000
const requestLimit = 100000

const imgLoading = '<img src="/images/loading.gif" height="11" width="16">'

document.addEventListener('DOMContentLoaded', () => {
  document.querySelector('#validator').addEventListener('submit', (event) => {
    event.preventDefault()

    toggleSubmitButton(true)

    document.querySelector(
      '#results'
    ).innerHTML = `<tr><td class="c" colspan="3">Processing sitemap...<br>${imgLoading}</td></tr>`

    const url = document.querySelector('#sitemapuri').value
    getJson(`${apiSitemap}?url=${encodeURIComponent(url)}`)
      .then(handleResponse)
      .catch(handleError)
  })
})

const handleError = (err) => {
  // No data was returned, so display error message and reenable submit for retry
  document.querySelector(
    '#results td:first-child'
  ).innerHTML = `<span style="color:#B00">Sitemap could not be parsed - wrong URI?</span><br><span style="color:#999">${err.message}</span>`
  toggleSubmitButton(false)
}

const handleResponse = async (data = []) => {
  document.querySelector('#results').innerHTML = data
    .map(
      (value, index) =>
        `<tr><td class="r">${index + 1}</td><td>${value}</td>` +
        `<td class="c" id="loading${index}">${
          index < requestLimit ? imgLoading : 'Deferred'
        }</td></tr>`
    )
    .join('')

  // Validate sequentially, not all on timers: W3C rate-limits bursts
  // with 429s, and a queue lets a retry pause the batch instead of
  // piling more requests onto an already throttled service.
  for (const [index, value] of data.entries()) {
    if (index >= requestLimit) {
      break
    }
    await validate(index, value)
    await new Promise((resolve) => setTimeout(resolve, delay))
  }

  toggleSubmitButton(false)
}

const validate = async (index, uri) => {
  try {
    const data = await getJsonWithRetry(
      `${apiValidator}${encodeURIComponent(uri)}`
    )
    const errors = data.messages.length
    const report =
      apiValidator.replace('&out=json', '') + encodeURIComponent(uri)
    document.querySelector(`#loading${index}`).innerHTML = `<a href="${
      report
    }" target="_blank" rel="noopener noreferrer" style="color:${
      errors ? '#B00' : '#006400'
    }">${errors ? `${errors} error(s)` : 'Passed'}</a>`
  } catch (err) {
    // Show the failure instead of leaving the spinner (and the
    // disabled submit button) stuck forever
    document.querySelector(
      `#loading${index}`
    ).innerHTML = `<span style="color:#B00">${err.message}</span>`
  }
}

// W3C rate-limits bursts with 429; wait and retry instead of failing
// the whole batch run. Its 429 responses carry no CORS header, so in
// a browser they surface as an opaque fetch TypeError with no status
// - retry those too.
const getJsonWithRetry = async (url, attempt = 0) => {
  try {
    return await getJson(url)
  } catch (err) {
    if ((err.status && err.status !== 429) || attempt >= 4) {
      throw err
    }
    await new Promise((resolve) => setTimeout(resolve, 10000))
    return getJsonWithRetry(url, attempt + 1)
  }
}

const toggleSubmitButton = (disabled = false) =>
  (document.querySelector('input[type=submit]').disabled = disabled)

const getJson = async (url) => {
  const res = await fetch(url)
  if (!res.ok) {
    // Functions return {error: "..."} - show that, it says what
    // actually failed (e.g. the upstream 404) instead of a bare status
    const data = await res.json().catch(() => null)
    const err = new Error(data?.error || `${res.status} ${res.statusText}`)
    err.status = res.status
    throw err
  }
  return res.json()
}
