import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vite-plus/test'

/* ―― » A ratchet on raw HTML. `{@html}` writes a string into the page unescaped: an XSS hole,
        unless the string is safe by construction. No lint rule reads component markup any more
        ( Oxlint sees a component's <script> only ), so this reads every component and holds the
        `{@html}` sites to the list below, each with why it's safe. A new one fails by name:
        list it here with its reason, where review will read it. */
const ALLOWED: Record<string, string> = {
	'lib/components/editor/RichEditor.svelte': 'renderRichText() output, escaped by construction',
	'lib/components/editor/RichText.svelte': 'renderRichText() output only',
	'lib/components/help/HelpSheet.svelte': 'the app’s own Markdown, rendered on the server',
	'lib/components/seo/Seo.svelte': 'JSON with every "<" escaped',
}

const SRC = path.resolve('src')

const components = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const full = path.join(dir, entry.name)

		return entry.isDirectory() ? components(full) : entry.name.endsWith('.svelte') ? [full] : []
	})

describe('raw HTML', () => {
	it('appears only where the list says why it is safe', () => {
		// One entry per {@html} ( Svelte allows `{ @html`, too ), so a second one in a listed file fails as well.
		const sites = components(SRC).flatMap((file) =>
			[...readFileSync(file, 'utf8').matchAll(/\{\s*@html\b/g)].map(() => path.relative(SRC, file).replaceAll('\\', '/')),
		)

		expect(sites.sort()).toEqual(Object.keys(ALLOWED).sort())
	})
})
