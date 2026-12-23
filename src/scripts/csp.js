// Descriptions for directives that are not in the initial field list;
// a row is added for them when they appear in the raw config.
var extraDescriptions = {
	'base-uri': 'URLs that can be used in the <base> element.',
	'block-all-mixed-content':
		'Prevents loading any assets using HTTP when the page is loaded using HTTPS.',
	'child-src':
		'Sources for nested browsing contexts and workers. Deprecated in favor of frame-src and worker-src.',
	'fenced-frame-src':
		'Sources for nested browsing contexts loaded using <fencedframe>.',
	'form-action': 'URLs that can be used as the target of form submissions.',
	'frame-ancestors':
		'Valid parents that may embed a page using <frame>, <iframe>, <object> or <embed>.',
	'manifest-src': 'Sources for application manifest files.',
	'navigate-to': 'URLs that the document can navigate to.',
	'prefetch-src':
		'Sources for resources loaded using <link rel="prefetch">. Deprecated; use default-src.',
	'plugin-types':
		'Valid MIME types for plugins invoked by <object> and <embed>.',
	'report-to': 'Reporting group name for CSP violation reports.',
	'report-uri':
		'URL where the browser sends CSP violation reports. Deprecated in favor of report-to.',
	'require-sri-for':
		'Requires Subresource Integrity for scripts and/or styles on the page.',
	'require-trusted-types-for':
		'Enforces Trusted Types for DOM XSS injection sinks.',
	sandbox:
		'Enables a sandbox for the requested resource, similar to the <iframe> sandbox attribute.',
	'script-src-attr': 'Sources for inline event handlers.',
	'script-src-elem': 'Sources for <script> elements.',
	'style-src-attr': 'Sources for inline style attributes.',
	'style-src-elem':
		'Sources for <style> elements and stylesheet <link> elements.',
	'trusted-types': 'Allowlist of Trusted Types policy names.',
	'upgrade-insecure-requests':
		'Instructs browsers to rewrite HTTP URLs to HTTPS before fetching them.',
	'worker-src': 'Sources for Worker, SharedWorker and ServiceWorker scripts.',
}

var format = 'apache'
var elmOutput, elmHighlight

function fieldElements() {
	return Array.from(document.querySelectorAll('#csp-list textarea'))
}

function addField(directive) {
	var row = document.createElement('div')
	row.className = 'csp-row'

	var dt = document.createElement('dt')
	var label = document.createElement('label')
	label.htmlFor = directive
	label.textContent = directive
	dt.appendChild(label)

	var dd = document.createElement('dd')
	var textarea = document.createElement('textarea')
	textarea.className = 'auto-grow'
	textarea.name = directive
	textarea.id = directive
	textarea.rows = 1
	textarea.spellcheck = false
	textarea.addEventListener('input', onInputChange)
	dd.appendChild(textarea)

	var description = document.createElement('dd')
	description.className = 'csp-description'
	description.textContent = extraDescriptions[directive] || ''

	row.append(dt, dd, description)
	document.getElementById('csp-list').appendChild(row)
	return textarea
}

function fieldFor(directive) {
	return document.getElementById(directive) || addField(directive)
}

// Parse a policy string ("default-src 'self'; img-src https: ...")
// into an object. Valueless directives map to ''.
function parsePolicy(policy) {
	var obj = {}
	var segments = policy.split(';')
	segments.forEach(function (item, index) {
		var parts = item.trim().split(/\s+/).filter(Boolean)
		if (!parts.length) return
		var directive = parts[0].toLowerCase()
		// While typing in the raw field, the last segment may be a
		// half-typed directive name; don't create a row for it until
		// it is a known directive or terminated by a value or ';'.
		var isLast = index === segments.length - 1
		var known =
			directive in extraDescriptions || document.getElementById(directive)
		if (isLast && parts.length === 1 && !known && !/;\s*$/.test(policy)) {
			return
		}
		obj[directive] = parts.slice(1).join(' ')
	})
	return obj
}

function fillInput(config) {
	if (!config) return
	fieldElements().forEach(function (elm) {
		elm.value = ''
		delete elm.dataset.present
	})
	Object.keys(config).forEach(function (directive) {
		var elm = fieldFor(directive)
		elm.value = config[directive].replace(/\s+/g, '\n')
		elm.dataset.present = 'true'
	})
}

function parseConfig(pattern, config) {
	var match = pattern.exec(config)
	if (match && match.length > 0) {
		return parsePolicy(match[1])
	}
}

function parseApache(config) {
	var pattern =
		/^\s*Header\s(?:always\s)?(?:set|append|merge|add)\sContent-Security-Policy\s"(.+)"/im
	fillInput(parseConfig(pattern, config))
	setRadioChecked('apache')
}

function parseNginx(config) {
	var pattern = /^\s*add_header\sContent-Security-Policy\s"(.+)"/im
	fillInput(parseConfig(pattern, config))
	setRadioChecked('nginx')
}

function parseIis(config) {
	var pattern = /<add name="Content-Security-Policy" value="(.+)"/im
	fillInput(parseConfig(pattern, config))
	setRadioChecked('iis')
}

function parseFile(file, result) {
	var config = window.atob(result.substr(result.indexOf(',') + 1))
	parseRaw(config, true)
}

function onFileChange(files) {
	if (files.length === 0) return

	var file = files[0]
	var reader = new FileReader()

	reader.onloadend = function () {
		parseFile(file, reader.result)
	}

	reader.readAsDataURL(file)
}

function setRadioChecked(value) {
	format = value
	var elm = document.querySelector(`input[value=${value}]`)
	elm.checked = true
}

function formatInput(text) {
	return text.split(/\s+/).filter(Boolean).sort().join(' ')
}

function formatOutput(outputList) {
	if (format === 'apache') {
		return formatApache(outputList)
	} else if (format === 'nginx') {
		return formatNginx(outputList)
	} else if (format === 'iis') {
		return formatIis(outputList)
	}
}

function formatApache(cspList) {
	return `Header set Content-Security-Policy "${cspList.join('; ')}"`
}

function formatNginx(cspList) {
	return `add_header Content-Security-Policy "${cspList.join('; ')}"`
}

function formatIis(cspList) {
	return `<add name="Content-Security-Policy" value="${cspList.join('; ')}" />`
}

function onRadioChange(radio) {
	format = radio.value
	onInputChange()
}

// Fields -> raw. Rewrites the raw field in the selected format.
function onInputChange() {
	var outputList = fieldElements()
		.map(function (curr) {
			var val = formatInput(curr.value)
			if (val.length) {
				return `${curr.id} ${val}`
			}
			if (curr.dataset.present) {
				return curr.id
			}
		})
		.filter(function (item) {
			return !!item
		})
	elmOutput.value = formatOutput(outputList)
	highlight()
}

// Raw -> fields. Accepts a bare policy string or an Apache, nginx or
// IIS config line. The raw text itself is left untouched while typing.
function parseRaw(text, updateRaw) {
	if (/^\s*Header\s/im.test(text)) {
		parseApache(text)
	} else if (/add_header\s+Content-Security-Policy/i.test(text)) {
		parseNginx(text)
	} else if (/name="Content-Security-Policy"/i.test(text)) {
		parseIis(text)
	} else {
		fillInput(parsePolicy(text.replace(/^Content-Security-Policy:\s*/i, '')))
	}
	if (updateRaw) {
		onInputChange()
	} else {
		highlight()
	}
}

// Syntax coloring for the raw field: a highlighted <pre> behind a
// transparent textarea, using the same Prism token classes and theme
// as the blog code blocks. Prism has no CSP grammar, so directives,
// quoted keywords and punctuation are tokenized here.
function highlight() {
	var text = elmOutput.value
	var html = text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(
			/(^|[\s;"])([a-z][a-z0-9-]*-src(?:-[a-z]+)?|base-uri|block-all-mixed-content|form-action|frame-ancestors|navigate-to|plugin-types|report-to|report-uri|require-sri-for|require-trusted-types-for|sandbox|trusted-types|upgrade-insecure-requests)(?=[\s;"]|$)/g,
			'$1<span class="token property">$2</span>'
		)
		.replace(
			/'(self|none|unsafe-inline|unsafe-eval|unsafe-hashes|strict-dynamic|report-sample|wasm-unsafe-eval)'/g,
			'<span class="token string">\'$1\'</span>'
		)
		.replace(/;/g, '<span class="token punctuation">;</span>')
	// Trailing space keeps the pre height in sync when text ends in a newline.
	elmHighlight.innerHTML = html + ' '
}

function init() {
	elmOutput = document.getElementById('csp-output')
	elmHighlight = document.querySelector('#csp-highlight code')

	elmOutput.addEventListener('input', function () {
		parseRaw(elmOutput.value, false)
	})
	elmOutput.addEventListener('scroll', function () {
		var pre = document.getElementById('csp-highlight')
		pre.scrollTop = elmOutput.scrollTop
		pre.scrollLeft = elmOutput.scrollLeft
	})

	fieldElements().forEach(function (elm) {
		elm.addEventListener('input', onInputChange)
	})

	fillInput({
		'default-src': "'self'",
	})
	onInputChange()
}

document.addEventListener('DOMContentLoaded', init)
