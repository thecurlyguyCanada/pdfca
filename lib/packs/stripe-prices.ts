/**
 * Live Stripe Price IDs for the catalog (CAD, tax-exclusive). Created by scripts/packs/stripe-setup.mjs.
 * Used only with a live secret key; env vars (see lib/packs/catalog.ts `priceEnv`) override them, which is how test
 * mode points at test prices.
 */
import type { PlanId, ProductId } from './catalog';

export const DEFAULT_PRICE_IDS: Partial<Record<ProductId | PlanId, string>> = {};
