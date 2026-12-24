<script lang="ts">
	import ArchiveIcon from '@lucide/svelte/icons/archive'
	import ArchiveRestoreIcon from '@lucide/svelte/icons/archive-restore'
	import BoxesIcon from '@lucide/svelte/icons/boxes'
	import EllipsisIcon from '@lucide/svelte/icons/ellipsis'
	import PencilIcon from '@lucide/svelte/icons/pencil'
	import TrashIcon from '@lucide/svelte/icons/trash-2'
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js'
	import { Button } from '#lib/components/ui/button/index.js'
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js'
	import { mutate } from '#lib/mutate.js'
	import { m } from '#lib/paraglide/messages.js'
	import type { ItemRow } from '#lib/items.js'

	let {
		item,
		canUpdate,
		canDelete,
		onedit,
		onadjust,
		onchange,
	}: {
		item: ItemRow
		canUpdate: boolean
		canDelete: boolean
		onedit: (item: ItemRow) => void
		onadjust: (item: ItemRow) => void
		onchange: () => void
	} = $props()

	let confirmDelete = $state(false)
	const path = $derived(`/api/items/${item.id}`)
	const name = $derived(item.name)

	const toggleArchive = () =>
		mutate(path, {
			method: 'PATCH',
			body: { action: item.status === 'archived' ? 'restore' : 'archive' },
			success: item.status === 'archived' ? m.items_restored_toast({ name }) : m.items_archived_toast({ name }),
			refresh: false,
			onSuccess: onchange,
		})

	const remove = () =>
		mutate(path, {
			method: 'DELETE',
			success: m.items_deleted({ name }),
			refresh: false,
			onSuccess: onchange,
		})
</script>

{#if canUpdate || canDelete}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" size="icon-sm" aria-label={m.items_actions({ name })}>
					<EllipsisIcon />
				</Button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end" class="w-48">
			{#if canUpdate}
				<DropdownMenu.Group>
					<DropdownMenu.Item onclick={() => onedit(item)}>
						<PencilIcon />
						{m.items_edit()}
					</DropdownMenu.Item>
					{#if item.type === 'inventory'}
						<DropdownMenu.Item onclick={() => onadjust(item)}>
							<BoxesIcon />
							{m.items_adjust_stock()}
						</DropdownMenu.Item>
					{/if}
					<DropdownMenu.Item onclick={() => void toggleArchive()}>
						{#if item.status === 'archived'}
							<ArchiveRestoreIcon />
							{m.items_restore()}
						{:else}
							<ArchiveIcon />
							{m.items_archive()}
						{/if}
					</DropdownMenu.Item>
				</DropdownMenu.Group>
			{/if}
			{#if canUpdate && canDelete}
				<DropdownMenu.Separator />
			{/if}
			{#if canDelete}
				<DropdownMenu.Group>
					<DropdownMenu.Item variant="destructive" onclick={() => (confirmDelete = true)}>
						<TrashIcon />
						{m.items_delete()}
					</DropdownMenu.Item>
				</DropdownMenu.Group>
			{/if}
		</DropdownMenu.Content>
	</DropdownMenu.Root>

	<AlertDialog.Root bind:open={confirmDelete}>
		<AlertDialog.Content>
			<AlertDialog.Header>
				<AlertDialog.Title>{m.items_delete_title({ name })}</AlertDialog.Title>
				<AlertDialog.Description>{m.items_delete_desc()}</AlertDialog.Description>
			</AlertDialog.Header>
			<AlertDialog.Footer>
				<AlertDialog.Cancel>{m.table_cancel()}</AlertDialog.Cancel>
				<AlertDialog.Action
					variant="destructive"
					onclick={() => {
						void remove()
						confirmDelete = false
					}}>{m.items_delete()}</AlertDialog.Action
				>
			</AlertDialog.Footer>
		</AlertDialog.Content>
	</AlertDialog.Root>
{/if}
