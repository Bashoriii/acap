import * as v from 'valibot'
import { describe, expect, it } from 'vite-plus/test'
import { applyStockAdjustment, fromCents, grossMarginPercent, itemInputSchema, itemPatchSchema, stockHealthOf, stockValueCents, toCents } from './items'

describe('items accounting helpers', () => {
	it('converts major currency units to integer cents and back without float drift', () => {
		expect(toCents(19.99)).toBe(1999)
		expect(toCents(0.1 + 0.2)).toBe(30)
		expect(fromCents(1999)).toBe(19.99)
	})

	it('computes inventory valuation only for inventory items', () => {
		expect(stockValueCents({ type: 'inventory', stockOnHand: 12, costCents: 1150 })).toBe(13800)
		expect(stockValueCents({ type: 'service', stockOnHand: 5, costCents: 4500 })).toBe(0)
		expect(stockValueCents({ type: 'non_inventory', stockOnHand: 5, costCents: 1200 })).toBe(0)
	})

	it('classifies stock health accurately', () => {
		expect(stockHealthOf({ type: 'service', stockOnHand: 0, reorderPoint: 0 })).toBe('untracked')
		expect(stockHealthOf({ type: 'non_inventory', stockOnHand: 0, reorderPoint: 5 })).toBe('untracked')
		expect(stockHealthOf({ type: 'inventory', stockOnHand: 0, reorderPoint: 10 })).toBe('out_of_stock')
		expect(stockHealthOf({ type: 'inventory', stockOnHand: 10, reorderPoint: 10 })).toBe('low_stock')
		expect(stockHealthOf({ type: 'inventory', stockOnHand: 11, reorderPoint: 10 })).toBe('in_stock')
	})

	it('computes gross margin percent rounded to one decimal', () => {
		expect(grossMarginPercent(1000, 0)).toBeNull()
		expect(grossMarginPercent(1150, 2200)).toBe(47.7)
		expect(grossMarginPercent(2500, 2000)).toBe(-25)
	})

	it('applies stock adjustments for add, subtract, and set', () => {
		expect(applyStockAdjustment(10, 'add', 5)).toBe(15)
		expect(applyStockAdjustment(10, 'subtract', 4)).toBe(6)
		expect(applyStockAdjustment(10, 'set', 42)).toBe(42)
	})
})

describe('item validation schemas', () => {
	const valid = {
		sku: '  inv-1001 ',
		name: ' Arabica Beans ',
		description: 'Roasted whole beans',
		type: 'inventory',
		category: 'Finished Goods',
		unit: 'bag',
		cost: 11.5,
		price: 22,
		stockOnHand: 10,
		reorderPoint: 5,
		imageUrl: '/images/items/coffee-beans.webp',
	}

	it('uppercases and trims SKU and accepts valid payloads', () => {
		const parsed = v.parse(itemInputSchema, valid)

		expect(parsed.sku).toBe('INV-1001')
		expect(parsed.name).toBe('Arabica Beans')
	})

	it('rejects invalid SKU characters, negative prices, and unsafe image URLs', () => {
		expect(v.safeParse(itemInputSchema, { ...valid, sku: 'BAD SKU!' }).success).toBe(false)
		expect(v.safeParse(itemInputSchema, { ...valid, price: -1 }).success).toBe(false)
		expect(v.safeParse(itemInputSchema, { ...valid, imageUrl: 'https://evil.example/x.png' }).success).toBe(false)
		expect(v.safeParse(itemInputSchema, { ...valid, stockOnHand: 2.5 }).success).toBe(false)
	})

	it('validates discriminated patch actions', () => {
		expect(v.safeParse(itemPatchSchema, { action: 'adjust-stock', mode: 'add', quantity: 3, reason: 'Restock' }).success).toBe(true)
		expect(v.safeParse(itemPatchSchema, { action: 'archive' }).success).toBe(true)
		expect(v.safeParse(itemPatchSchema, { action: 'unknown' }).success).toBe(false)
	})
})
