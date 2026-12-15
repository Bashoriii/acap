import path from 'node:path'
import { paraglideVitePlugin } from '@inlang/paraglide-js'
import { sveltekit } from '@sveltejs/kit/vite'
import tailwindcss from '@tailwindcss/vite'
import { playwright } from 'vite-plus/test/browser-playwright'
import { loadEnv, defineConfig, type ViteUserConfig as UserConfig, lazyPlugins } from 'vite-plus'
import { kitOptions } from './config/kit.ts'
import { loadClient, modules } from './config/vite.ts'

// Neither formatted nor linted: vendored ( shadcn-svelte's own style, synced by `bun run sync:ui`;
// the agent skills and the skills CLI's lockfile ) or generated.
const notOurs = [
	'skills-lock.json',
	'src/lib/components/ui/**',
	'src/lib/hooks/is-mobile.svelte.ts',
	'src/lib/paraglide/**',
	'src/lib/server/db/generated/**',
	'.claude/**',
	'.agents/**',
	'.skills/**',
	'graphify-out/**',
]

// The plugins come with the client ( see the bottom ); the rest is the same for every build.
const config: UserConfig = {
	// Not source: agent skills ( Windows can't rename a folder the watcher holds open, which
	// breaks `skilld install` ) and uploaded media ( every upload would wake the watcher ).
	// Anchored to this checkout: a git worktree under .claude/worktrees/ is source to its own
	// dev server.
	server: {
		watch: { ignored: ['.skills', '.claude', '.agents', 'uploads'].map((dir) => `${process.cwd().replaceAll('\\', '/')}/${dir}/**`) },
	},
	optimizeDeps: {
		// Plain-JS deps declared up front, so the first visit to a page that uses them
		// doesn't trigger a re-optimize + reload that swallows the click. Never list Svelte
		// component libs ( bits-ui … ): a pre-bundle inlines a second Svelte runtime.
		// The exception, svelte-tiptap: found late, it was bundled apart from the @tiptap/*
		// above, and the first editor page after a cold start met two ProseMirrors ( "Adding
		// different instances of a keyed plugin" ) until reloaded.
		include: [
			'@tanstack/svelte-table > @tanstack/table-core',
			'@internationalized/date',
			'clsx',
			'tailwind-merge',
			'tailwind-variants',
			'better-auth/plugins/access',
			'better-auth/plugins/admin/access',
			'@tiptap/core',
			'@tiptap/starter-kit',
			'@tiptap/extension-image',
			'@tiptap/extension-text-align',
			'@tiptap/extension-typography',
			'@tiptap/extensions',
			'@tiptap/static-renderer/pm/html-string',
			'svelte-tiptap',
			'd3-scale',
		],
		// Per-icon deep imports: pre-bundling them re-optimizes on every new icon.
		exclude: ['@lucide/svelte'],
	},
	test: {
		/* ―― » Two projects, picked by file name:
		          *.test.ts         → `server`: Node, fast — logic, stores, loaders, endpoints
		          *.svelte.test.ts  → `client`: real Chromium — components, DOM, focus, motion
		        See "Testing" in README.md. */
		projects: [
			{
				extends: true,
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.test.ts'],
					exclude: ['src/**/*.svelte.test.ts'],
					setupFiles: ['./src/lib/test/setup.ts'],
					// Quiet logs: a test that cares spies on `log` ( src/lib/server/log.ts ).
					env: { LOG_LEVEL: 'silent' },
				},
			},
			{
				extends: true,
				test: {
					name: 'client',
					include: ['src/**/*.svelte.test.ts'],
					browser: {
						enabled: true,
						headless: true,
						// Desktop by default; a test can switch with page.viewport( w, h ).
						viewport: { width: 1280, height: 800 },
						provider: playwright(),
						instances: [{ browser: 'chromium' }],
					},
					setupFiles: ['./vitest-setup-client.ts', './src/lib/test/setup.ts'],
				},
			},
		],
		coverage: {
			provider: 'v8',
			reporter: ['text-summary', 'html'],
			include: ['src/**/*.{ts,svelte}'],
			exclude: [
				'src/**/*.test.ts',
				'src/**/index.ts',
				'src/**/*.d.ts',
				'src/lib/test/**',
				'src/lib/paraglide/**',
				// Vendored shadcn-svelte primitives: upstream's to test.
				'src/lib/components/ui/**',
				// The playground is a demo, not product code.
				'src/routes/(dev)/**',
			],
		},
	},
	/* ―― » Oxfmt owns the style: `bun run lint:fix` writes it, `bun run lint` checks it. Every
	        type it knows: JS, TS, Svelte, Markdown, JSON, YAML, CSS and HTML. Markdown keeps its
	        line breaks ( proseWrap's default, preserve ). */
	fmt: {
		useTabs: true,
		singleQuote: true,
		semi: false,
		arrowParens: 'always',
		printWidth: 160,
		svelte: {},
		ignorePatterns: notOurs,
	},
	/* ―― » Oxlint: ESLint's and typescript-eslint's recommended rules, ported, plus Oxlint's own
	        correctness category. It reads a component's <script> only, so no rule sees markup:
	        raw-html-coverage.test.ts guards {@html}, and svelte-check judges the compiler's
	        warnings. A rule switched off below says why. */
	lint: {
		plugins: ['oxc', 'typescript', 'unicorn'],
		// prefer-vite-plus-imports: tests import from vite-plus/test, not vitest.
		jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
		categories: { correctness: 'warn' },
		env: { builtin: true, browser: true, node: true },
		ignorePatterns: notOurs,
		rules: {
			'constructor-super': 'error',
			// Braces on every if, else and loop: Oxfmt neither adds nor removes them.
			curly: ['error', 'all'],
			'for-direction': 'error',
			'getter-return': 'error',
			'no-async-promise-executor': 'error',
			'no-case-declarations': 'error',
			'no-class-assign': 'error',
			'no-compare-neg-zero': 'error',
			'no-cond-assign': 'error',
			'no-const-assign': 'error',
			'no-constant-binary-expression': 'error',
			'no-constant-condition': 'error',
			'no-control-regex': 'error',
			'no-debugger': 'error',
			'no-delete-var': 'error',
			'no-dupe-class-members': 'error',
			'no-dupe-else-if': 'error',
			'no-dupe-keys': 'error',
			'no-duplicate-case': 'error',
			'no-empty': 'error',
			'no-empty-character-class': 'error',
			'no-empty-pattern': 'error',
			'no-empty-static-block': 'error',
			'no-ex-assign': 'error',
			'no-extra-boolean-cast': 'error',
			'no-fallthrough': 'error',
			'no-func-assign': 'error',
			'no-global-assign': 'error',
			'no-import-assign': 'error',
			'no-invalid-regexp': 'error',
			'no-irregular-whitespace': 'error',
			'no-loss-of-precision': 'error',
			'no-misleading-character-class': 'error',
			'no-new-native-nonconstructor': 'error',
			'no-nonoctal-decimal-escape': 'error',
			'no-obj-calls': 'error',
			'no-prototype-builtins': 'error',
			'no-redeclare': 'error',
			'no-regex-spaces': 'error',
			'no-self-assign': 'error',
			'no-setter-return': 'error',
			'no-shadow-restricted-names': 'error',
			'no-sparse-arrays': 'error',
			'no-this-before-super': 'error',
			'no-unassigned-vars': 'error',
			// TypeScript checks names; this rule can't see its globals ( typescript-eslint's advice ).
			'no-undef': 'off',
			'no-unexpected-multiline': 'error',
			'no-unreachable': 'error',
			'no-unsafe-finally': 'error',
			'no-unsafe-negation': 'error',
			'no-unsafe-optional-chaining': 'error',
			'no-unused-labels': 'error',
			'no-unused-private-class-members': 'error',
			// `_` marks a parameter kept for its position: ( _, index ) => …
			'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
			'no-useless-assignment': 'error',
			'no-useless-backreference': 'error',
			'no-useless-catch': 'error',
			'no-useless-escape': 'error',
			'no-with': 'error',
			'preserve-caught-error': 'error',
			'require-yield': 'error',
			'use-isnan': 'error',
			'valid-typeof': 'error',
			'no-array-constructor': 'error',
			'no-unused-expressions': 'error',
			'typescript/ban-ts-comment': 'error',
			'typescript/no-duplicate-enum-values': 'error',
			'typescript/no-empty-object-type': 'error',
			'typescript/no-explicit-any': 'error',
			'typescript/no-extra-non-null-assertion': 'error',
			'typescript/no-misused-new': 'error',
			'typescript/no-namespace': 'error',
			'typescript/no-non-null-asserted-optional-chain': 'error',
			'typescript/no-require-imports': 'error',
			'typescript/no-this-alias': 'error',
			'typescript/no-unnecessary-type-constraint': 'error',
			'typescript/no-unsafe-declaration-merging': 'error',
			'typescript/no-unsafe-function-type': 'error',
			'typescript/no-wrapper-object-types': 'error',
			'typescript/prefer-as-const': 'error',
			'typescript/prefer-namespace-keyword': 'error',
			'typescript/triple-slash-reference': 'error',
			'vite-plus/prefer-vite-plus-imports': 'error',
		},
		overrides: [
			{
				// typescript-eslint's eslint-recommended: the compiler already catches these.
				files: ['**/*.ts', '**/*.tsx', '**/*.mts', '**/*.cts'],
				rules: {
					'constructor-super': 'off',
					'getter-return': 'off',
					'no-class-assign': 'off',
					'no-const-assign': 'off',
					'no-dupe-class-members': 'off',
					'no-dupe-keys': 'off',
					'no-func-assign': 'off',
					'no-import-assign': 'off',
					'no-new-native-nonconstructor': 'off',
					'no-obj-calls': 'off',
					'no-redeclare': 'off',
					'no-setter-return': 'off',
					'no-this-before-super': 'off',
					'no-unreachable': 'off',
					'no-unsafe-negation': 'off',
					'no-var': 'error',
					'no-with': 'off',
					'prefer-const': 'error',
					'prefer-rest-params': 'error',
					'prefer-spread': 'error',
				},
			},
			{
				// A $bindable() prop's default is "assigned" and then assigned again: not useless.
				files: ['**/*.svelte'],
				rules: { 'no-useless-assignment': 'off' },
			},
			{
				// Test doubles stringify what the code under test sent ( a URL, URLSearchParams ),
				// which fetch's wide RequestInfo and BodyInit types can't show.
				files: ['**/*.test.ts'],
				rules: { 'typescript/no-base-to-string': 'off' },
			},
		],
		// Type-aware rules, yes; the type check itself, no: svelte-check is the judge of types, and
		// tsrs can't read a .svelte file, so it misreads every barrel that exports one.
		options: { typeAware: true, typeCheck: false },
	},
	// Before each commit ( .vite-hooks/pre-commit runs `vp staged` ): `bun run lint`'s checks on
	// the staged files, fixing what they can.
	staged: {
		'*': 'vp check --fix --deny-warnings',
	},
	/* ―― » `vp run verify`: lint, check and test in that order, each replayed instead of run when
	        nothing it read has changed since it last passed ( Vite Task's cache, in
	        node_modules/.vite/task-cache; `vp cache clean` empties it ). A cached command gets only
	        common environment variables, so one that changes a result is listed: CLIENT picks the
	        modules the checks and tests see. Generated files are left out of the inputs ( paraglide's
	        output and cache, .svelte-kit ): each step writes them again from messages/ and the
	        routes, which it does track, so they would make every step miss. The build stays out, as
	        a deploy builds fresh. */
	run: {
		tasks: {
			verify: {
				command: ['bun run lint', 'bun run check', 'bun run test'],
				cache: { env: ['CLIENT'], input: [{ auto: true }, '!src/lib/paraglide/**', '!project.inlang/cache/**', '!.svelte-kit/**'] },
			},
		},
	},
}

export default defineConfig(async ({ mode, command }) => {
	// .env into process.env for dev and tests ( server code reads process.env so scripts can
	// share it ). Real environment variables win. Production never reads .env: the host
	// provides the environment.
	Object.assign(process.env, { ...loadEnv(mode, process.cwd(), ''), ...process.env })

	// Which client this build is for ( CLIENT → config/clients ): its modules and its theme.
	const client = await loadClient()

	return {
		...config,
		// The public site's theme, one per build: routes import `#theme`, so the others never
		// reach the bundle. package.json's `#theme` names the default, which is all tools that
		// skip this file ( svelte-check ) need: every theme has the same contract.
		resolve: { alias: [{ find: /^#theme$/, replacement: path.resolve('src/lib/themes', client.theme, 'index.ts') }] },
		// Lazy: `vp check`, `vp lint` and `vp fmt` read this file without starting the plugins.
		plugins: lazyPlugins(() => [
			modules(client),
			tailwindcss(),
			// Its content security policy opens only to the third parties this build's modules use.
			sveltekit(kitOptions(client, { dev: command === 'serve' })),
			paraglideVitePlugin({
				project: './project.inlang',
				outdir: './src/lib/paraglide',
				// Cookie first ( set by the locale switcher ), then the configured default.
				// Add 'preferredLanguage' before 'baseLocale' to honour the browser language —
				// and in package.json's `i18n` script, which compiles the same for svelte-check.
				strategy: ['cookie', 'baseLocale'],
			}),
		]),
	}
})
