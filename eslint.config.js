import config from 'eslint-config-omichelsen'

export default [
	...config,
	{
		ignores: [
			'public/**',
			'src/portfolio/mmt/**',
			// Vendored third-party scripts.
			'src/scripts/*.min.js',
			'src/scripts/jquery.countdown-1.0.js',
			// javascript: label is the point of a bookmarklet.
			'src/scripts/bookmarklet.js',
		],
	},
	{
		files: ['functions/**/*.js'],
		languageOptions: { sourceType: 'commonjs' },
	},
	{
		// Called from inline onchange handlers in the Pug templates.
		files: ['src/scripts/base64.js', 'src/scripts/csp.js'],
		rules: {
			'@typescript-eslint/no-unused-vars': [
				'error',
				{ varsIgnorePattern: '^(handleFiles|onFileChange|onRadioChange)$' },
			],
		},
	},
	{
		// Globals provided by other script tags on the page.
		files: ['src/scripts/countdown.js'],
		languageOptions: {
			globals: { $: 'readonly', moment: 'readonly' },
		},
	},
	{
		files: ['src/scripts/travel-map.js'],
		languageOptions: {
			globals: {
				Masonry: 'readonly',
				google: 'readonly',
				locations: 'readonly',
				markerClusterer: 'readonly',
			},
		},
	},
]
