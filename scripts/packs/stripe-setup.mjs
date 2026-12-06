#!/usr/bin/env node
/**
 * Create (or find) one Stripe Product + Price per pack catalog entry, and print the env lines that point the app at
 * them. Idempotent: an active Price whose metadata.catalog_id matches and whose amount, currency and interval agree is
 * reused. Live prices already exist (lib/packs/stripe-prices.ts), so this is mainly for test mode:
 *
 *   STRIPE_SECRET_KEY=sk_test_... npm run packs:stripe-setup                # dry run: shows what it would do
 *   STRIPE_SECRET_KEY=sk_test_... npm run packs:stripe-setup -- --apply     # creates what is missing
 *
 * A live key is refused unless --live is also passed.
 */
import Stripe from 'stripe';
import { PRODUCTS, PLANS } from '../../lib/packs/catalog.ts';

const apply = process.argv.includes('--apply');
const key = process.env.STRIPE_SECRET_KEY || '';
if (!key) { console.error('Set STRIPE_SECRET_KEY.'); process.exit(1); }
if (/^(sk|rk)_live/.test(key) && !process.argv.includes('--live')) { console.error('Live key: live prices already exist in lib/packs/stripe-prices.ts. Pass --live to run anyway.'); process.exit(1); }

const stripe = new Stripe(key);
const SITE = 'https://www.pdfcanada.ca';
const urlFor = (id) => (id.includes('exam') || id.startsWith('ext:') ? `${SITE}/en/exam-prep` : id.includes('landlord') ? `${SITE}/en/packs/landlord` : `${SITE}/en/packs/letters`);
const items = [
    ...Object.values(PRODUCTS).map((p) => ({ id: p.id, name: p.name.en, cents: p.priceCents, monthly: false, env: p.priceEnv })),
    ...Object.values(PLANS).map((p) => ({ id: p.id, name: p.name.en, cents: p.priceCents, monthly: true, env: p.priceEnv })),
];

const lines = [];
try {
for (const it of items) {
    const found = await stripe.prices.search({ query: `active:'true' AND metadata['catalog_id']:'${it.id}'`, limit: 10 });
    const match = found.data.find((p) => p.currency === 'cad' && p.unit_amount === it.cents && (it.monthly ? p.recurring?.interval === 'month' : !p.recurring));
    if (match) { lines.push(`${it.env}=${match.id}`); console.error(`ok      ${it.id} ${match.id}`); continue; }
    if (!apply) { console.error(`missing ${it.id} (${(it.cents / 100).toFixed(2)} CAD${it.monthly ? '/month' : ''})`); continue; }
    const meta = { src: 'pdfcanada-packs', catalog_id: it.id };
    const product = await stripe.products.create({
        name: it.name, url: urlFor(it.id), metadata: meta, ...(it.monthly ? { statement_descriptor: 'PDFCANADA.CA' } : {}),
        default_price_data: { currency: 'cad', unit_amount: it.cents, tax_behavior: 'exclusive', metadata: meta, ...(it.monthly ? { recurring: { interval: 'month' } } : {}) },
    });
    lines.push(`${it.env}=${product.default_price}`);
    console.error(`created ${it.id} ${product.default_price}`);
}
} catch (e) {
    console.error(`Stripe error: ${e?.message || e}`);
    process.exit(1);
}
console.log(lines.join('\n'));
if (!apply && lines.length < items.length) console.error('\nDry run. Re-run with --apply to create the missing prices.');
