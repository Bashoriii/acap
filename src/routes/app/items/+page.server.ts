import { fromUrlParams, toPageQuery } from '#lib/components/data-table/index.js'
import { hasPermission } from '#lib/permissions.js'
import { requirePermission } from '#lib/server/guards.js'
import { listItems } from '#lib/server/items.js'
import type { PageServerLoad } from './$types'

// First page rendered on the server matching the URL query; subsequent queries use /api/items.
export const load: PageServerLoad = async (event) => {
	const { user } = await requirePermission(event, { item: ['list'] })

	return {
		items: await listItems(toPageQuery(fromUrlParams(event.url.searchParams))),
		canCreate: hasPermission(user.role, { item: ['create'] }),
		canUpdate: hasPermission(user.role, { item: ['update'] }),
		canDelete: hasPermission(user.role, { item: ['delete'] }),
	}
}
