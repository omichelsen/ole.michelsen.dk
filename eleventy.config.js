import ejsPlugin from '@11ty/eleventy-plugin-ejs'
import bundlePlugin from '@11ty/eleventy-plugin-bundle'
import pugPlugin from '@11ty/eleventy-plugin-pug'
import syntaxHighlight from '@11ty/eleventy-plugin-syntaxhighlight'
import autoprefixer from 'autoprefixer'
import CleanCSS from 'clean-css'
import path from 'path'
import postcss from 'postcss'
import * as sass from 'sass'

// SCSS entry points compiled on demand and inlined into each page's
// CSS bundle below. Cached per build; cleared on watch rebuilds.
const cssCache = new Map()
function compileCss(name) {
	if (!cssCache.has(name)) {
		const { css } = sass.compile(
			path.join(process.cwd(), `src/styles/${name}.scss`)
		)
		const prefixed = postcss([autoprefixer()]).process(css, {
			from: undefined,
		}).css
		cssCache.set(name, new CleanCSS().minify(prefixed).styles)
	}
	return cssCache.get(name)
}

export default function (eleventyConfig) {
	// Pug does not support paired shortcodes in this setup, so we add global CSS
	// to each page bundle here.
	eleventyConfig.addTransform('bundle-global-css', function (content) {
		if (!this.page?.url) return content
		if (
			!content.includes('/*__EleventyBundle:get:css:default:EleventyBundle__*/')
		) {
			return content
		}

		const cssManager = eleventyConfig.getBundleManagers?.().css
		if (!cssManager) return content

		const url = this.page.url
		cssManager.addToPage(url, compileCss('index'))
		if (url === '/404.html') cssManager.addToPage(url, compileCss('404'))
		if (url === '/tools/countdown/') {
			cssManager.addToPage(url, compileCss('countdown'))
		}
		if (url === '/') cssManager.addToPage(url, compileCss('home'))
		if (url.startsWith('/portfolio/')) {
			cssManager.addToPage(url, compileCss('portfolio'))
		}
		if (url.startsWith('/tools/'))
			cssManager.addToPage(url, compileCss('tools'))
		// Prism highlighting is used in blog posts, the base64 tool
		// and the CSP generator's raw field.
		if (
			url.startsWith('/blog/') ||
			url === '/tools/base64/' ||
			url === '/tools/csp/'
		) {
			cssManager.addToPage(url, compileCss('prism'))
		}
		if (url.startsWith('/blog/')) cssManager.addToPage(url, compileCss('blog'))
		if (url.startsWith('/photos/')) {
			cssManager.addToPage(url, compileCss('photos'))
		}
		return content
	})

	eleventyConfig.setQuietMode(true)

	eleventyConfig.addPlugin(bundlePlugin, { bundles: false })
	eleventyConfig.addBundle('css', { delayed: true })
	eleventyConfig.addPlugin(ejsPlugin)
	eleventyConfig.addPlugin(pugPlugin)
	eleventyConfig.addPlugin(syntaxHighlight)
	eleventyConfig.setChokidarConfig({
		usePolling: true,
		interval: 150,
	})

	eleventyConfig.addPassthroughCopy('src/_redirects')
	eleventyConfig.addPassthroughCopy('src/portfolio/mmt/site')
	eleventyConfig.addPassthroughCopy('src/scripts')
	eleventyConfig.addPassthroughCopy('src/viewsource')

	eleventyConfig.addWatchTarget('src/styles/**/*.scss')

	eleventyConfig.on('eleventy.beforeWatch', (changedFiles = []) => {
		if (changedFiles.some((file) => file.endsWith('.scss'))) {
			cssCache.clear()
		}
	})

	eleventyConfig.addCollection('blogDesc', (collectionApi) =>
		collectionApi
			.getAll()
			.filter(({ data: { tags = [] } }) => tags.includes('blog'))
			.sort((a, b) => {
				const ad = a.data.dateModified || a.data.date
				const bd = b.data.dateModified || b.data.date
				return ad < bd ? -1 : ad > bd ? 1 : 0
			})
			.reverse()
	)

	return {
		dir: {
			input: 'src',
			output: 'public',
		},
		templateFormats: [
			'avif',
			'css',
			'ejs',
			'gif',
			'htaccess',
			'htm',
			'html',
			'ico',
			'jpg',
			'md',
			'mp3',
			'mp4',
			'ogg',
			'php',
			'png',
			'pug',
			'svg',
			'txt',
			'webm',
			'webp',
			'xml',
			'zip',
		],
	}
}
