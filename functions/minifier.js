const CleanCSS = require('clean-css')
const { minify } = require('terser')

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST' || !event.body) {
    return { statusCode: 406 }
  }

  const body = JSON.parse(event.body)

  let result

  if (body.js) {
    result = await minify(body.js)
  } else if (body.css) {
    const output = new CleanCSS().minify(body.css)
    if (output.errors[0]) {
      throw new Error(output.errors[0])
    }
    result = { code: output.styles }
  }

  return {
    statusCode: 200,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    },
    body: JSON.stringify({ output: result.code }),
  }
}
