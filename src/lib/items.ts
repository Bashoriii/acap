import * as v from 'valibot'
import { m } from '#lib/paraglide/messages.js'

/* ―― » Items & Inventory catalog: shared types, accounting helpers, thumbnails and
        Valibot validation schemas used by both the /app/items UI and /api/items. */

export const ITEM_TYPES = ['inventory', 'service', 'non_inventory'] as const
export type ItemType = (typeof ITEM_TYPES)[number]

export const ITEM_STATUSES = ['active', 'archived'] as const
export type ItemStatus = (typeof ITEM_STATUSES)[number]

export const STOCK_HEALTHS = ['in_stock', 'low_stock', 'out_of_stock', 'untracked'] as const
export type StockHealth = (typeof STOCK_HEALTHS)[number]

export const STOCK_ADJUST_MODES = ['add', 'subtract', 'set'] as const
export type StockAdjustMode = (typeof STOCK_ADJUST_MODES)[number]

export const ITEM_CATEGORIES = ['Finished Goods', 'Raw Materials', 'Packaging', 'Hardware', 'Consumables', 'Services', 'General'] as const

export const ITEM_UNITS = ['pcs', 'box', 'kg', 'roll', 'ream', 'bag', 'set', 'hour'] as const

export type ItemThumbnail = { url: string; label: () => string }

export const ITEM_THUMBNAILS: readonly ItemThumbnail[] = [
	{ url: '/images/items/coffee-beans.webp', label: m.items_thumb_coffee },
	{ url: '/images/items/shipping-box.webp', label: m.items_thumb_box },
	{ url: '/images/items/receipt-printer.webp', label: m.items_thumb_printer },
	{ url: '/images/items/barcode-scanner.webp', label: m.items_thumb_scanner },
	{ url: '/images/items/label-roll.webp', label: m.items_thumb_labels },
	{ url: '/images/items/tumbler-steel.webp', label: m.items_thumb_tumbler },
	{ url: '/images/items/paper-ream.webp', label: m.items_thumb_paper },
	{ url: '/images/items/accounting-service.webp', label: m.items_thumb_service },
]

export type ItemRow = {
	id: string
	sku: string
	name: string
	description: string
	type: ItemType
	category: string
	unit: string
	costCents: number
	priceCents: number
	stockOnHand: number
	reorderPoint: number
	status: ItemStatus
	imageUrl: string | null
	createdAt: string
	updatedAt: string
}

export type ItemStats = {
	total: number
	active: number
	inventoryValueCents: number
	lowStock: number
	outOfStock: number
}

// Convert major currency units (e.g. 12.50) to integer minor units (1250).
export const toCents = (amount: number): number => Math.round(amount * 100)

// Convert integer minor units (1250) back to major currency units (12.50).
export const fromCents = (cents: number): number => cents / 100

// Inventory valuation at unit cost. Services and non-inventory items hold no stock value.
export const stockValueCents = (item: Pick<ItemRow, 'type' | 'stockOnHand' | 'costCents'>): number =>
	item.type === 'inventory' ? item.stockOnHand * item.costCents : 0

export function stockHealthOf(item: Pick<ItemRow, 'type' | 'stockOnHand' | 'reorderPoint'>): StockHealth {
	if (item.type !== 'inventory') {
		return 'untracked'
	}

	if (item.stockOnHand <= 0) {
		return 'out_of_stock'
	}

	if (item.stockOnHand <= item.reorderPoint) {
		return 'low_stock'
	}

	return 'in_stock'
}

// Gross margin percentage ((price - cost) / price * 100). Null when selling price is 0.
export function grossMarginPercent(costCents: number, priceCents: number): number | null {
	if (priceCents <= 0) {
		return null
	}

	return Math.round(((priceCents - costCents) / priceCents) * 1000) / 10
}

export const itemTypeLabel = (type: string): string =>
	(
		{
			inventory: m.items_type_inventory(),
			service: m.items_type_service(),
			non_inventory: m.items_type_non_inventory(),
		} as Record<string, string>
	)[type] ?? type

export const itemStatusLabel = (status: string): string =>
	(
		{
			active: m.items_status_active(),
			archived: m.items_status_archived(),
		} as Record<string, string>
	)[status] ?? status

export const stockHealthLabel = (health: string): string =>
	(
		{
			in_stock: m.items_health_in_stock(),
			low_stock: m.items_health_low_stock(),
			out_of_stock: m.items_health_out_of_stock(),
			untracked: m.items_health_untracked(),
		} as Record<string, string>
	)[health] ?? health

const SKU_PATTERN = /^[A-Z0-9._-]+$/
const IMAGE_URL_PATTERN = /^\/(?:images\/items\/[a-z0-9-]+\.webp|media\/[0-9a-f-]+)$/

export const itemInputSchema = v.object({
	sku: v.pipe(
		v.string(),
		v.trim(),
		v.transform((value) => value.toUpperCase()),
		v.minLength(2),
		v.maxLength(32),
		v.regex(SKU_PATTERN),
	),
	name: v.pipe(v.string(), v.trim(), v.minLength(2), v.maxLength(120)),
	description: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(500)), ''),
	type: v.picklist(ITEM_TYPES),
	category: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(60)),
	unit: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(20)),
	cost: v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(10_000_000)),
	price: v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(10_000_000)),
	stockOnHand: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(10_000_000)),
	reorderPoint: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(10_000_000)),
	imageUrl: v.optional(v.union([v.literal(''), v.pipe(v.string(), v.regex(IMAGE_URL_PATTERN))]), ''),
})

export type ItemInput = v.InferOutput<typeof itemInputSchema>

export const stockAdjustmentSchema = v.object({
	mode: v.picklist(STOCK_ADJUST_MODES),
	quantity: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(10_000_000)),
	reason: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(200)), ''),
})

export type StockAdjustment = v.InferOutput<typeof stockAdjustmentSchema>

export const itemPatchSchema = v.variant('action', [
	v.object({
		action: v.literal('update'),
		...itemInputSchema.entries,
	}),
	v.object({
		action: v.literal('adjust-stock'),
		...stockAdjustmentSchema.entries,
	}),
	v.object({ action: v.literal('archive') }),
	v.object({ action: v.literal('restore') }),
])

export type ItemPatch = v.InferOutput<typeof itemPatchSchema>

export function applyStockAdjustment(current: number, mode: StockAdjustMode, quantity: number): number {
	if (mode === 'add') {
		return current + quantity
	}

	if (mode === 'subtract') {
		return current - quantity
	}

	return quantity
}
