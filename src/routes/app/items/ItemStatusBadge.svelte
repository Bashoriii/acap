<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.js'
	import { itemStatusLabel, type ItemStatus } from '#lib/items.js'

	let { status }: { status: ItemStatus } = $props()
</script>

<Badge variant={status === 'active' ? 'secondary' : 'outline'} class={status === 'archived' ? 'text-muted-foreground' : ''}>
	{itemStatusLabel(status)}
</Badge>
