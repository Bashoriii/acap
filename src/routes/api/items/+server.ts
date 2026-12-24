import { parsePageQuery } from '#lib/components/data-table/index.js'
import { fromCents, itemStatusLabel, itemTypeLabel, stockHealthLabel, stockHealthOf, stockValueCents, type ItemRow } from '#lib/items.js'
import { m } from '#lib/paraglide/messages.js'
import { audit } from '#lib/server/audit.js'
import { describeQuery, exportAll, exportFormat, exportResponse, type ExportColumn } from '#lib/server/export.js'
import { readJson } from '#lib/server/forms.js'
import { requireApiPermission } from '#lib/server/guards.js'
import { createItem, listItems } from '#lib/server/items.js'
import { itemInputSchema } from '#lib/items.js'
import type { RequestHandler } from './$types'

const columns = (): ExportColumn<ItemRow>[] => [
	{ header: m.items_sku(), value: (row) => row.sku },
	{ header: m.items_name(), value: (row) => row.name },
	{ header: m.items_type(), value: (row) => itemTypeLabel(row.type) },
	{ header: m.items_category(), value: (row) => row.category },
	{ header: m.items_unit(), value: (row) => row.unit },
	{ header: m.items_cost(), value: (row) => fromCents(row.costCents) },
	{ header: m.items_price(), value: (row) => fromCents(row.priceCents) },
	{ header: m.items_stock(), value: (row) => (row.type === 'inventory' ? row.stockOnHand : '') },
	{ header: m.items_reorder_point(), value: (row) => (row.type === 'inventory' ? row.reorderPoint : '') },
	{ header: m.items_stat_value(), value: (row) => fromCents(stockValueCents(row)) },
	{ header: m.items_stock_health(), value: (row) => stockHealthLabel(stockHealthOf(row)) },
	{ header: m.items_status(), value: (row) => itemStatusLabel(row.status) },
]

export const GET: RequestHandler = async (event) => {
	await requireApiPermission(event, { item: ['list'] })

	const query = parsePageQuery(event.url.searchParams)
	const format = exportFormat(event.url)

	if (!format) {
		return Response.json(await listItems(query))
	}

	const filters = describeQuery(query, {
		search: m.print_search(),
		date: m.items_created_at(),
		facets: {
			type: {
				title: m.items_type(),
				options: { inventory: m.items_type_inventory(), service: m.items_type_service(), non_inventory: m.items_type_non_inventory() },
			},
			status: {
				title: m.items_status(),
				options: { active: m.items_status_active(), archived: m.items_status_archived() },
			},
			stockHealth: {
				title: m.items_stock_health(),
				options: {
					in_stock: m.items_health_in_stock(),
					low_stock: m.items_health_low_stock(),
					out_of_stock: m.items_health_out_of_stock(),
					untracked: m.items_health_untracked(),
				},
			},
		},
	})

	return exportResponse(format, m.app_nav_items(), columns(), (await listItems(exportAll(query))).rows, { filters })
}

export const POST: RequestHandler = async (event) => {
	await requireApiPermission(event, { item: ['create'] })
	const input = await readJson(event.request, itemInputSchema)
	const created = await createItem(input)

	await audit(event, {
		action: 'item.create',
		target: { id: created.id, label: `${created.sku} — ${created.name}` },
	})

	return Response.json(created, { status: 201 })
}
