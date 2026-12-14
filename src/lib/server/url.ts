import { getRequestEvent } from '$app/server'

/* ―― » Links that leave the app ( emails ) never go where a request's Host header says: whoever
        sends the request picks it, and a password-reset link would carry its token to them.
        Single tenancy links to BETTER_AUTH_URL, the site's public URL ( production requires
        it ). Shared tenancy links to the request's host, which resolveTenant only accepts for
        an active tenant: the one whose users the request can reach. Without BETTER_AUTH_URL
        ( dev ): the request's site. Outside a request ( scripts ): BETTER_AUTH_URL. */
export function appUrl(path = '/'): string {
	let origin = process.env.TENANCY === 'shared' ? undefined : process.env.BETTER_AUTH_URL

	if (!origin) {
		try {
			origin = getRequestEvent().url.origin
		} catch {
			origin = process.env.BETTER_AUTH_URL || 'http://localhost:5173'
		}
	}

	return new URL(path, origin).href
}
