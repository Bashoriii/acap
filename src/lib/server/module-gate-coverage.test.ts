import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vite-plus/test'
import { routeOwner } from '#config/modules.js'

/* ―― » Optional module boundaries:
        - Core code imports mail and notifications only through their gate.ts.
        - Admin nav items for module-owned routes carry the matching `module` tag.
        - SvelteKit 3 subpath imports (#lib/…, #config/…, #theme) only, never $lib/. */
const SRC = path.resolve('src')

const walk = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const full = path.join(dir, entry.name)

		if (entry.isDirectory()) {
			return walk(full)
		}

		return /\.(ts|svelte)$/.test(entry.name) && !entry.name.includes('.test.') ? [full] : []
	})

const files = walk(SRC).map((file) => ({
	rel: path.relative(SRC, file).replaceAll('\\', '/'),
	source: readFileSync(file, 'utf8'),
}))

const routeIdFor = (rel: string): string | null => {
	if (!rel.startsWith('routes/')) {
		return null
	}

	const folder = path.posix.dirname(rel.slice('routes/'.length))

	return folder === '.' ? '/' : `/${folder}`
}

const directModuleBypass = (mod: 'mail' | 'notifications'): string[] => {
	const pattern = new RegExp(`from\\s+['"]#lib/server/${mod}/(?!gate\\.js['"])[^'"]+['"]`)

	return files
		.filter((file) => {
			if (file.rel.startsWith(`lib/server/${mod}/`) || file.rel.startsWith('routes/(dev)/')) {
				return false
			}

			if (routeOwner(routeIdFor(file.rel)) === mod) {
				return false
			}

			return pattern.test(file.source)
		})
		.map((file) => file.rel)
}

describe('module gate and import coverage', () => {
	it('routes mail calls outside the mail module through #lib/server/mail/gate.js', () => {
		expect(directModuleBypass('mail')).toEqual([])
	})

	it('routes notifications calls outside the notifications module through #lib/server/notifications/gate.js', () => {
		expect(directModuleBypass('notifications')).toEqual([])
	})

	it('tags every module-owned nav item in app/+layout.svelte with its module id', () => {
		const layout = readFileSync(path.join(SRC, 'routes/app/+layout.svelte'), 'utf8')
		const items = [...layout.matchAll(/\{[^{}]*\bhref:\s*'([^']+)'[^{}]*\}/g)]
		const missing: string[] = []

		for (const match of items) {
			const [block, href] = match
			const owner = routeOwner(href)

			if (owner && !new RegExp(`\\bmodule:\\s*'${owner}'`).test(block)) {
				missing.push(`${href} -> expected module: '${owner}'`)
			}
		}

		expect(missing).toEqual([])
	})

	it('uses subpath imports (#lib/…) rather than $lib/', () => {
		const legacy = files.filter((file) => /['"]\$lib\//.test(file.source)).map((file) => file.rel)

		expect(legacy).toEqual([])
	})
})
