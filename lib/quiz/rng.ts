/** Small seeded RNG (mulberry32) so diagnostics and mocks are reproducible from a seed string. */
export function hashSeed(s: string): number {
    let h = 1779033703 ^ s.length;
    for (let i = 0; i < s.length; i++) {
        h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    return h >>> 0;
}

export function rng(seed: string | number): () => number {
    let a = typeof seed === 'number' ? seed >>> 0 : hashSeed(seed);
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function shuffle<T>(arr: readonly T[], rand: () => number): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

/**
 * Split `total` across weights (largest remainder), optionally guaranteeing `min` per key when there is room.
 * Keys with no capacity (cap 0) get nothing.
 */
export function allocate(total: number, weights: Record<string, number>, opts: { min?: number; caps?: Record<string, number> } = {}): Record<string, number> {
    const keys = Object.keys(weights).filter((k) => (opts.caps?.[k] ?? Infinity) > 0 && weights[k] > 0);
    const out: Record<string, number> = Object.fromEntries(keys.map((k) => [k, 0]));
    if (!keys.length || total <= 0) return out;
    const cap = (k: string) => opts.caps?.[k] ?? Infinity;
    let remaining = total;
    if (opts.min && opts.min * keys.length <= total) {
        for (const k of keys) { const n = Math.min(opts.min, cap(k)); out[k] = n; remaining -= n; }
    }
    // Repeatedly hand out by largest remainder among keys with spare capacity.
    while (remaining > 0) {
        const open = keys.filter((k) => out[k] < cap(k));
        if (!open.length) break;
        const sum = open.reduce((s, k) => s + weights[k], 0);
        const ideal = open.map((k) => ({ k, x: (weights[k] / sum) * remaining }));
        let given = 0;
        for (const { k, x } of ideal) { const n = Math.min(Math.floor(x), cap(k) - out[k]); out[k] += n; given += n; }
        remaining -= given;
        if (remaining <= 0) break;
        const byRem = ideal.filter(({ k }) => out[k] < cap(k)).sort((a, b) => (b.x % 1) - (a.x % 1) || weights[b.k] - weights[a.k]);
        if (!byRem.length) break;
        for (const { k } of byRem) { if (remaining <= 0) break; out[k] += 1; remaining -= 1; }
    }
    return out;
}
