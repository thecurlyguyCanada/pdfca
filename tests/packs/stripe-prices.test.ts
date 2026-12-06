import { describe, it, expect } from 'vitest';
import { PRODUCTS, PLANS } from '@/lib/packs/catalog';
import { DEFAULT_PRICE_IDS } from '@/lib/packs/stripe-prices';

describe('live price IDs', () => {
    it('cover every product and plan, with no duplicates', () => {
        const ids = [...Object.keys(PRODUCTS), ...Object.keys(PLANS)];
        for (const id of ids) expect(DEFAULT_PRICE_IDS[id as keyof typeof DEFAULT_PRICE_IDS], id).toMatch(/^price_[A-Za-z0-9]+$/);
        expect(new Set(Object.values(DEFAULT_PRICE_IDS)).size).toBe(ids.length);
        expect(Object.keys(DEFAULT_PRICE_IDS).sort()).toEqual(ids.sort());
    });
});
