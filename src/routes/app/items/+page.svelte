<script lang="ts">
	import AlertTriangleIcon from '@lucide/svelte/icons/alert-triangle'
	import ArchiveIcon from '@lucide/svelte/icons/archive'
	import CircleSlashIcon from '@lucide/svelte/icons/circle-slash'
	import PackageIcon from '@lucide/svelte/icons/package'
	import PlusIcon from '@lucide/svelte/icons/plus'
	import TrashIcon from '@lucide/svelte/icons/trash-2'
	import WalletIcon from '@lucide/svelte/icons/wallet'
	import { StatCards, type StatCard } from '#lib/components/dashboard/index.js'
	import { DataTable, runBulk, TableSource, type BulkAction } from '#lib/components/data-table/index.js'
	import { Button } from '#lib/components/ui/button/index.js'
	import { money } from '#lib/format.js'
	import { http } from '#lib/http.js'
	import { fromCents, type ItemRow, type ItemStats } from '#lib/items.js'
	import { m } from '#lib/paraglide/messages.js'
	import AdjustStockDialog from './AdjustStockDialog.svelte'
	import { itemColumns, itemFilters, itemSearch } from './columns'
	import ItemFormSheet from './ItemFormSheet.svelte'

	let { data } = $props()

	// svelte-ignore state_referenced_locally
	const source = new TableSource<ItemRow, ItemStats>({ path: '/api/items', initial: data.items })
	const refresh = () => void source.refresh()

	let formOpen = $state(false)
	let editing = $state<ItemRow | null>(null)
	let adjustOpen = $state(false)
	let adjusting = $state<ItemRow | null>(null)

	const openCreate = () => {
		editing = null
		formOpen = true
	}
	const openEdit = (item: ItemRow) => {
		editing = item
		formOpen = true
	}
	const openAdjust = (item: ItemRow) => {
		adjusting = item
		adjustOpen = true
	}

	// svelte-ignore state_referenced_locally
	const columns = itemColumns({
		canUpdate: data.canUpdate,
		canDelete: data.canDelete,
		onedit: openEdit,
		onadjust: openAdjust,
		onchange: refresh,
	})
	const filters = itemFilters()
	const search = itemSearch()

	const stats = $derived(source.stats ?? { total: 0, active: 0, inventoryValueCents: 0, lowStock: 0, outOfStock: 0 })

	const cards = $derived<StatCard[]>([
		{
			label: m.items_stat_total(),
			value: stats.total,
			icon: PackageIcon,
			hint: m.items_stat_total_hint({ active: stats.active }),
		},
		{
			label: m.items_stat_value(),
			value: money(fromCents(stats.inventoryValueCents)),
			icon: WalletIcon,
			hint: m.items_stat_value_hint(),
		},
		{
			label: m.items_stat_low(),
			value: stats.lowStock,
			icon: AlertTriangleIcon,
			hint: m.items_stat_low_hint(),
			tone: stats.lowStock > 0 ? 'destructive' : 'default',
		},
		{
			label: m.items_stat_out(),
			value: stats.outOfStock,
			icon: CircleSlashIcon,
			hint: m.items_stat_out_hint(),
			tone: stats.outOfStock > 0 ? 'destructive' : 'default',
		},
	])

	// svelte-ignore state_referenced_locally
	const bulkActions: BulkAction<ItemRow>[] = [
		...(data.canUpdate
			? [
					{
						id: 'archive',
						label: m.items_archive(),
						icon: ArchiveIcon,
						confirm: { title: m.items_archive_many_title(), actionLabel: m.items_archive() },
						run: async (rows: ItemRow[]) => {
							await runBulk(
								rows.filter((row) => row.status === 'active'),
								(row) => http.patch(`/api/items/${row.id}`, { action: 'archive' }),
								{
									loading: m.items_working(),
									success: (count) => m.items_archived_many({ count }),
									error: m.items_bulk_failed(),
								},
							)
							refresh()
						},
					},
				]
			: []),
		...(data.canDelete
			? [
					{
						id: 'delete',
						label: m.items_delete(),
						icon: TrashIcon,
						variant: 'destructive' as const,
						confirm: { title: m.items_delete_many_title(), actionLabel: m.items_delete() },
						run: async (rows: ItemRow[]) => {
							await runBulk(rows, (row) => http.delete(`/api/items/${row.id}`), {
								loading: m.items_working(),
								success: (count) => m.items_deleted_many({ count }),
								error: m.items_bulk_failed(),
							})
							refresh()
						},
					},
				]
			: []),
	]
</script>

<svelte:head>
	<title>{m.app_nav_items()} · {data.tenant.name}</title>
</svelte:head>

<div class="flex flex-col gap-6">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div class="flex flex-col gap-1">
			<h1 class="text-xl font-semibold tracking-tight">{m.app_nav_items()}</h1>
			<p class="text-muted-foreground text-sm">{m.items_desc()}</p>
		</div>
	</div>

	<StatCards {cards} columns={4} />

	<DataTable
		{source}
		{columns}
		{search}
		{filters}
		dateRange={{ columnId: 'createdAt' }}
		enableSelection={bulkActions.length > 0}
		{bulkActions}
		exportTitle={m.app_nav_items()}
		emptyMessage={m.items_empty()}
		syncUrl
	>
		{#snippet toolbarActions()}
			{#if data.canCreate}
				<Button size="sm" onclick={openCreate}>
					<PlusIcon data-icon="inline-start" />
					{m.items_new()}
				</Button>
			{/if}
		{/snippet}
	</DataTable>
</div>

{#if data.canCreate || data.canUpdate}
	<ItemFormSheet bind:open={formOpen} {editing} onsaved={refresh} />
{/if}

{#if data.canUpdate}
	<AdjustStockDialog bind:open={adjustOpen} item={adjusting} onsaved={refresh} />
{/if}
