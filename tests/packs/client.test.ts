import { describe, expect, it, vi } from 'vitest';

vi.mock('idb-keyval', () => ({ get: async () => undefined, set: async () => undefined, del: async () => undefined }));

import { mergeProgress, type Progress } from '@/lib/packs/client/progress';
import { switchPackPath, examPath, pagePath } from '@/lib/packs/routes';
import { studyPlan } from '@/lib/packs/studyPlan';
import type { Attempt } from '@/lib/quiz/types';

const at = (id: string, t: number, ok: 0 | 1 = 1): Attempt => ({ id, ok, earned: ok, max: 1, t, mode: 'practice' } as Attempt);
const prog = (attempts: Attempt[], flags: string[] = [], updated = 0): Progress => ({ v: 1, attempts, srs: {}, flags, updated });

describe('mergeProgress', () => {
    it('keeps every attempt once, in time order, and unions flags', () => {
        const a = prog([at('q1', 1), at('q2', 3)], ['q1'], 10);
        const b = prog([at('q2', 3), at('q3', 2)], ['q3', 'q1'], 20);
        const m = mergeProgress(a, b);
        expect(m.attempts.map((x) => `${x.id}@${x.t}`)).toEqual(['q1@1', 'q3@2', 'q2@3']);
        expect(m.flags.sort()).toEqual(['q1', 'q3']);
        expect(m.updated).toBe(20);
    });
    it('returns the local copy when the server has nothing', () => {
        const a = prog([at('q1', 1)]);
        expect(mergeProgress(a, null)).toBe(a);
    });
});

describe('switchPackPath', () => {
    it('maps translated slugs both ways', () => {
        expect(switchPackPath('/en/exam-prep/nacc-psw-exam', 'fr')).toBe('/fr/preparation-examens/examen-psw-nacc');
        expect(switchPackPath('/fr/preparation-examens/examen-psw-nacc/application', 'en')).toBe('/en/exam-prep/nacc-psw-exam/app');
        expect(switchPackPath('/en/packs/success', 'fr')).toBe('/fr/forfaits/merci');
        expect(switchPackPath('/fr/restaurer/', 'en')).toBe('/en/restore');
    });
    it('round-trips every exam page', () => {
        for (const e of ['nacc-psw', 'rex-pn', 'nclex-rn'] as const) {
            for (const sub of [undefined, 'diagnostic', 'app', 'printable', 'practice-questions'] as const) {
                const en = '/en/' + examPath('en', e, sub as never);
                const fr = switchPackPath(en, 'fr');
                expect(fr).toBe('/fr/' + examPath('fr', e, sub as never));
                expect(switchPackPath(fr!, 'en')).toBe(en);
            }
        }
        expect(switchPackPath('/en/' + pagePath('en', 'packs'), 'fr')).toBe('/fr/' + pagePath('fr', 'packs'));
    });
    it('leaves other pages to the default swap', () => {
        expect(switchPackPath('/en/merge-pdf', 'fr')).toBeNull();
        expect(switchPackPath('/en', 'fr')).toBeNull();
    });
});

describe('studyPlan', () => {
    const cats = [
        { id: 'a', name: 'Alpha', score: 0.9, weight: 10 },
        { id: 'b', name: 'Beta', score: 0.2, weight: 5 },
        { id: 'c', name: 'Gamma', score: null, weight: 20 },
        { id: 'd', name: 'Delta', score: 0.2, weight: 15 },
        { id: 'e', name: 'Eps', score: 0.5, weight: 1 },
    ];
    it('puts unseen then weakest areas first, heavier weight breaking ties', () => {
        const plan = studyPlan('en', cats, { items: 150, minutes: 180 });
        expect(plan).toHaveLength(6);
        expect(plan[0].text).toContain('Gamma and Delta');
        expect(plan[1].text).toContain('Beta and Eps');
        expect(plan[3].text).toContain('150 questions, 180 minutes');
    });
    it('is bilingual', () => {
        expect(studyPlan('fr', cats, { items: 90, minutes: 120 })[0].text).toMatch(/^Pratique ciblée : Gamma et Delta/);
    });
});
