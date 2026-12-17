import { writeFile } from 'node:fs/promises'
import gulp from 'gulp'
import autoprefixer from 'gulp-autoprefixer'
import cleanCSS from 'gulp-clean-css'
import gulpSass from 'gulp-sass'
import * as sassCompiler from 'sass'

const sass = gulpSass(sassCompiler)

const writeJson = async (file, url, options, transform) => {
	const response = await fetch(url, options)
	if (!response.ok) {
		throw new Error(`Fetching ${file} failed: ${response.status}`)
	}
	const data = transform(await response.json())
	await writeFile(`./src/_data/${file}`, `${JSON.stringify(data, null, 2)}\n`)
}

export const github = () =>
	writeJson(
		'github.json',
		'https://api.github.com/users/omichelsen/repos',
		{ headers: { 'User-Agent': 'ole.michelsen.dk' } },
		(res) =>
			res
				.filter(({ fork }) => !fork)
				.sort(({ watchers_count: a }, { watchers_count: b }) => b - a)
				.map(({ description, html_url, language, name, watchers_count }) => ({
					description,
					html_url,
					language,
					name,
					watchers_count,
				}))
	)

export const styles = () =>
	gulp
		.src([
			'./src/styles/index.scss',
			'./src/styles/404.scss',
			'./src/styles/countdown.scss',
			'./src/styles/home.scss',
			'./src/styles/portfolio.scss',
			'./src/styles/blog.scss',
			'./src/styles/photos.scss',
			'./src/styles/prism.scss',
			'./src/styles/tools.scss',
		])
		.pipe(sass().on('error', sass.logError))
		.pipe(autoprefixer())
		.pipe(cleanCSS())
		.pipe(gulp.dest('./src/styles'))

export const watch = () => gulp.watch('./src/styles/**/*.scss', styles)
