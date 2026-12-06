'use client';
/**
 * Runs a list of questions. "tutor": answer, check, see why, next (diagnostic, practice, review).
 * "exam": answer and move on; nothing is revealed until the end (mock exam, handled by its own screen).
 * Case-study items show their client record above the question.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Attempt, CaseStudy, ExamConfig, Item, Response } from '@/lib/quiz/types';
import { emptyResponse, isAnswered, scoreItem, type Score } from '@/lib/quiz/scoring';
import { rng, shuffle } from '@/lib/quiz/rng';
import type { Lang } from '@/lib/packs/routes';
import { STR } from '@/lib/packs/strings';
import { ItemView } from './ItemView';

/** Starting response; ordered items start in a stable shuffled order that is never already correct. */
export function startResponse(item: Item): Response {
    const r = emptyResponse(item);
    if (item.type === 'ordered' && r.type === 'ordered') {
        let order = shuffle(item.options.map((o) => o.id), rng(`order:${item.id}`));
        if (order.join() === item.answer.join()) order = [...order.slice(1), order[0]];
        return { type: 'ordered', value: order };
    }
    return r;
}

export function toAttempt(item: Item, sc: Score, mode: Attempt['mode']): Attempt {
    return { id: item.id, ok: sc.correct ? 1 : 0, earned: sc.earned, max: sc.max, t: Date.now(), mode, cat: item.category };
}

export function QuizRunner({ items, cases, lang, exam, mode, startAt = 0, onAnswer, onFinish, flags, onFlag, finishLabel }: {
    items: Item[];
    cases: CaseStudy[];
    lang: Lang;
    exam: Pick<ExamConfig, 'scoring'>;
    mode: Attempt['mode'];
    startAt?: number;
    onAnswer?: (a: Attempt, item: Item) => void;
    onFinish: () => void;
    flags?: string[];
    onFlag?: (id: string) => void;
    finishLabel?: string;
}) {
    const s = STR[lang];
    const [i, setI] = useState(Math.min(startAt, Math.max(0, items.length - 1)));
    const item = items[i];
    const [response, setResponse] = useState<Response>(() => startResponse(items[i]));
    const [score, setScore] = useState<Score | null>(null);
    const headRef = useRef<HTMLDivElement>(null);
    const cs = useMemo(() => (item?.caseId ? cases.find((c) => c.id === item.caseId) ?? null : null), [item, cases]);

    useEffect(() => {
        if (!item) return;
        setResponse(startResponse(item));
        setScore(null);
    }, [item]);

    if (!item) return null;
    const answered = isAnswered(item, response);
    const last = i === items.length - 1;

    const check = () => {
        const sc = scoreItem(item, response, exam);
        setScore(sc);
        onAnswer?.(toAttempt(item, sc, mode), item);
    };
    const next = () => {
        if (last) { onFinish(); return; }
        setI(i + 1);
        requestAnimationFrame(() => { headRef.current?.focus(); window.scrollTo({ top: (headRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 96, behavior: 'auto' }); });
    };

    return (
        <div>
            <div ref={headRef} tabIndex={-1} className="outline-none">
                <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-pack-rule" role="progressbar" aria-label={s.question(i + 1, items.length)} aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={i + (score ? 1 : 0)}>
                    <div className="h-full bg-pack-teal transition-[width] duration-300" style={{ width: `${((i + (score ? 1 : 0)) / items.length) * 100}%` }} />
                </div>
            </div>
            <ItemView
                key={item.id}
                item={item} lang={lang} response={response} onChange={setResponse} revealed={!!score} score={score} caseStudy={cs}
                position={s.question(i + 1, items.length)}
                flagged={flags?.includes(item.id)} onFlag={onFlag ? () => onFlag(item.id) : undefined}
            />
            <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-pack-rule bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0">
                {!score ? (
                    <button type="button" onClick={check} disabled={!answered} className="pack-btn w-full sm:w-auto">{s.check}</button>
                ) : (
                    <button type="button" onClick={next} className="pack-btn w-full sm:w-auto">{last ? finishLabel || s.finish : s.next}</button>
                )}
            </div>
        </div>
    );
}
