import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vite-plus/test'

/* ―― » Visual token invariants from DESIGN.md:
        - No !important outside reduced-motion overrides.
        - No --radius: definition outside app.css and palettes.css.
        - No raw colours in components/routes (tokens only). */
const IMPORTANT_ALLOWLIST: Record<string, string> = {
	'lib/layout/sidebar-motion.css': 'prefers-reduced-motion transition/animation zeroing',
}

const RADIUS_DEF_ALLOWLIST = new Set(['app.css', 'lib/styles/palettes.css'])

const RAW_COLOR_ALLOWLIST: Record<string, string> = {
	'lib/components/media/MediaLightbox.svelte': 'dark-room lightbox overlay palette',
	'lib/components/social/SocialIcon.svelte': 'official Google brand SVG fill colours',
	'routes/app/settings/appearance/+page.svelte': 'palette catalog swatch contrast border (DESIGN.md exception)',
	'routes/app/settings/mail/[key]/+page.svelte': 'email preview iframe paper background (bg-white)',
}

const SRC = path.resolve('src')

const walk = (dir: string, predicate: (rel: string) => boolean): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const full = path.join(dir, entry.name)
		const rel = path.relative(SRC, full).replaceAll('\\', '/')

		if (entry.isDirectory()) {
			if (rel === 'lib/components/ui' || rel.startsWith('routes/(dev)')) {
				return []
			}

			return walk(full, predicate)
		}

		if (entry.name.includes('.test.') || !predicate(rel)) {
			return []
		}

		return [full]
	})

const styleFiles = walk(SRC, (rel) => /\.(css|svelte)$/.test(rel) && !/^lib\/styles\/style-[^/]+\.css$/.test(rel))
const uiFiles = walk(SRC, (rel) => (rel.startsWith('lib/components/') || rel.startsWith('routes/')) && rel.endsWith('.svelte'))

const RAW_COLOR =
	/(?:#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|\b(?:bg|text|border)-(?:red|blue|green|yellow|purple|pink|orange|indigo|teal|cyan|emerald|amber|rose|slate|gray|zinc|neutral|stone|white|black)(?:-\d{2,3})?(?:\/\d{1,3})?\b)/

describe('design token coverage', () => {
	it('forbids !important outside documented reduced-motion overrides', () => {
		const hits = styleFiles.filter((file) => /!important\b/.test(readFileSync(file, 'utf8'))).map((file) => path.relative(SRC, file).replaceAll('\\', '/'))

		expect(hits.filter((rel) => !IMPORTANT_ALLOWLIST[rel])).toEqual([])
		expect(Object.keys(IMPORTANT_ALLOWLIST).filter((rel) => !hits.includes(rel))).toEqual([])
	})

	it('forbids --radius definitions outside app.css and palettes.css', () => {
		const hits = styleFiles
			.filter((file) => /(?:^|[\s;{])--radius\s*:/.test(readFileSync(file, 'utf8')))
			.map((file) => path.relative(SRC, file).replaceAll('\\', '/'))

		expect(hits.filter((rel) => !RADIUS_DEF_ALLOWLIST.has(rel))).toEqual([])
	})

	it('forbids raw colours in components and routes outside documented exceptions', () => {
		const hits = uiFiles.filter((file) => RAW_COLOR.test(readFileSync(file, 'utf8'))).map((file) => path.relative(SRC, file).replaceAll('\\', '/'))

		expect(hits.filter((rel) => !RAW_COLOR_ALLOWLIST[rel])).toEqual([])
		expect(Object.keys(RAW_COLOR_ALLOWLIST).filter((rel) => !hits.includes(rel))).toEqual([])
	})
})
