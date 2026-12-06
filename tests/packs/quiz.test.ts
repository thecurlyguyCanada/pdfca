import { describe, expect, it } from 'vitest';
import { scoreItem, parseNumber, isAnswered, emptyResponse } from '@/lib/quiz/scoring';
import { updateSrs, dueItems, mergeSrs, missedItems } from '@/lib/quiz/srs';
import { allocate } from '@/lib/quiz/rng';
import { pickDiagnostic, planMock, startMock, nextMockItems, recordMock } from '@/lib/quiz/selection';
import { readiness, suggestNext } from '@/lib/quiz/readiness';
import type { Blueprint, Item, Attempt } from '@/lib/quiz/types';

const L = (en: string) => ({ en });
const opt = (id: string) => ({ id, text: L(id.toUpperCase()), rationale: L(`because ${id}`) });
const base = { exam: 'x', category: 'a', difficulty: 2 as const, stem: L('stem'), rationale: L('r'), references: [], review: { status: 'approved' as const, reviewerId: 'RN', reviewedAt: '2026-12-01', notes: null }, author: 't', version: 1 };

describe('scoring', () => {
    it('mcq', () => {
        const item: Item = { ...base, id: 'm', type: 'mcq', options: ['a', 'b', 'c', 'd'].map(opt), answer: 'c' };
        expect(scoreItem(item, { type: 'mcq', value: 'c' })).toEqual({ earned: 1, max: 1, correct: true });
        expect(scoreItem(item, { type: 'mcq', value: 'a' }).correct).toBe(false);
        expect(scoreItem(item, null)).toEqual({ earned: 0, max: 1, correct: false });
    });

    it('sata plus-minus with floor at zero, and all-or-nothing', () => {
        const item: Item = { ...base, id: 's', type: 'sata', options: ['a', 'b', 'c', 'd', 'e'].map(opt), answer: ['a', 'c', 'e'] };
        expect(scoreItem(item, { type: 'sata', value: ['a', 'c', 'e'] })).toEqual({ earned: 3, max: 3, correct: true });
        expect(scoreItem(item, { type: 'sata', value: ['a', 'b', 'c'] })).toEqual({ earned: 1, max: 3, correct: false });
        expect(scoreItem(item, { type: 'sata', value: ['b', 'd'] }).earned).toBe(0);
        expect(scoreItem(item, { type: 'sata', value: ['a', 'a'] }).earned).toBe(1);
        const aon = scoreItem(item, { type: 'sata', value: ['a', 'c'] }, { scoring: { sata: 'all-or-nothing' } });
        expect(aon).toEqual({ earned: 0, max: 1, correct: false });
    });

    it('ordered is all-or-nothing', () => {
        const item: Item = { ...base, id: 'o', type: 'ordered', options: ['a', 'b', 'c', 'd'].map(opt), answer: ['b', 'a', 'd', 'c'] };
        expect(scoreItem(item, { type: 'ordered', value: ['b', 'a', 'd', 'c'] }).correct).toBe(true);
        expect(scoreItem(item, { type: 'ordered', value: ['a', 'b', 'd', 'c'] }).earned).toBe(0);
        expect(isAnswered(item, emptyResponse(item))).toBe(true);
    });

    it('matrix single and multi', () => {
        const single: Item = { ...base, id: 'x', type: 'matrix', rows: ['r1', 'r2', 'r3'].map(opt), columns: [{ id: 'c1', text: L('y') }, { id: 'c2', text: L('n') }], answer: { r1: 'c1', r2: 'c2', r3: 'c1' } };
        expect(scoreItem(single, { type: 'matrix', value: { r1: 'c1', r2: 'c1', r3: 'c1' } })).toEqual({ earned: 2, max: 3, correct: false });
        expect(isAnswered(single, { type: 'matrix', value: { r1: 'c1' } })).toBe(false);
        const multi: Item = { ...single, id: 'y', multi: true, answer: { r1: ['c1', 'c2'], r2: ['c2'], r3: ['c1'] } };
        expect(scoreItem(multi, { type: 'matrix', value: { r1: ['c1'], r2: ['c1', 'c2'], r3: ['c1'] } })).toEqual({ earned: 2, max: 4, correct: false });
    });

    it('cloze per blank', () => {
        const item: Item = { ...base, id: 'c', type: 'cloze', template: L('a [[b1]] b [[b2]]'), blanks: [
            { id: 'b1', options: ['x', 'y', 'z'].map(opt), answer: 'x', rationale: L('r') },
            { id: 'b2', options: ['x', 'y', 'z'].map(opt), answer: 'z', rationale: L('r') },
        ] };
        expect(scoreItem(item, { type: 'cloze', value: { b1: 'x', b2: 'y' } })).toEqual({ earned: 1, max: 2, correct: false });
    });

    it('highlight plus-minus', () => {
        const item: Item = { ...base, id: 'h', type: 'highlight', segments: ['s1', 's2', 's3', 's4', 's5'].map((id) => ({ id, text: L(id), selectable: true, rationale: L('r') })), answer: ['s2', 's4'] };
        expect(scoreItem(item, { type: 'highlight', value: ['s2', 's4', 's5'] })).toEqual({ earned: 1, max: 2, correct: false });
    });

    it('bowtie scores 5 elements and ignores over-selection', () => {
        const item: Item = { ...base, id: 'b', type: 'bowtie', bowtie: { conditions: ['c1', 'c2', 'c3'].map(opt), actions: ['a1', 'a2', 'a3', 'a4'].map(opt), parameters: ['p1', 'p2', 'p3', 'p4'].map(opt) }, answer: { condition: 'c2', actions: ['a1', 'a3'], parameters: ['p2', 'p4'] } };
        expect(scoreItem(item, { type: 'bowtie', value: { condition: 'c2', actions: ['a1', 'a3'], parameters: ['p2', 'p4'] } }).correct).toBe(true);
        expect(scoreItem(item, { type: 'bowtie', value: { condition: 'c1', actions: ['a1', 'a2'], parameters: ['p2', 'p4'] } }).earned).toBe(3);
        expect(scoreItem(item, { type: 'bowtie', value: { condition: 'c2', actions: ['a1', 'a2', 'a3'], parameters: [] } }).earned).toBe(1);
    });

    it('calc accepts comma decimals and units within tolerance', () => {
        const item: Item = { ...base, id: 'k', type: 'calc', answer: { value: 2.5, tolerance: 0.05, unit: 'mL' } };
        expect(parseNumber('2,5 mL')).toBe(2.5);
        expect(scoreItem(item, { type: 'calc', value: '2,5' }).correct).toBe(true);
        expect(scoreItem(item, { type: 'calc', value: '2.54' }).correct).toBe(true);
        expect(scoreItem(item, { type: 'calc', value: '2.6' }).correct).toBe(false);
        expect(scoreItem(item, { type: 'calc', value: 'abc' }).correct).toBe(false);
    });
});

describe('spaced repetition (Leitner)', () => {
    const DAY = 86_400_000;
    it('missed items come back after 1, 3 and 7 days, then retire', () => {
        let s = updateSrs({}, 'q', false, 0);
        expect(s.q).toMatchObject({ box: 1, due: DAY });
        expect(dueItems(s, DAY - 1)).toEqual([]);
        expect(dueItems(s, DAY)).toEqual(['q']);
        s = updateSrs(s, 'q', true, DAY);
        expect(s.q).toMatchObject({ box: 2, due: DAY + 3 * DAY });
        s = updateSrs(s, 'q', true, 4 * DAY);
        expect(s.q).toMatchObject({ box: 3, due: 11 * DAY });
        s = updateSrs(s, 'q', true, 11 * DAY);
        expect(s.q.box).toBe(4);
        expect(missedItems(s)).toEqual([]);
    });
    it('a miss in any box resets to box 1; early correct answers do not promote', () => {
        let s = updateSrs({}, 'q', false, 0);
        s = updateSrs(s, 'q', true, 1000);
        expect(s.q.box).toBe(1);
        s = updateSrs(s, 'q', true, DAY);
        s = updateSrs(s, 'q', false, 2 * DAY);
        expect(s.q).toMatchObject({ box: 1, due: 3 * DAY });
    });
    it('correct on first sight is not scheduled', () => {
        expect(updateSrs({}, 'q', true, 0).q.box).toBe(0);
    });
    it('merge keeps the newest entry', () => {
        const a = { q: { box: 1 as const, due: 5, u: 10 } };
        const b = { q: { box: 2 as const, due: 9, u: 20 }, r: { box: 1 as const, due: 1, u: 1 } };
        expect(mergeSrs(a, b)).toEqual({ q: b.q, r: b.r });
    });
});

describe('allocate', () => {
    it('sums to total and follows weights', () => {
        const a = allocate(25, { a: 18, b: 13, c: 9, d: 9, e: 9, f: 16, g: 12, h: 14 });
        expect(Object.values(a).reduce((x, y) => x + y, 0)).toBe(25);
        expect(a.a).toBeGreaterThanOrEqual(a.c);
    });
    it('respects minimums and caps', () => {
        const a = allocate(10, { a: 90, b: 5, c: 5 }, { min: 1, caps: { a: 6 } });
        expect(a).toEqual({ a: 6, b: 2, c: 2 });
    });
});

const bp: Blueprint = { exam: 'x', title: 't', publisher: 'p', effective: '2026', sources: [], checked: '2026', weightSource: 'published', note: '', categories: [
    { id: 'a', name: L('A'), weight: 60 }, { id: 'b', name: L('B'), weight: 30 }, { id: 'c', name: L('C'), weight: 10 },
] };
const bank: Item[] = [];
for (const cat of ['a', 'b', 'c']) for (let i = 0; i < 40; i++) bank.push({ ...base, id: `${cat}${i}`, category: cat, difficulty: ((i % 3) + 1) as 1 | 2 | 3, type: 'mcq', options: ['a', 'b', 'c', 'd'].map(opt), answer: 'a' });

describe('diagnostic and mock', () => {
    it('diagnostic covers every category and is deterministic', () => {
        const d1 = pickDiagnostic(bank, bp, 25);
        const d2 = pickDiagnostic(bank, bp, 25);
        expect(d1.map((i) => i.id)).toEqual(d2.map((i) => i.id));
        expect(d1).toHaveLength(25);
        expect(new Set(d1.map((i) => i.category))).toEqual(new Set(['a', 'b', 'c']));
        expect(new Set(d1.map((i) => i.id)).size).toBe(25);
    });

    it('mock serves exactly the planned number of unique items, following the blueprint', () => {
        const plan = planMock(bank, [], { mock: { items: 50, minutes: 60, adaptive: true, note: L('') } }, bp, 'seed');
        let st = startMock(plan);
        const served: Item[] = [];
        for (;;) {
            const next = nextMockItems(st, bank);
            if (!next.length) break;
            for (const it of next) { served.push(it); st = recordMock(st, it.id, it.difficulty < 3); }
        }
        expect(served).toHaveLength(50);
        expect(new Set(served.map((i) => i.id)).size).toBe(50);
        expect(served.filter((i) => i.category === 'a')).toHaveLength(30);
    });

    it('adaptive target rises with correct answers', () => {
        const plan = planMock(bank, [], { mock: { items: 10, minutes: 10, adaptive: true, note: L('') } }, bp, 's');
        let st = startMock(plan);
        st = recordMock(st, 'a1', true); st = recordMock(st, 'a2', true); st = recordMock(st, 'a3', true);
        expect(st.target).toBe(3);
        expect(nextMockItems(st, bank)[0].difficulty).toBe(3);
    });
});

describe('readiness', () => {
    it('weights categories, finds weakest, never claims strong with poor coverage', () => {
        const attempts: Attempt[] = [];
        let t = Date.UTC(2026, 11, 1);
        for (let i = 0; i < 30; i++) attempts.push({ id: `a${i}`, ok: 1, earned: 1, max: 1, t: t++, mode: 'practice', cat: 'a' });
        for (let i = 0; i < 20; i++) attempts.push({ id: `b${i}`, ok: i < 5 ? 1 : 0, earned: i < 5 ? 1 : 0, max: 1, t: t++, mode: 'practice', cat: 'b' });
        const r = readiness(attempts, bp, bank);
        expect(r.categories.find((c) => c.id === 'a')!.score).toBe(1);
        expect(r.categories.find((c) => c.id === 'b')!.score).toBe(0.25);
        expect(r.overall).toBeCloseTo((60 * 1 + 30 * 0.25) / 90);
        expect(r.weakest[0]).toBe('b');
        expect(r.level).not.toBe('strong');
        const next = suggestNext(bank, r, attempts, {}, 20);
        expect(next).toHaveLength(20);
        expect(next.filter((i) => i.category === 'b').length).toBeGreaterThan(next.filter((i) => i.category === 'c').length);
    });

    it('latest attempt per item counts', () => {
        const attempts: Attempt[] = [
            { id: 'a1', ok: 0, earned: 0, max: 1, t: 1, mode: 'practice', cat: 'a' },
            { id: 'a1', ok: 1, earned: 1, max: 1, t: 2, mode: 'review', cat: 'a' },
        ];
        expect(readiness(attempts, bp, bank).categories[0].score).toBe(1);
    });
});
