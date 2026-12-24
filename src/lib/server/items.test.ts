import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test'
import type { PageQuery } from '#lib/components/data-table/index.js'
import type { ItemInput } from '#lib/items.js'
import type { TenantRef } from '#lib/server/db/index.js'
import { createTestDatabase, type TestDatabase } from '#lib/test/database.js'

describe('items server module', () => {
	let t: TestDatabase
	let a: TenantRef
	let b: TenantRef
	let items: typeof import('./items')

	const query = (overrides: Partial<PageQuery> = {}): PageQuery => ({
		skip: 0,
		take: 20,
		search: '',
		searchBy: 'all',
		filters: {},
		...overrides,
	})

	const inA = <T>(fn: () => Promise<T>) => t.runWithTenant(a, fn)
	const inB = <T>(fn: () => Promise<T>) => t.runWithTenant(b, fn)

	const makeItem = (overrides: Partial<ItemInput> = {}): ItemInput => ({
		sku: 'COF-1',
		name: 'Arabica Beans',
		description: 'Roasted beans',
		type: 'inventory',
		category: 'Finished Goods',
		unit: 'bag',
		cost: 11.5,
		price: 22,
		stockOnHand: 20,
		reorderPoint: 10,
		imageUrl: '/images/items/coffee-beans.webp',
		...overrides,
	})

	beforeAll(async () => {
		t = await createTestDatabase()
		a = await t.prisma.tenant.create({ data: { slug: 'a', name: 'A' } })
		b = await t.prisma.tenant.create({ data: { slug: 'b', name: 'B' } })
		await t.asApp()

		items = await import('./items')
	}, 60_000)

	afterAll(async () => {
		await t?.close()
	})

	it('isolates items per tenant and allows duplicate SKU across different tenants', async () => {
		const itemA = await inA(() => items.createItem(makeItem({ sku: 'SHARED-1', name: 'Tenant A Item' })))
		const itemB = await inB(() => items.createItem(makeItem({ sku: 'SHARED-1', name: 'Tenant B Item' })))

		expect(itemA.id).not.toBe(itemB.id)
		expect((await inA(() => items.listItems(query()))).rows.map((row) => row.name)).toEqual(['Tenant A Item'])
		expect((await inB(() => items.listItems(query()))).rows.map((row) => row.name)).toEqual(['Tenant B Item'])
	})

	it('rejects duplicate SKU inside the same tenant with 409', async () => {
		await expect(inA(() => items.createItem(makeItem({ sku: 'SHARED-1' })))).rejects.toMatchObject({ status: 409 })
	})

	it('computes stats and filters by search, stockHealth, and type', async () => {
		await inA(() => items.createItem(makeItem({ sku: 'LOW-1', name: 'Low Box', stockOnHand: 5, reorderPoint: 10, cost: 2 })))
		await inA(() => items.createItem(makeItem({ sku: 'OUT-1', name: 'Out Scanner', stockOnHand: 0, reorderPoint: 5, cost: 39 })))
		await inA(() => items.createItem(makeItem({ sku: 'SRV-1', name: 'Setup Service', type: 'service', category: 'Services', cost: 45, price: 125 })))

		const all = await inA(() => items.listItems(query()))

		expect(all.total).toBe(4)
		expect(all.stats).toEqual({
			total: 4,
			active: 4,
			// SHARED-1: 20*1150=23000, LOW-1: 5*200=1000, OUT-1: 0, SRV-1: 0 (service)
			inventoryValueCents: 24000,
			lowStock: 1,
			outOfStock: 1,
		})

		expect((await inA(() => items.listItems(query({ search: 'scanner' })))).rows.map((row) => row.sku)).toEqual(['OUT-1'])
		expect((await inA(() => items.listItems(query({ filters: { stockHealth: ['low_stock'] } })))).rows.map((row) => row.sku)).toEqual(['LOW-1'])
		expect((await inA(() => items.listItems(query({ filters: { type: ['service'] } })))).rows.map((row) => row.sku)).toEqual(['SRV-1'])
	})

	it('adjusts stock safely and blocks negative or non-inventory adjustments', async () => {
		const low = (await inA(() => items.listItems(query({ search: 'LOW-1' })))).rows[0]
		const srv = (await inA(() => items.listItems(query({ search: 'SRV-1' })))).rows[0]

		const restocked = await inA(() => items.adjustItemStock(low.id, { mode: 'add', quantity: 10, reason: 'PO received' }))

		expect(restocked.before.stockOnHand).toBe(5)
		expect(restocked.after.stockOnHand).toBe(15)

		await expect(inA(() => items.adjustItemStock(low.id, { mode: 'subtract', quantity: 99, reason: '' }))).rejects.toMatchObject({ status: 400 })
		await expect(inA(() => items.adjustItemStock(srv.id, { mode: 'add', quantity: 1, reason: '' }))).rejects.toMatchObject({ status: 400 })
	})

	it('updates, archives, restores, and deletes items', async () => {
		const target = (await inA(() => items.listItems(query({ search: 'LOW-1' })))).rows[0]

		const updated = await inA(() => items.updateItem(target.id, makeItem({ sku: 'LOW-1', name: 'Renamed Box', stockOnHand: 15, reorderPoint: 10, cost: 3 })))

		expect(updated.after.name).toBe('Renamed Box')
		expect(updated.after.costCents).toBe(300)

		const archived = await inA(() => items.setItemStatus(target.id, 'archived'))

		expect(archived.after.status).toBe('archived')
		expect((await inA(() => items.listItems(query({ filters: { status: ['archived'] } })))).rows.map((row) => row.sku)).toEqual(['LOW-1'])

		const restored = await inA(() => items.setItemStatus(target.id, 'active'))

		expect(restored.after.status).toBe('active')

		await inA(() => items.deleteItem(target.id))
		expect((await inA(() => items.listItems(query({ search: 'LOW-1' })))).total).toBe(0)
		await expect(inA(() => items.deleteItem(target.id))).rejects.toMatchObject({ status: 404 })
	})
})
