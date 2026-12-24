<script lang="ts">
	import PackageIcon from '@lucide/svelte/icons/package'
	import type { ItemRow } from '#lib/items.js'

	let { item }: { item: Pick<ItemRow, 'sku' | 'name' | 'category' | 'imageUrl'> } = $props()
</script>

<div class="flex min-w-0 items-center gap-3">
	<div class="bg-muted border-border flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md border">
		{#if item.imageUrl}
			<img src={item.imageUrl} alt={item.name} width="36" height="36" loading="lazy" class="size-full object-cover" />
		{:else}
			<PackageIcon class="text-muted-foreground size-4" />
		{/if}
	</div>
	<div class="min-w-0">
		<p class="text-foreground truncate font-medium leading-tight">{item.name}</p>
		<p class="text-muted-foreground mt-0.5 truncate text-xs">
			<span class="font-mono tabular-nums">{item.sku}</span>
			<span aria-hidden="true"> · </span>
			<span>{item.category}</span>
		</p>
	</div>
</div>
