import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vite-plus/test'

/* ―― » Every user-facing string is a message in both locales, with identical
        interpolation placeholders and non-empty translations. */
const load = (file: string): Record<string, string> => {
	const parsed = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>
	const { $schema: _, ...messages } = parsed

	return messages
}

const placeholders = (text: string): string[] => [...text.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((match) => match[1]).sort()

describe('i18n parity', () => {
	const en = load('messages/en.json')
	const id = load('messages/id.json')

	it('defines the exact same message keys in en.json and id.json', () => {
		const enKeys = Object.keys(en)
		const idKeys = Object.keys(id)
		const idSet = new Set(idKeys)
		const enSet = new Set(enKeys)

		expect(enKeys.filter((key) => !idSet.has(key))).toEqual([])
		expect(idKeys.filter((key) => !enSet.has(key))).toEqual([])
	})

	it('keeps interpolation placeholders identical across locales', () => {
		const mismatches = Object.keys(en).filter((key) => key in id && JSON.stringify(placeholders(en[key])) !== JSON.stringify(placeholders(id[key])))

		expect(mismatches).toEqual([])
	})

	it('has no empty message strings', () => {
		const emptyEn = Object.entries(en)
			.filter(([, value]) => typeof value !== 'string' || value.trim().length === 0)
			.map(([key]) => key)
		const emptyId = Object.entries(id)
			.filter(([, value]) => typeof value !== 'string' || value.trim().length === 0)
			.map(([key]) => key)

		expect(emptyEn).toEqual([])
		expect(emptyId).toEqual([])
	})
})
