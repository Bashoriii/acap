import { renderComponent, type ColumnDef } from '@tanstack/svelte-table'
import { facetedFilter, selectColumn, textCell, type DataTableFeatures, type FacetedFilterConfig } from '#lib/components/data-table/index.js'
import { money } from '#lib/format.js'
import {
	fromCents,
	grossMarginPercent,
	ITEM_CATEGORIES,
	ITEM_STATUSES,
	ITEM_TYPES,
	itemStatusLabel,
	itemTypeLabel,
	STOCK_HEALTHS,
	stockHealthLabel,
	stockHealthOf,
	type ItemRow,
} from '#lib/items.js'
import { m } from '#lib/paraglide/messages.js'
import ItemActions from './ItemActions.svelte'
import ItemCell from './ItemCell.svelte'
import ItemStatusBadge from './ItemStatusBadge.svelte'
import StockBadge from './StockBadge.svelte'

type Options = {
	canUpdate: boolean
	canDelete: boolean
	onedit: (item: ItemRow) => void
	onadjust: (item: ItemRow) => void
	onchange: () => void
}

const muted = textCell('text-muted-foreground')
const moneyCell = textCell('font-mono text-sm tabular-nums')

export const itemColumns = ({ canUpdate, canDelete, onedit, onadjust, onchange }: Options): ColumnDef<DataTableFeatures, ItemRow>[] => [
	selectColumn<ItemRow>(),
	{
		accessorKey: 'name',
		header: m.items_name(),
		cell: ({ row }) => renderComponent(ItemCell, { item: row.original }),
	},
	{
		accessorKey: 'type',
		header: m.items_type(),
		filterFn: facetedFilter,
		cell: ({ row }) => muted(itemTypeLabel(row.original.type)),
	},
	{
		accessorKey: 'costCents',
		header: m.items_cost(),
		cell: ({ row }) => moneyCell(money(fromCents(row.original.costCents))),
	},
	{
		accessorKey: 'priceCents',
		header: m.items_price(),
		cell: ({ row }) => {
			const margin = grossMarginPercent(row.original.costCents, row.original.priceCents)

			return textCell('font-mono text-sm font-medium tabular-nums')(
				margin === null ? money(fromCents(row.original.priceCents)) : `${money(fromCents(row.original.priceCents))} (${margin}%)`,
			)
		},
	},
	{
		accessorKey: 'stockOnHand',
		header: m.items_stock(),
		cell: ({ row }) => {
			const item = row.original

			return item.type === 'inventory' ? textCell('font-mono text-sm tabular-nums')(`${item.stockOnHand} ${item.unit}`) : muted('—')
		},
	},
	{
		id: 'stockHealth',
		accessorFn: (row) => stockHealthOf(row),
		header: m.items_stock_health(),
		enableSorting: false,
		filterFn: facetedFilter,
		cell: ({ row }) => renderComponent(StockBadge, { item: row.original }),
	},
	{
		accessorKey: 'status',
		header: m.items_status(),
		enableSorting: false,
		filterFn: facetedFilter,
		cell: ({ row }) => renderComponent(ItemStatusBadge, { status: row.original.status }),
	},
	{
		id: 'actions',
		enableSorting: false,
		enableHiding: false,
		header: '',
		cell: ({ row }) => renderComponent(ItemActions, { item: row.original, canUpdate, canDelete, onedit, onadjust, onchange }),
	},
]

export const itemFilters = (): FacetedFilterConfig[] => [
	{
		columnId: 'type',
		title: m.items_type(),
		options: ITEM_TYPES.map((value) => ({ value, label: itemTypeLabel(value) })),
	},
	{
		columnId: 'category',
		title: m.items_category(),
		options: ITEM_CATEGORIES.map((value) => ({ value, label: value })),
	},
	{
		columnId: 'stockHealth',
		title: m.items_stock_health(),
		options: STOCK_HEALTHS.map((value) => ({ value, label: stockHealthLabel(value) })),
	},
	{
		columnId: 'status',
		title: m.items_status(),
		options: ITEM_STATUSES.map((value) => ({ value, label: itemStatusLabel(value) })),
	},
]

export const itemSearch = () => ({
	columns: [
		{ value: 'sku', label: m.items_sku() },
		{ value: 'name', label: m.items_name() },
		{ value: 'category', label: m.items_category() },
	],
})
