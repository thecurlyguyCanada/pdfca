import { describe, expect, it } from 'vitest';
import { computeEntitlements } from '@/lib/packs/entitlements';

const DAY = 86400;
const T0 = 1_800_000_000;

describe('computeEntitlements', () => {
    it('grants 90 days for an exam purchase', () => {
        const [e] = computeEntitlements([{ id: 'pi_1', product: 'exam:nacc-psw', created: T0, refunded: false }]);
        expect(e.scope).toBe('exam:nacc-psw');
        expect(e.exp).toBe(T0 + 90 * DAY);
    });

    it('extension adds 60 days on top of remaining access', () => {
        const es = computeEntitlements([
            { id: 'pi_1', product: 'exam:rex-pn', created: T0, refunded: false },
            { id: 'pi_2', product: 'ext:rex-pn', created: T0 + 80 * DAY, refunded: false },
        ]);
        expect(es[0].exp).toBe(T0 + 150 * DAY);
        expect(es[0].purchaseIds).toEqual(['pi_1', 'pi_2']);
    });

    it('extension after access lapsed starts from the extension date', () => {
        const es = computeEntitlements([
            { id: 'pi_1', product: 'exam:rex-pn', created: T0, refunded: false },
            { id: 'pi_2', product: 'ext:rex-pn', created: T0 + 100 * DAY, refunded: false },
        ]);
        expect(es[0].exp).toBe(T0 + 160 * DAY);
    });

    it('ignores refunded purchases and duplicates, and is order-independent', () => {
        const a = computeEntitlements([
            { id: 'pi_2', product: 'ext:nclex-rn', created: T0 + DAY, refunded: false },
            { id: 'pi_1', product: 'exam:nclex-rn', created: T0, refunded: false },
            { id: 'pi_1', product: 'exam:nclex-rn', created: T0, refunded: false },
            { id: 'pi_3', product: 'exam:nclex-rn', created: T0 + 2 * DAY, refunded: true },
        ]);
        expect(a).toHaveLength(1);
        expect(a[0].exp).toBe(T0 + 150 * DAY);
    });

    it('a second base purchase does not stack, it only refreshes', () => {
        const [e] = computeEntitlements([
            { id: 'a', product: 'landlord', created: T0, refunded: false },
            { id: 'b', product: 'landlord', created: T0 + 10 * DAY, refunded: false },
        ]);
        expect(e.exp).toBe(T0 + 100 * DAY);
    });

    it('bundles grant every scope', () => {
        const exams = computeEntitlements([{ id: 'x', product: 'exam:all', created: T0, refunded: false }]).map((e) => e.scope).sort();
        expect(exams).toEqual(['exam:nacc-psw', 'exam:nclex-rn', 'exam:rex-pn']);
        const letters = computeEntitlements([{ id: 'y', product: 'letters:both', created: T0, refunded: false }]).map((e) => e.scope).sort();
        expect(letters).toEqual(['letters:statdec', 'letters:travel']);
    });

    it('monthly plans extend access to their paid-through date', () => {
        const [e] = computeEntitlements([
            { id: 'pi_1', product: 'exam:nacc-psw', created: T0, refunded: false },
            { id: 'sub_1', product: 'sub:exam:nacc-psw', created: T0, refunded: false, until: T0 + 120 * DAY },
        ]);
        expect(e.exp).toBe(T0 + 120 * DAY);
    });

    it('a plan without a paid-through date grants nothing', () => {
        expect(computeEntitlements([{ id: 'sub_1', product: 'sub:landlord', created: T0, refunded: false }])).toEqual([]);
    });
});
