import { error } from '@sveltejs/kit'
import type { Paged, PageQuery } from '#lib/components/data-table/index.js'
import {
	applyStockAdjustment,
	stockHealthOf,
	stockValueCents,
	toCents,
	type ItemInput,
	type ItemRow,
	type ItemStats,
	type ItemStatus,
	type StockAdjustment,
} from '#lib/items.js'
import { m } from '#lib/paraglide/messages.js'
import { db, isUniqueViolation, tenantTransaction } from '#lib/server/db/index.js'
import { listArgs, type ListSpec } from '#lib/server/list.js'
import type { Item } from '#lib/server/db/generated/client.js'

/* ―― » Tenant-scoped accounting catalog queries ( RLS enforces tenant_id on `items` ).
        All currency values are persisted as integer minor units ( costCents / priceCents ). */

const toRow = (row: Item): ItemRow => ({
	id: row.id,
	sku: row.sku,
	name: row.name,
	description: row.description,
	type: row.type,
	category: row.category,
	unit: row.unit,
	costCents: row.costCents,
	priceCents: row.priceCents,
	stockOnHand: row.stockOnHand,
	reorderPoint: row.reorderPoint,
	status: row.status,
	imageUrl: row.imageUrl,
	createdAt: row.createdAt.toISOString(),
	updatedAt: row.updatedAt.toISOString(),
})

const ITEMS_LIST: ListSpec = {
	search: ['sku', 'name', 'category', 'description'],
	facets: {
		type: (values) => ({ type: { in: values } }),
		category: (values) => ({ category: { in: values } }),
		status: (values) => ({ status: { in: values } }),
	},
	sort: ['sku', 'name', 'category', 'costCents', 'priceCents', 'stockOnHand', 'createdAt'],
	defaultSort: { createdAt: 'desc' },
	date: 'createdAt',
}

async function computeStatsAndStockIds(requestedHealth: string[]): Promise<{ stats: ItemStats; matchingIds: string[] | null }> {
	const snapshot = await db.item.findMany({
		select: { id: true, type: true, status: true, costCents: true, stockOnHand: true, reorderPoint: true },
	})

	let active = 0
	let inventoryValueCents = 0
	let lowStock = 0
	let outOfStock = 0
	const filterSet = requestedHealth.length ? new Set(requestedHealth) : null
	const matchingIds: string[] = []

	for (const row of snapshot) {
		const health = stockHealthOf(row)

		if (row.status === 'active') {
			active += 1
			inventoryValueCents += stockValueCents(row)

			if (health === 'low_stock') {
				lowStock += 1
			} else if (health === 'out_of_stock') {
				outOfStock += 1
			}
		}

		if (filterSet?.has(health)) {
			matchingIds.push(row.id)
		}
	}

	return {
		stats: { total: snapshot.length, active, inventoryValueCents, lowStock, outOfStock },
		matchingIds: filterSet ? matchingIds : null,
	}
}

export async function listItems(query: PageQuery): Promise<Paged<ItemRow, ItemStats>> {
	const args = listArgs(query, ITEMS_LIST)
	const requestedHealth = query.filters.stockHealth ?? []
	const { stats, matchingIds } = await computeStatsAndStockIds(requestedHealth)

	const where = matchingIds ? { AND: [args.where, { id: { in: matchingIds } }] } : args.where

	const [rows, total] = await Promise.all([db.item.findMany({ ...args, where }), db.item.count({ where })])

	return { rows: rows.map(toRow), total, stats }
}

const skuConflict = () => error(409, m.validation_failed(), { errors: { sku: [m.items_sku_taken()] } })

const normalizeData = (input: ItemInput) => ({
	sku: input.sku,
	name: input.name,
	description: input.description ?? '',
	type: input.type,
	category: input.category,
	unit: input.unit,
	costCents: toCents(input.cost),
	priceCents: toCents(input.price),
	stockOnHand: input.type === 'inventory' ? input.stockOnHand : 0,
	reorderPoint: input.type === 'inventory' ? input.reorderPoint : 0,
	imageUrl: input.imageUrl ? input.imageUrl : null,
})

export async function createItem(input: ItemInput): Promise<ItemRow> {
	try {
		const row = await db.item.create({ data: normalizeData(input) })

		return toRow(row)
	} catch (caught) {
		if (isUniqueViolation(caught)) {
			skuConflict()
		}

		throw caught
	}
}

export async function updateItem(id: string, input: ItemInput): Promise<{ before: ItemRow; after: ItemRow }> {
	const existing = await db.item.findUnique({ where: { id } })

	if (!existing) {
		error(404, m.items_not_found())
	}

	try {
		const updated = await db.item.update({ where: { id }, data: normalizeData(input) })

		return { before: toRow(existing), after: toRow(updated) }
	} catch (caught) {
		if (isUniqueViolation(caught)) {
			skuConflict()
		}

		throw caught
	}
}

export async function adjustItemStock(id: string, input: StockAdjustment): Promise<{ before: ItemRow; after: ItemRow }> {
	return tenantTransaction(async (tx) => {
		const existing = await tx.item.findUnique({ where: { id } })

		if (!existing) {
			error(404, m.items_not_found())
		}

		if (existing.type !== 'inventory') {
			error(400, m.items_adjust_not_inventory())
		}

		const nextStock = applyStockAdjustment(existing.stockOnHand, input.mode, input.quantity)

		if (nextStock < 0) {
			error(400, m.items_adjust_negative())
		}

		const updated = await tx.item.update({ where: { id }, data: { stockOnHand: nextStock } })

		return { before: toRow(existing), after: toRow(updated) }
	})
}

export async function setItemStatus(id: string, status: ItemStatus): Promise<{ before: ItemRow; after: ItemRow }> {
	const existing = await db.item.findUnique({ where: { id } })

	if (!existing) {
		error(404, m.items_not_found())
	}

	const updated = await db.item.update({ where: { id }, data: { status } })

	return { before: toRow(existing), after: toRow(updated) }
}

export async function deleteItem(id: string): Promise<ItemRow> {
	const existing = await db.item.findUnique({ where: { id } })

	if (!existing) {
		error(404, m.items_not_found())
	}

	await db.item.delete({ where: { id } })

	return toRow(existing)
}
