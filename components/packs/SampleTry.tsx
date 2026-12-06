'use client';
/** One live practice question in the landing-page hero: answer it, see why. */
import React, { useState } from 'react';
import type { ExamConfig, Item, Response } from '@/lib/quiz/types';
import { isAnswered, scoreItem, type Score } from '@/lib/quiz/scoring';
import type { Lang } from '@/lib/packs/routes';
import { STR } from '@/lib/packs/strings';
import { ItemView } from './quiz/ItemView';
import { startResponse } from './quiz/QuizRunner';
import { track } from '@/lib/packs/client/analytics';

export function SampleTry({ item, lang, scoring, label }: { item: Item; lang: Lang; scoring: ExamConfig['scoring']; label: string }) {
    const s = STR[lang];
    const [r, setR] = useState<Response>(() => startResponse(item));
    const [score, setScore] = useState<Score | null>(null);
    return (
        <section aria-label={label} className="rounded-lg border border-pack-rule bg-white p-5 shadow-[0_1px_0_#D3DEDB,0_12px_32px_-20px_rgba(23,38,42,0.35)] sm:p-6">
            <p className="mb-3 text-[0.95rem] font-bold text-pack-teal">{label}</p>
            <ItemView item={item} lang={lang} response={r} onChange={setR} revealed={!!score} score={score} />
            {!score && (
                <button type="button" className="pack-btn mt-5" disabled={!isAnswered(item, r)} onClick={() => { setScore(scoreItem(item, r, { scoring })); track('sample_answered', { item: item.id }); }}>
                    {s.check}
                </button>
            )}
        </section>
    );
}
