<script lang="ts">
	import ImageOffIcon from '@lucide/svelte/icons/image-off'
	import { Button } from '#lib/components/ui/button/index.js'
	import * as Field from '#lib/components/ui/field/index.js'
	import { Input } from '#lib/components/ui/input/index.js'
	import * as Select from '#lib/components/ui/select/index.js'
	import * as Sheet from '#lib/components/ui/sheet/index.js'
	import { Spinner } from '#lib/components/ui/spinner/index.js'
	import { Textarea } from '#lib/components/ui/textarea/index.js'
	import { apiForm } from '#lib/forms.js'
	import { http } from '#lib/http.js'
	import {
		fromCents,
		grossMarginPercent,
		ITEM_CATEGORIES,
		ITEM_THUMBNAILS,
		ITEM_TYPES,
		ITEM_UNITS,
		itemInputSchema,
		itemTypeLabel,
		toCents,
		type ItemInput,
		type ItemRow,
		type ItemType,
	} from '#lib/items.js'
	import { m } from '#lib/paraglide/messages.js'

	let {
		open = $bindable(false),
		editing = null,
		onsaved,
	}: {
		open: boolean
		editing: ItemRow | null
		onsaved: () => void
	} = $props()

	const toFormValues = (item: ItemRow | null): ItemInput =>
		item
			? {
					sku: item.sku,
					name: item.name,
					description: item.description,
					type: item.type,
					category: item.category,
					unit: item.unit,
					cost: fromCents(item.costCents),
					price: fromCents(item.priceCents),
					stockOnHand: item.stockOnHand,
					reorderPoint: item.reorderPoint,
					imageUrl: item.imageUrl ?? '',
				}
			: {
					sku: '',
					name: '',
					description: '',
					type: 'inventory',
					category: 'Finished Goods',
					unit: 'pcs',
					cost: 0,
					price: 0,
					stockOnHand: 0,
					reorderPoint: 10,
					imageUrl: '',
				}

	const form = apiForm(itemInputSchema, {
		id: 'item-form',
		initial: toFormValues(null),
		submit: (data) => (editing ? http.patch(`/api/items/${editing.id}`, { action: 'update', ...data }) : http.post('/api/items', data)),
		success: (data) => (editing ? m.items_updated({ name: data.name }) : m.items_created({ name: data.name })),
		onSuccess: () => {
			open = false
			onsaved()
		},
	})
	const { form: values, errors, submitting, enhance } = form

	const shown = (messages?: string[]) => messages?.map((message) => ({ message }))
	const isInventory = $derived($values.type === 'inventory')
	const margin = $derived(grossMarginPercent(toCents(Number($values.cost) || 0), toCents(Number($values.price) || 0)))

	$effect(() => {
		if (open) {
			const next = toFormValues(editing)

			form.reset({ data: next, newState: next })
		}
	})
</script>

<Sheet.Root bind:open>
	<Sheet.Content side="right" class="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
		<form method="POST" use:enhance novalidate class="flex min-h-0 flex-1 flex-col">
			<Sheet.Header class="border-border border-b px-6 py-4">
				<Sheet.Title>{editing ? m.items_form_edit_title({ name: editing.name }) : m.items_form_create_title()}</Sheet.Title>
				<Sheet.Description>{editing ? m.items_form_edit_desc() : m.items_form_create_desc()}</Sheet.Description>
			</Sheet.Header>

			<div class="flex-1 overflow-y-auto px-6 py-5">
				<Field.Group>
					<div class="grid gap-4 sm:grid-cols-2">
						<Field.Field data-invalid={$errors.sku ? true : undefined}>
							<Field.Label for="item-sku">{m.items_sku()}</Field.Label>
							<Input
								id="item-sku"
								placeholder={m.items_sku_placeholder()}
								class="font-mono uppercase tabular-nums"
								autocomplete="off"
								bind:value={$values.sku}
								aria-invalid={$errors.sku ? true : undefined}
							/>
							<Field.Error errors={shown($errors.sku)} />
						</Field.Field>

						<Field.Field data-invalid={$errors.type ? true : undefined}>
							<Field.Label for="item-type">{m.items_type()}</Field.Label>
							<Select.Root type="single" bind:value={() => $values.type, (value) => ($values.type = value as ItemType)}>
								<Select.Trigger id="item-type" class="w-full">{itemTypeLabel($values.type)}</Select.Trigger>
								<Select.Content>
									{#each ITEM_TYPES as type (type)}
										<Select.Item value={type} label={itemTypeLabel(type)}>{itemTypeLabel(type)}</Select.Item>
									{/each}
								</Select.Content>
							</Select.Root>
							<Field.Error errors={shown($errors.type)} />
						</Field.Field>
					</div>

					<Field.Field data-invalid={$errors.name ? true : undefined}>
						<Field.Label for="item-name">{m.items_name()}</Field.Label>
						<Input
							id="item-name"
							placeholder={m.items_name_placeholder()}
							autocomplete="off"
							bind:value={$values.name}
							aria-invalid={$errors.name ? true : undefined}
						/>
						<Field.Error errors={shown($errors.name)} />
					</Field.Field>

					<div class="grid gap-4 sm:grid-cols-2">
						<Field.Field data-invalid={$errors.category ? true : undefined}>
							<Field.Label for="item-category">{m.items_category()}</Field.Label>
							<Select.Root type="single" bind:value={() => $values.category, (value) => ($values.category = value)}>
								<Select.Trigger id="item-category" class="w-full">{$values.category}</Select.Trigger>
								<Select.Content>
									{#each ITEM_CATEGORIES as category (category)}
										<Select.Item value={category} label={category}>{category}</Select.Item>
									{/each}
								</Select.Content>
							</Select.Root>
							<Field.Error errors={shown($errors.category)} />
						</Field.Field>

						<Field.Field data-invalid={$errors.unit ? true : undefined}>
							<Field.Label for="item-unit">{m.items_unit()}</Field.Label>
							<Select.Root type="single" bind:value={() => $values.unit, (value) => ($values.unit = value)}>
								<Select.Trigger id="item-unit" class="w-full">{$values.unit}</Select.Trigger>
								<Select.Content>
									{#each ITEM_UNITS as unit (unit)}
										<Select.Item value={unit} label={unit}>{unit}</Select.Item>
									{/each}
								</Select.Content>
							</Select.Root>
							<Field.Error errors={shown($errors.unit)} />
						</Field.Field>
					</div>

					<div class="grid gap-4 sm:grid-cols-2">
						<Field.Field data-invalid={$errors.cost ? true : undefined}>
							<Field.Label for="item-cost">{m.items_cost()}</Field.Label>
							<Input
								id="item-cost"
								type="number"
								min="0"
								step="0.01"
								class="tabular-nums"
								bind:value={$values.cost}
								aria-invalid={$errors.cost ? true : undefined}
							/>
							<Field.Error errors={shown($errors.cost)} />
						</Field.Field>

						<Field.Field data-invalid={$errors.price ? true : undefined}>
							<div class="flex items-center justify-between gap-2">
								<Field.Label for="item-price">{m.items_price()}</Field.Label>
								{#if margin !== null}
									<span class="text-xs font-medium tabular-nums {margin < 0 ? 'text-destructive' : 'text-muted-foreground'}">
										{m.items_margin_hint({ margin })}
									</span>
								{/if}
							</div>
							<Input
								id="item-price"
								type="number"
								min="0"
								step="0.01"
								class="tabular-nums"
								bind:value={$values.price}
								aria-invalid={$errors.price ? true : undefined}
							/>
							<Field.Error errors={shown($errors.price)} />
						</Field.Field>
					</div>

					{#if isInventory}
						<div class="grid gap-4 sm:grid-cols-2">
							<Field.Field data-invalid={$errors.stockOnHand ? true : undefined}>
								<Field.Label for="item-stock">{m.items_stock()}</Field.Label>
								<Input
									id="item-stock"
									type="number"
									min="0"
									step="1"
									class="tabular-nums"
									bind:value={$values.stockOnHand}
									aria-invalid={$errors.stockOnHand ? true : undefined}
								/>
								<Field.Error errors={shown($errors.stockOnHand)} />
							</Field.Field>

							<Field.Field data-invalid={$errors.reorderPoint ? true : undefined}>
								<Field.Label for="item-reorder">{m.items_reorder_point()}</Field.Label>
								<Input
									id="item-reorder"
									type="number"
									min="0"
									step="1"
									class="tabular-nums"
									bind:value={$values.reorderPoint}
									aria-invalid={$errors.reorderPoint ? true : undefined}
								/>
								<Field.Error errors={shown($errors.reorderPoint)} />
							</Field.Field>
						</div>
					{:else}
						<p class="text-muted-foreground bg-muted rounded-md px-3 py-2 text-xs">{m.items_inventory_only_hint()}</p>
					{/if}

					<Field.Field>
						<Field.Label>{m.items_thumbnail()}</Field.Label>
						<div class="grid grid-cols-5 gap-2">
							<button
								type="button"
								onclick={() => ($values.imageUrl = '')}
								aria-label={m.items_thumbnail_none()}
								aria-pressed={!$values.imageUrl}
								class="bg-muted hover:border-foreground/40 flex aspect-square flex-col items-center justify-center rounded-md border transition-colors {!$values.imageUrl
									? 'border-primary ring-primary/30 ring-2'
									: 'border-border'}"
							>
								<ImageOffIcon class="text-muted-foreground size-4" />
							</button>
							{#each ITEM_THUMBNAILS as thumb (thumb.url)}
								{@const selected = $values.imageUrl === thumb.url}
								<button
									type="button"
									onclick={() => ($values.imageUrl = thumb.url)}
									aria-label={thumb.label()}
									aria-pressed={selected}
									class="bg-muted hover:border-foreground/40 aspect-square overflow-hidden rounded-md border transition-colors {selected
										? 'border-primary ring-primary/30 ring-2'
										: 'border-border'}"
								>
									<img src={thumb.url} alt={thumb.label()} width="64" height="64" class="size-full object-cover" />
								</button>
							{/each}
						</div>
					</Field.Field>

					<Field.Field data-invalid={$errors.description ? true : undefined}>
						<Field.Label for="item-description">{m.items_description()}</Field.Label>
						<Textarea
							id="item-description"
							rows={3}
							placeholder={m.items_description_placeholder()}
							bind:value={$values.description}
							aria-invalid={$errors.description ? true : undefined}
						/>
						<Field.Error errors={shown($errors.description)} />
					</Field.Field>
				</Field.Group>
			</div>

			<Sheet.Footer class="border-border bg-background flex-row justify-end gap-2 border-t px-6 py-4">
				<Sheet.Close>
					{#snippet child({ props })}
						<Button {...props} variant="outline">{m.table_cancel()}</Button>
					{/snippet}
				</Sheet.Close>
				<Button type="submit" disabled={$submitting}>
					{#if $submitting}<Spinner data-icon="inline-start" />{/if}
					{editing ? m.items_save() : m.items_new()}
				</Button>
			</Sheet.Footer>
		</form>
	</Sheet.Content>
</Sheet.Root>
