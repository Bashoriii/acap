<script lang="ts">
	import AlertTriangleIcon from '@lucide/svelte/icons/alert-triangle'
	import CircleSlashIcon from '@lucide/svelte/icons/circle-slash'
	import { Badge } from '#lib/components/ui/badge/index.js'
	import { stockHealthLabel, stockHealthOf, type ItemRow } from '#lib/items.js'

	let { item }: { item: Pick<ItemRow, 'type' | 'stockOnHand' | 'reorderPoint'> } = $props()

	const health = $derived(stockHealthOf(item))
	const label = $derived(stockHealthLabel(health))
</script>

{#if health === 'out_of_stock'}
	<Badge variant="destructive" class="gap-1 whitespace-nowrap">
		<CircleSlashIcon class="size-3" />
		{label}
	</Badge>
{:else if health === 'low_stock'}
	<Badge variant="outline" class="gap-1 border-destructive/50 text-destructive whitespace-nowrap">
		<AlertTriangleIcon class="size-3" />
		{label}
	</Badge>
{:else if health === 'in_stock'}
	<Badge variant="secondary" class="whitespace-nowrap">{label}</Badge>
{:else}
	<Badge variant="outline" class="text-muted-foreground whitespace-nowrap">{label}</Badge>
{/if}
