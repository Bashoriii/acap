import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { appUrl } from './url'

// A request's host is whatever its Host ( or X-Forwarded-Host ) header says.
vi.mock('$app/server', () => ({ getRequestEvent: () => ({ url: new URL('https://claimed.test/anything') }) }))

describe('appUrl', () => {
	afterEach(() => {
		vi.unstubAllEnvs()
	})

	it('links to BETTER_AUTH_URL in single tenancy, never to the host a request claims', () => {
		vi.stubEnv('TENANCY', 'single')
		vi.stubEnv('BETTER_AUTH_URL', 'https://acme.test')

		expect(appUrl('/reset-password?token=x')).toBe('https://acme.test/reset-password?token=x')
	})

	it("links to the request's host in shared tenancy, the tenant resolveTenant matched it to", () => {
		vi.stubEnv('TENANCY', 'shared')
		vi.stubEnv('BETTER_AUTH_URL', 'https://acme.test')

		expect(appUrl('/reset-password?token=x')).toBe('https://claimed.test/reset-password?token=x')
	})

	it("falls back to the request's site without BETTER_AUTH_URL ( dev )", () => {
		vi.stubEnv('TENANCY', 'single')
		vi.stubEnv('BETTER_AUTH_URL', '')

		expect(appUrl('/app')).toBe('https://claimed.test/app')
	})
})
