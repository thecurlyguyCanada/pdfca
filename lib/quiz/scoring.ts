/**
 * Scoring per item type. Partial-credit rules follow the publicly described approaches (NCSBN: plus/minus, 0/1 and
 * rationale scoring; REx-PN: partial credit for multiple response from 2026). Our practice scoring is a learning aid,
 * not the exam owners' scoring.
 */
import type { ExamConfig, Item, Response, ScoringRule } from './types';

export interface Score { earned: number; max: number; correct: boolean }

const DEFAULT_RULES: Record<Item['type'], ScoringRule> = {
    mcq: 'zero-one', sata: 'plus-minus', ordered: 'all-or-nothing', matrix: 'zero-one', cloze: 'zero-one',
    highlight: 'plus-minus', bowtie: 'zero-one', calc: 'zero-one',
};

/** Accepts "2.5", "2,5", " 2.50 mL". Returns NaN for anything else. */
export function parseNumber(input: string): number {
    const m = input.trim().replace(/\s/g, '').replace(',', '.').match(/^-?\d*\.?\d+/);
    return m ? Number(m[0]) : NaN;
}

function plusMinus(selected: string[], correct: string[]): number {
    const key = new Set(correct);
    let s = 0;
    for (const id of new Set(selected)) s += key.has(id) ? 1 : -1;
    return Math.max(0, s);
}

export function scoreItem(item: Item, response: Response | null | undefined, exam?: Pick<ExamConfig, 'scoring'>): Score {
    const rule = exam?.scoring?.[item.type] ?? DEFAULT_RULES[item.type];
    const done = (earned: number, max: number): Score => ({ earned, max, correct: earned === max && max > 0 });
    if (!response || response.type !== item.type) {
        const max = maxPoints(item, rule);
        return { earned: 0, max, correct: false };
    }
    switch (item.type) {
        case 'mcq':
            return done(response.value === item.answer ? 1 : 0, 1);
        case 'sata': {
            const sel = response.value as string[];
            if (rule === 'all-or-nothing') {
                const ok = sel.length === item.answer.length && item.answer.every((a) => sel.includes(a));
                return done(ok ? 1 : 0, 1);
            }
            return done(plusMinus(sel, item.answer), item.answer.length);
        }
        case 'ordered': {
            const v = response.value as string[];
            const ok = v.length === item.answer.length && v.every((id, i) => id === item.answer[i]);
            return done(ok ? 1 : 0, 1);
        }
        case 'matrix': {
            const v = response.value as Record<string, string | string[]>;
            let earned = 0; let max = 0;
            for (const row of item.rows) {
                const key = item.answer[row.id];
                if (item.multi) {
                    const k = (key as string[]) || [];
                    max += k.length;
                    earned += plusMinus(((v[row.id] as string[]) || []), k);
                } else {
                    max += 1;
                    if (v[row.id] === key) earned += 1;
                }
            }
            return done(earned, max);
        }
        case 'cloze': {
            const v = response.value as Record<string, string>;
            const earned = item.blanks.filter((b) => v[b.id] === b.answer).length;
            return done(earned, item.blanks.length);
        }
        case 'highlight': {
            const sel = response.value as string[];
            if (rule === 'zero-one' || rule === 'all-or-nothing') {
                const ok = sel.length === item.answer.length && item.answer.every((a) => sel.includes(a));
                return done(ok ? 1 : 0, 1);
            }
            return done(plusMinus(sel, item.answer), item.answer.length);
        }
        case 'bowtie': {
            const v = response.value as { condition: string | null; actions: string[]; parameters: string[] };
            let earned = v.condition === item.answer.condition ? 1 : 0;
            earned += new Set(v.actions).size <= 2 ? v.actions.filter((a) => item.answer.actions.includes(a)).length : 0;
            earned += new Set(v.parameters).size <= 2 ? v.parameters.filter((p) => item.answer.parameters.includes(p)).length : 0;
            return done(earned, 5);
        }
        case 'calc': {
            const n = parseNumber(response.value as string);
            const ok = Number.isFinite(n) && Math.abs(n - item.answer.value) <= item.answer.tolerance + 1e-9;
            return done(ok ? 1 : 0, 1);
        }
    }
}

function maxPoints(item: Item, rule: ScoringRule): number {
    switch (item.type) {
        case 'sata': return rule === 'all-or-nothing' ? 1 : item.answer.length;
        case 'matrix': return item.multi ? item.rows.reduce((n, r) => n + ((item.answer[r.id] as string[])?.length || 0), 0) : item.rows.length;
        case 'cloze': return item.blanks.length;
        case 'highlight': return rule === 'plus-minus' ? item.answer.length : 1;
        case 'bowtie': return 5;
        default: return 1;
    }
}

/** True when the learner has given an answer that can be submitted. */
export function isAnswered(item: Item, r: Response | null | undefined): boolean {
    if (!r) return false;
    switch (r.type) {
        case 'mcq': return !!r.value;
        case 'sata': case 'highlight': return r.value.length > 0;
        case 'ordered': return r.value.length === (item as { options: unknown[] }).options.length;
        case 'matrix': return (item as { rows: { id: string }[] }).rows.every((row) => { const v = r.value[row.id]; return Array.isArray(v) ? v.length > 0 : !!v; });
        case 'cloze': return (item as { blanks: { id: string }[] }).blanks.every((b) => !!r.value[b.id]);
        case 'bowtie': return !!r.value.condition && r.value.actions.length === 2 && r.value.parameters.length === 2;
        case 'calc': return Number.isFinite(parseNumber(r.value));
    }
}

/** The empty response for an item (ordered items start in their listed order). */
export function emptyResponse(item: Item): Response {
    switch (item.type) {
        case 'mcq': return { type: 'mcq', value: null };
        case 'sata': return { type: 'sata', value: [] };
        case 'ordered': return { type: 'ordered', value: item.options.map((o) => o.id) };
        case 'matrix': return { type: 'matrix', value: {} };
        case 'cloze': return { type: 'cloze', value: {} };
        case 'highlight': return { type: 'highlight', value: [] };
        case 'bowtie': return { type: 'bowtie', value: { condition: null, actions: [], parameters: [] } };
        case 'calc': return { type: 'calc', value: '' };
    }
}
