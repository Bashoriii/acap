import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vite-plus/test'

/* ―― » Validate at the boundary with valibot: JSON endpoints use readJson(request, schema),
        form actions use validateForm. Raw request.formData() is allowed only for multipart
        uploads and single-field forms listed below. */
const FORM_DATA_ALLOWLIST: Record<string, string> = {
	'routes/(auth)/login/social/+server.ts': 'social provider redirect form post',
	'routes/api/account/avatar/+server.ts': 'multipart avatar file upload',
	'routes/api/media/+server.ts': 'multipart media file upload',
	'routes/app/account/+page.server.ts': 'single provider unlink field',
	'routes/app/account/notifications/+page.server.ts': 'dynamic notification preference checkboxes',
	'routes/app/settings/security/+page.server.ts': 'captcha test widget token field',
}

const SRC = path.resolve('src')
const ROUTES = path.join(SRC, 'routes')

const routeFiles = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const full = path.join(dir, entry.name)

		if (entry.isDirectory()) {
			return entry.name === '(dev)' ? [] : routeFiles(full)
		}

		return /\+(server|page\.server)\.ts$/.test(entry.name) ? [full] : []
	})

const files = routeFiles(ROUTES).map((file) => ({
	rel: path.relative(SRC, file).replaceAll('\\', '/'),
	source: readFileSync(file, 'utf8'),
}))

describe('boundary validation coverage', () => {
	it('forbids raw request.json() in route handlers (use readJson)', () => {
		const rawJson = files.filter((file) => /\brequest\.json\s*\(/.test(file.source)).map((file) => file.rel)

		expect(rawJson).toEqual([])
	})

	it('allows raw request.formData() only in documented handlers', () => {
		const rawForm = files.filter((file) => /\brequest\.formData\s*\(/.test(file.source)).map((file) => file.rel)

		expect(rawForm.filter((rel) => !FORM_DATA_ALLOWLIST[rel])).toEqual([])
		expect(Object.keys(FORM_DATA_ALLOWLIST).filter((rel) => !rawForm.includes(rel))).toEqual([])
	})
})
