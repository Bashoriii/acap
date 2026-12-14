import { fileURLToPath } from 'node:url'
import { includeIgnoreFile } from '@eslint/compat'
import js from '@eslint/js'
import svelte from 'eslint-plugin-svelte'
import { defineConfig } from 'eslint/config'
import globals from 'globals'
import ts from 'typescript-eslint'
import { compilerOptions } from './config/kit.ts'

/* ―― » The recommended correctness rules of typescript-eslint and eslint-plugin-svelte. Style
        is Oxfmt's ( .oxfmtrc.json ), not a lint rule's. A rule switched off below says why. */
export default defineConfig(
	includeIgnoreFile(fileURLToPath(new URL('./.gitignore', import.meta.url))),
	{
		// Vendored ( shadcn-svelte's own style, synced by `bun run sync:ui`; the agent skills ) or generated.
		ignores: [
			'src/lib/components/ui/**',
			'src/lib/hooks/is-mobile.svelte.ts',
			'src/lib/paraglide/**',
			'src/lib/server/db/generated/**',
			'.claude/**',
			'.skills/**',
			'graphify-out/**'
		]
	},
	js.configs.recommended,
	...ts.configs.recommended,
	...svelte.configs.recommended,
	{
		languageOptions: { globals: { ...globals.browser, ...globals.node } },
		rules: {
			// TypeScript checks names; this rule can't see its globals ( typescript-eslint's advice ).
			'no-undef': 'off',
			// `_` marks a parameter kept for its position: ( _, index ) => …
			'@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
			// Resolving every href through $app/paths: the app is served from /, not a sub-path.
			'svelte/no-navigation-without-resolve': 'off',
			// svelte-check reports the compiler's warnings, and is the judge of which svelte-ignore
			// comments are still needed; this rule disagrees with it about state_referenced_locally.
			'svelte/no-unused-svelte-ignore': 'off',
			// Flags every Map, Set and URLSearchParams in a component, the many that are deliberately
			// not reactive ( a module-level cache, a URL built and thrown away ) included.
			'svelte/prefer-svelte-reactivity': 'off',
			// {' '} keeps a space at the edge of a block, where a bare space wouldn't survive.
			'svelte/no-useless-mustaches': 'off'
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: { parserOptions: { projectService: true, extraFileExtensions: ['.svelte'], parser: ts.parser, svelteConfig: { compilerOptions } } },
		rules: {
			// A $bindable() prop's default is "assigned" and then assigned again: not useless.
			'no-useless-assignment': 'off'
		}
	}
)
