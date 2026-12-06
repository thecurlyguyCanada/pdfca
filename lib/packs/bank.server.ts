/**
 * Server-side access to exam content. The full bank is read from content/banks/<exam>/ on the server only and is
 * served in chunks to token holders by /api/bank/[exam]; it is never bundled into public JavaScript.
 *
 * Only items a licensed reviewer approved are served in production. PACKS_ALLOW_DRAFTS=1 (or `next dev`) serves drafts
 * too, flagged as drafts, for preview deployments and for the reviewer.
 */
import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import type { Bank, Blueprint, CaseStudy, ExamConfig, Item } from '@/lib/quiz/types';
import { pickDiagnostic, pickPractice } from '@/lib/quiz/selection';
import { EXAM_IDS, type ExamId } from './catalog';

const ROOT = path.join(process.cwd(), 'content');
const readJson = <T,>(p: string): T => JSON.parse(fs.readFileSync(p, 'utf8')) as T;

export const allowDrafts = () => process.env.PACKS_ALLOW_DRAFTS === '1' || process.env.NODE_ENV === 'development';

const cache = new Map<string, unknown>();
function memo<T>(key: string, fn: () => T): T {
    if (process.env.NODE_ENV === 'development') return fn();
    if (!cache.has(key)) cache.set(key, fn());
    return cache.get(key) as T;
}

export const isExamId = (v: unknown): v is ExamId => typeof v === 'string' && (EXAM_IDS as string[]).includes(v);

export const examConfig = (exam: ExamId) => memo(`cfg:${exam}`, () => readJson<ExamConfig>(path.join(ROOT, 'exams', `${exam}.json`)));
export const blueprint = (exam: ExamId) => memo(`bp:${exam}`, () => readJson<Blueprint>(path.join(ROOT, 'blueprints', `${examConfig(exam).blueprint}.json`)));

/** Every item and case in the bank, any review status. */
export function rawBank(exam: ExamId): Bank {
    return memo(`raw:${exam}`, () => {
        const dir = path.join(ROOT, 'banks', exam);
        const items: Item[] = []; const cases: CaseStudy[] = [];
        if (!fs.existsSync(dir)) return { items, cases };
        for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
            const data = readJson<unknown[]>(path.join(dir, f));
            if (f.startsWith('cases-')) cases.push(...(data as CaseStudy[]));
            else items.push(...(data as Item[]));
        }
        return { items, cases };
    });
}

/** What learners may see: approved items (plus drafts on preview builds), without internal review notes. */
export function servableBank(exam: ExamId): Bank {
    const drafts = allowDrafts();
    return memo(`serve:${exam}:${drafts}`, () => {
        const raw = rawBank(exam);
        const items = raw.items
            .filter((i) => i.review.status === 'approved' || (drafts && i.review.status !== 'rejected'))
            .map((i) => ({ ...i, review: { ...i.review, notes: null }, author: i.review.status === 'approved' ? 'reviewed' : 'draft' }));
        const caseIds = new Set(items.map((i) => i.caseId).filter(Boolean));
        return { items, cases: raw.cases.filter((c) => caseIds.has(c.id)) };
    });
}

export interface LaunchStatus { exam: ExamId; approved: number; total: number; target: number; minApproved: number; ready: boolean; drafts: boolean }

/** Sales for an exam open only when enough reviewed items exist (or the owner overrides with PACKS_LAUNCH_EXAMS). */
export function launchStatus(exam: ExamId): LaunchStatus {
    const cfg = examConfig(exam);
    const raw = rawBank(exam);
    const approved = raw.items.filter((i) => i.review.status === 'approved').length;
    const override = (process.env.PACKS_LAUNCH_EXAMS || '').split(',').map((s) => s.trim()).includes(exam);
    return {
        exam, approved, total: raw.items.length, target: cfg.launch.targetItems, minApproved: cfg.launch.minApprovedItems,
        ready: approved >= cfg.launch.minApprovedItems || override, drafts: allowDrafts(),
    };
}

/** The free 25-question diagnostic (same for everyone, stable while the bank is unchanged). */
export const diagnosticItems = (exam: ExamId) => {
    const bank = servableBank(exam);
    return pickDiagnostic(bank.items, blueprint(exam), examConfig(exam).diagnostic.items);
};

/** Five sample questions shown openly on landing pages (different from the diagnostic). */
export function sampleItems(exam: ExamId, n = 5): Item[] {
    const bank = servableBank(exam);
    const diag = new Set(diagnosticItems(exam).map((i) => i.id));
    return pickPractice(bank.items, { count: n, exclude: diag, seed: `samples-v1:${exam}`, types: ['mcq', 'sata'] });
}

export const BANK_CHUNK = 150;
