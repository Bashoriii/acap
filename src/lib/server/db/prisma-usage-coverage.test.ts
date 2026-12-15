import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vite-plus/test'

/* ―― » Tenant data goes through `db`, not `prisma`. Importing the raw `prisma` client
        bypasses the tenant RLS wrapper, so only control-plane, deployment bookkeeping,
        and infra endpoints may import it. */
const CONTROL_PLANE_PRISMA: Record<string, string> = {
	'lib/server/jobs/index.ts': 'deployment-wide job_runs bookkeeping',
	'lib/server/storage.ts': 'reads tenant storageQuota from the control-plane tenants table',
	'lib/server/tenant.ts': 'control-plane tenant lookup and assertRlsRole',
	'routes/health/+server.ts': 'database readiness probe',
	'routes/internal/tls-ask/+server.ts': 'Caddy custom-domain TLS lookup on tenants',
}

const SRC = path.resolve('src')
const DB_DIR = path.join(SRC, 'lib', 'server', 'db')

const sourceFiles = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const full = path.join(dir, entry.name)

		if (entry.isDirectory()) {
			return full === DB_DIR ? [] : sourceFiles(full)
		}

		return /\.(ts|svelte)$/.test(entry.name) && !entry.name.includes('.test.') ? [full] : []
	})

const PRISMA_IMPORT = /import\s*\{[^}]*\bprisma\b[^}]*\}\s*from\s*['"]#lib\/server\/db(?:\/index\.js)?['"]/

const importers = sourceFiles(SRC)
	.filter((file) => PRISMA_IMPORT.test(readFileSync(file, 'utf8')))
	.map((file) => path.relative(SRC, file).replaceAll('\\', '/'))

describe('prisma usage coverage', () => {
	it('allows raw prisma imports only in documented control-plane files', () => {
		expect(importers.filter((file) => !CONTROL_PLANE_PRISMA[file])).toEqual([])
	})

	it('has no stale entries in CONTROL_PLANE_PRISMA', () => {
		const actual = new Set(importers)

		expect(Object.keys(CONTROL_PLANE_PRISMA).filter((file) => !actual.has(file))).toEqual([])
	})
})
