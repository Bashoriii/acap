import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vite-plus/test'

/* ―― » Vite, Vitest and vite-plus are one pinned set: vite-plus names the exact vite ( its core )
        and vitest it was tested with, and package.json repeats them, in devDependencies and in
        overrides. Bumping one alone ( bun update --latest, a bot ) fails here by name instead of
        running a mixed toolchain. Move them together, with vp migrate ( GEMINI.md ). */
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
const project = read('package.json')
const vitePlus = read('node_modules/vite-plus/package.json')

describe('toolchain pins', () => {
	it('match the vite and vitest that vite-plus was built with', () => {
		const { vite, vitest } = vitePlus.dependencies

		expect({
			'vite-plus': project.devDependencies['vite-plus'],
			vite: project.devDependencies.vite,
			vitest: project.devDependencies.vitest,
			'@vitest/browser-playwright': project.devDependencies['@vitest/browser-playwright'],
			'@vitest/coverage-v8': project.devDependencies['@vitest/coverage-v8'],
			'overrides.vite': project.overrides.vite,
			'overrides.vitest': project.overrides.vitest,
		}).toEqual({
			'vite-plus': vitePlus.version,
			vite,
			vitest,
			'@vitest/browser-playwright': vitest,
			'@vitest/coverage-v8': vitest,
			'overrides.vite': vite,
			'overrides.vitest': vitest,
		})
	})
})
