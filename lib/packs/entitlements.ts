/**
 * Entitlements are computed, not stored: the list of paid Stripe purchases for one buyer (found by a keyed hash of
 * their email) is the source of truth. This keeps the system account-free and makes restore and extensions
 * stateless and idempotent: running it twice gives the same answer.
 */
import { PLANS, PRODUCTS, type PlanId, type ProductId, type Scope } from './catalog';

export interface Purchase {
    /** Stripe PaymentIntent ID, subscription ID, or any stable purchase ID. */
    id: string;
    product: ProductId | PlanId;
    /** Unix seconds when the payment succeeded. */
    created: number;
    /** Fully refunded purchases grant nothing. */
    refunded: boolean;
    /**
     * Monthly plans: the absolute end of access they pay for (trial end while the first 90 days run, then the
     * current period end; the cancel date once cancelled).
     */
    until?: number;
}

export interface Entitlement {
    scope: Scope;
    /** Unix seconds when access ends. */
    exp: number;
    /** Purchases that contributed (for revocation on refund). */
    purchaseIds: string[];
}

const DAY = 86400;

/**
 * Base products set access to at least purchase + days. Extensions add days on top of whatever the buyer holds at
 * the time of purchase (or from the purchase date if access had already lapsed). Purchases are applied in time
 * order, so buying an extension before the base product still counts.
 */
export function computeEntitlements(purchases: Purchase[]): Entitlement[] {
    const byScope = new Map<Scope, Entitlement>();
    const seen = new Set<string>();
    const sorted = [...purchases].sort((a, b) => a.created - b.created || a.id.localeCompare(b.id));
    for (const p of sorted) {
        if (p.refunded || seen.has(p.id)) continue;
        seen.add(p.id);
        const plan = PLANS[p.product as PlanId];
        if (plan) {
            if (!p.until) continue;
            for (const scope of plan.grants) {
                const cur = byScope.get(scope);
                byScope.set(scope, { scope, exp: Math.max(cur?.exp ?? 0, p.until), purchaseIds: [...(cur?.purchaseIds ?? []), p.id] });
            }
            continue;
        }
        const product = PRODUCTS[p.product as ProductId];
        if (!product) continue;
        for (const scope of product.grants) {
            const cur = byScope.get(scope);
            const curExp = cur?.exp ?? 0;
            const exp = product.kind === 'extension'
                ? Math.max(curExp, p.created) + product.days * DAY
                : Math.max(curExp, p.created + product.days * DAY);
            byScope.set(scope, { scope, exp, purchaseIds: [...(cur?.purchaseIds ?? []), p.id] });
        }
    }
    return [...byScope.values()];
}

export const isActive = (e: { exp: number }, nowSec = Math.floor(Date.now() / 1000)) => e.exp > nowSec;
