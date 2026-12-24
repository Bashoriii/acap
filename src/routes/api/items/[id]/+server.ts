import { itemPatchSchema } from '#lib/items.js'
import { audit, changesBetween } from '#lib/server/audit.js'
import { readJson } from '#lib/server/forms.js'
import { requireApiPermission } from '#lib/server/guards.js'
import { adjustItemStock, deleteItem, setItemStatus, updateItem } from '#lib/server/items.js'
import type { RequestHandler } from './$types'

const pickAuditFields = (row: {
	sku: string
	name: string
	category: string
	unit: string
	costCents: number
	priceCents: number
	stockOnHand: number
	reorderPoint: number
	status: string
}) => ({
	sku: row.sku,
	name: row.name,
	category: row.category,
	unit: row.unit,
	costCents: row.costCents,
	priceCents: row.priceCents,
	stockOnHand: row.stockOnHand,
	reorderPoint: row.reorderPoint,
	status: row.status,
})

export const PATCH: RequestHandler = async (event) => {
	await requireApiPermission(event, { item: ['update'] })
	const body = await readJson(event.request, itemPatchSchema)
	const id = event.params.id

	if (body.action === 'update') {
		const { action: _, ...input } = body
		const { before, after } = await updateItem(id, input)

		await audit(event, {
			action: 'item.update',
			target: { id: after.id, label: `${after.sku} — ${after.name}` },
			changes: changesBetween(pickAuditFields(before), pickAuditFields(after)),
		})

		return Response.json(after)
	}

	if (body.action === 'adjust-stock') {
		const { action: _, ...adjustment } = body
		const { before, after } = await adjustItemStock(id, adjustment)

		await audit(event, {
			action: 'item.adjust-stock',
			target: { id: after.id, label: `${after.sku} — ${after.name}` },
			changes: {
				stockOnHand: [before.stockOnHand, after.stockOnHand],
				...(adjustment.reason ? { reason: ['', adjustment.reason] } : {}),
			},
		})

		return Response.json(after)
	}

	const nextStatus = body.action === 'archive' ? 'archived' : 'active'
	const { before, after } = await setItemStatus(id, nextStatus)

	await audit(event, {
		action: nextStatus === 'archived' ? 'item.archive' : 'item.restore',
		target: { id: after.id, label: `${after.sku} — ${after.name}` },
		changes: changesBetween({ status: before.status }, { status: after.status }),
	})

	return Response.json(after)
}

export const DELETE: RequestHandler = async (event) => {
	await requireApiPermission(event, { item: ['delete'] })
	const removed = await deleteItem(event.params.id)

	await audit(event, {
		action: 'item.delete',
		target: { id: removed.id, label: `${removed.sku} — ${removed.name}` },
	})

	return Response.json({ ok: true })
}
