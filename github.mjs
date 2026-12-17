// Downloads a list of repositories for the profile page to
// src/_data/github.json. Run with: pnpm run github
import { writeFile } from 'node:fs/promises'

const response = await fetch('https://api.github.com/users/omichelsen/repos', {
	headers: { 'User-Agent': 'ole.michelsen.dk' },
})
if (!response.ok) {
	throw new Error(`Fetching github.json failed: ${response.status}`)
}
const repos = await response.json()
const data = repos
	.filter(({ fork }) => !fork)
	.sort(({ watchers_count: a }, { watchers_count: b }) => b - a)
	.map(({ description, html_url, language, name, watchers_count }) => ({
		description,
		html_url,
		language,
		name,
		watchers_count,
	}))
await writeFile('./src/_data/github.json', `${JSON.stringify(data, null, 2)}\n`)
