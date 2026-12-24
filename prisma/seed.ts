import { PrismaPg } from '@prisma/adapter-pg'
import { hashPassword } from 'better-auth/crypto'
import { PrismaClient } from '../src/lib/server/db/generated/client'

// Development data. Idempotent: safe to run again. Runs as the owner ( tenants are not
// writable by the app ): bun run db:seed
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_OWNER_URL }) })

const slug = process.env.TENANT_SLUG || 'default'
const name = process.env.TENANT_NAME || 'Acme Inc'

// An admin who signs in with a password. The owner bypasses RLS, so tenantId is set
// explicitly; the hash is better-auth's own scrypt. An existing account is left as it is.
async function seedAdmin(tenantId: string, label: string, email: string | undefined, password: string | undefined, userName: string) {
	if (!email || !password) {
		return console.log(`· no ${label} email / password: skipped`)
	}

	email = email.toLowerCase()

	if (await prisma.user.findUnique({ where: { tenantId_email: { tenantId, email } } })) {
		return console.log(`· ${label} ${email} exists`)
	}

	const hash = await hashPassword(password)

	await prisma.$transaction(async (tx) => {
		const user = await tx.user.create({ data: { tenantId, email, name: userName, role: 'admin', emailVerified: true } })

		// better-auth's credential account: accountId is the user id.
		await tx.account.create({ data: { tenantId, userId: user.id, providerId: 'credential', accountId: user.id, password: hash } })
	})
	console.log(`✔ ${label} ${email}`)
}

const SEED_ITEMS = [
	{
		sku: 'COF-ARA-1KG',
		name: 'Arabica Coffee Beans (1 kg)',
		description: 'Single-origin roasted whole beans for retail and wholesale orders.',
		type: 'inventory' as const,
		category: 'Finished Goods',
		unit: 'bag',
		costCents: 1150,
		priceCents: 2200,
		stockOnHand: 84,
		reorderPoint: 20,
		imageUrl: '/images/items/coffee-beans.webp',
	},
	{
		sku: 'COF-ROB-1KG',
		name: 'Robusta Espresso Blend (1 kg)',
		description: 'Dark-roast house blend packed in valve-sealed bags.',
		type: 'inventory' as const,
		category: 'Finished Goods',
		unit: 'bag',
		costCents: 890,
		priceCents: 1750,
		stockOnHand: 12,
		reorderPoint: 15,
		imageUrl: '/images/items/coffee-beans.webp',
	},
	{
		sku: 'PKG-BOX-S',
		name: 'Corrugated Mailer Box (Small)',
		description: 'Double-wall kraft shipping box for single-item parcels.',
		type: 'inventory' as const,
		category: 'Packaging',
		unit: 'box',
		costCents: 140,
		priceCents: 250,
		stockOnHand: 420,
		reorderPoint: 100,
		imageUrl: '/images/items/shipping-box.webp',
	},
	{
		sku: 'PKG-BOX-L',
		name: 'Corrugated Carton Box (Large)',
		description: 'Reinforced warehouse shipping carton for bulk dispatch.',
		type: 'inventory' as const,
		category: 'Packaging',
		unit: 'box',
		costCents: 310,
		priceCents: 520,
		stockOnHand: 18,
		reorderPoint: 30,
		imageUrl: '/images/items/shipping-box.webp',
	},
	{
		sku: 'HW-PRT-80MM',
		name: 'Thermal Receipt Printer 80mm',
		description: 'High-speed USB/LAN POS thermal printer with auto-cutter.',
		type: 'inventory' as const,
		category: 'Hardware',
		unit: 'pcs',
		costCents: 6800,
		priceCents: 12900,
		stockOnHand: 16,
		reorderPoint: 5,
		imageUrl: '/images/items/receipt-printer.webp',
	},
	{
		sku: 'HW-SCN-2D',
		name: 'Wireless 2D Barcode Scanner',
		description: 'Bluetooth handheld scanner for stock counts and checkout.',
		type: 'inventory' as const,
		category: 'Hardware',
		unit: 'pcs',
		costCents: 3900,
		priceCents: 7900,
		stockOnHand: 0,
		reorderPoint: 6,
		imageUrl: '/images/items/barcode-scanner.webp',
	},
	{
		sku: 'CON-LBL-4X6',
		name: 'Direct Thermal Label Roll (4×6 in)',
		description: '500 perforated shipping labels per roll, BPA-free.',
		type: 'inventory' as const,
		category: 'Consumables',
		unit: 'roll',
		costCents: 520,
		priceCents: 1100,
		stockOnHand: 95,
		reorderPoint: 25,
		imageUrl: '/images/items/label-roll.webp',
	},
	{
		sku: 'MRCH-TMB-16',
		name: 'Insulated Steel Tumbler (16 oz)',
		description: 'Matte-coated stainless steel tumbler for merchandise sales.',
		type: 'inventory' as const,
		category: 'Finished Goods',
		unit: 'pcs',
		costCents: 740,
		priceCents: 1850,
		stockOnHand: 58,
		reorderPoint: 15,
		imageUrl: '/images/items/tumbler-steel.webp',
	},
	{
		sku: 'CON-PPR-A4',
		name: 'A4 Copy Paper 80gsm (500 sheets)',
		description: 'Bright white office paper for invoices and picking lists.',
		type: 'inventory' as const,
		category: 'Consumables',
		unit: 'ream',
		costCents: 380,
		priceCents: 650,
		stockOnHand: 64,
		reorderPoint: 20,
		imageUrl: '/images/items/paper-ream.webp',
	},
	{
		sku: 'RAW-FLR-25',
		name: 'Industrial Label Adhesive (1 kg)',
		description: 'Bulk raw adhesive compound for packaging line.',
		type: 'inventory' as const,
		category: 'Raw Materials',
		unit: 'kg',
		costCents: 1420,
		priceCents: 2400,
		stockOnHand: 34,
		reorderPoint: 10,
		imageUrl: '/images/items/label-roll.webp',
	},
	{
		sku: 'NON-BAG-KRF',
		name: 'Branded Kraft Carry Bag (Pack)',
		description: 'Shopper bag issued at counter; expensed directly on purchase.',
		type: 'non_inventory' as const,
		category: 'Packaging',
		unit: 'box',
		costCents: 1200,
		priceCents: 0,
		stockOnHand: 0,
		reorderPoint: 0,
		imageUrl: '/images/items/shipping-box.webp',
	},
	{
		sku: 'SRV-ACC-SET',
		name: 'Inventory Setup & Reconciliation',
		description: 'Hourly advisory service for opening balances and chart of accounts.',
		type: 'service' as const,
		category: 'Services',
		unit: 'hour',
		costCents: 4500,
		priceCents: 12500,
		stockOnHand: 0,
		reorderPoint: 0,
		imageUrl: '/images/items/accounting-service.webp',
	},
]

async function seedItems(tenantId: string) {
	for (const item of SEED_ITEMS) {
		await prisma.item.upsert({
			where: { tenantId_sku: { tenantId, sku: item.sku } },
			update: {},
			create: { tenantId, ...item },
		})
	}
	console.log(`✔ seeded ${SEED_ITEMS.length} catalog items`)
}

try {
	const tenant = await prisma.tenant.upsert({ where: { slug }, update: {}, create: { slug, name } })

	console.log(`✔ tenant "${tenant.slug}" ( ${tenant.id} )`)

	// The first admin: sign-up is off by default, so someone has to exist.
	await seedAdmin(tenant.id, 'admin', process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD, process.env.ADMIN_NAME || 'Admin')

	// A demo admin with a known password, for local work and coding agents. Never in production.
	if (process.env.NODE_ENV === 'production') {
		console.log('· production: skipped the demo admin and sample catalog items')
	} else {
		await seedAdmin(tenant.id, 'demo admin', process.env.DEMO_EMAIL, process.env.DEMO_PASSWORD, 'Demo')
		await seedItems(tenant.id)
	}
} finally {
	await prisma.$disconnect()
}
