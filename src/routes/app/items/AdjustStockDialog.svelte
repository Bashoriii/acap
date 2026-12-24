<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js'
	import * as Dialog from '#lib/components/ui/dialog/index.js'
	import * as Field from '#lib/components/ui/field/index.js'
	import { Input } from '#lib/components/ui/input/index.js'
	import * as Select from '#lib/components/ui/select/index.js'
	import { Spinner } from '#lib/components/ui/spinner/index.js'
	import { apiForm } from '#lib/forms.js'
	import { http } from '#lib/http.js'
	import { applyStockAdjustment, STOCK_ADJUST_MODES, stockAdjustmentSchema, type ItemRow, type StockAdjustMode } from '#lib/items.js'
	import { m } from '#lib/paraglide/messages.js'

	let {
		open = $bindable(false),
		item = null,
		onsaved,
	}: {
		open: boolean
		item: ItemRow | null
		onsaved: () => void
	} = $props()

	const modeLabel = (mode: StockAdjustMode): string =>
		mode === 'add' ? m.items_adjust_add() : mode === 'subtract' ? m.items_adjust_subtract() : m.items_adjust_set()

	const blank = { mode: 'add' as StockAdjustMode, quantity: 1, reason: '' }

	const form = apiForm(stockAdjustmentSchema, {
		id: 'adjust-stock',
		initial: blank,
		submit: (data) => {
			if (!item) {
				throw new Error('No item selected')
			}

			return http.patch(`/api/items/${item.id}`, { action: 'adjust-stock', ...data })
		},
		success: (data) => {
			const next = item ? applyStockAdjustment(item.stockOnHand, data.mode, data.quantity) : data.quantity

			return m.items_adjusted({ name: item?.name ?? '', count: next, unit: item?.unit ?? '' })
		},
		onSuccess: () => {
			open = false
			onsaved()
		},
	})
	const { form: values, errors, submitting, enhance } = form
	const shown = (messages?: string[]) => messages?.map((message) => ({ message }))

	const previewStock = $derived(item ? applyStockAdjustment(item.stockOnHand, $values.mode, Number($values.quantity) || 0) : 0)

	$effect(() => {
		if (open) {
			form.reset({ data: blank, newState: blank })
		}
	})
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
		{#if item}
			<form method="POST" use:enhance novalidate class="flex flex-col gap-5">
				<Dialog.Header>
					<Dialog.Title>{m.items_adjust_title({ name: item.name })}</Dialog.Title>
					<Dialog.Description>{m.items_adjust_desc()}</Dialog.Description>
				</Dialog.Header>

				<Field.Group>
					<Field.Field data-invalid={$errors.mode ? true : undefined}>
						<Field.Label for="adjust-mode">{m.items_adjust_mode()}</Field.Label>
						<Select.Root type="single" bind:value={() => $values.mode, (value) => ($values.mode = value as StockAdjustMode)}>
							<Select.Trigger id="adjust-mode" class="w-full">{modeLabel($values.mode)}</Select.Trigger>
							<Select.Content>
								{#each STOCK_ADJUST_MODES as mode (mode)}
									<Select.Item value={mode} label={modeLabel(mode)}>{modeLabel(mode)}</Select.Item>
								{/each}
							</Select.Content>
						</Select.Root>
						<Field.Error errors={shown($errors.mode)} />
					</Field.Field>

					<Field.Field data-invalid={$errors.quantity ? true : undefined}>
						<Field.Label for="adjust-qty">{m.items_adjust_qty()}</Field.Label>
						<Input
							id="adjust-qty"
							type="number"
							min="0"
							step="1"
							class="tabular-nums"
							bind:value={$values.quantity}
							aria-invalid={$errors.quantity ? true : undefined}
						/>
						<Field.Error errors={shown($errors.quantity)} />
					</Field.Field>

					<Field.Field data-invalid={$errors.reason ? true : undefined}>
						<Field.Label for="adjust-reason">{m.items_adjust_reason()}</Field.Label>
						<Input
							id="adjust-reason"
							placeholder={m.items_adjust_reason_placeholder()}
							autocomplete="off"
							bind:value={$values.reason}
							aria-invalid={$errors.reason ? true : undefined}
						/>
						<Field.Error errors={shown($errors.reason)} />
					</Field.Field>
				</Field.Group>

				<div class="bg-muted border-border flex items-center justify-between rounded-md border px-3.5 py-2.5 text-sm">
					<span class="text-muted-foreground">{m.items_adjust_preview()}</span>
					<span class="font-mono font-semibold tabular-nums {previewStock < 0 ? 'text-destructive' : 'text-foreground'}">
						{item.stockOnHand} → {previewStock}
						{item.unit}
					</span>
				</div>

				<Dialog.Footer>
					<Dialog.Close>
						{#snippet child({ props })}
							<Button {...props} variant="outline">{m.table_cancel()}</Button>
						{/snippet}
					</Dialog.Close>
					<Button type="submit" disabled={$submitting || previewStock < 0}>
						{#if $submitting}<Spinner data-icon="inline-start" />{/if}
						{m.items_adjust_apply()}
					</Button>
				</Dialog.Footer>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>
