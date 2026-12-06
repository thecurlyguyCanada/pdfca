'use client';
/**
 * One question, any of the 8 item types, keyboard-complete and screen-reader labelled (WCAG 2.1 AA).
 * Before reveal: the learner answers. After reveal: every option shows whether it was right, with its own
 * rationale, then the overall rationale and the public sources. Status is never shown by colour alone.
 */
import React, { useId, useMemo, useState } from 'react';
import { Check, X, ArrowUp, ArrowDown, Flag, BookOpen } from 'lucide-react';
import type { CaseStudy, Item, Option, Response, Loc } from '@/lib/quiz/types';
import { t, missingFr } from '@/lib/quiz/types';
import type { Score } from '@/lib/quiz/scoring';
import type { Lang } from '@/lib/packs/routes';
import { STR } from '@/lib/packs/strings';

export interface ItemViewProps {
    item: Item;
    lang: Lang;
    response: Response;
    onChange: (r: Response) => void;
    revealed: boolean;
    score?: Score | null;
    caseStudy?: CaseStudy | null;
    flagged?: boolean;
    onFlag?: () => void;
    /** "Question 3 of 25" etc. */
    position?: string;
}

/** Paragraphs from authored text (blank lines split paragraphs; single newlines become line breaks). */
export function Prose({ text, className = '' }: { text: string; className?: string }) {
    return (
        <>
            {text.split(/\n{2,}/).map((p, i) => (
                <p key={i} className={className}>
                    {p.split('\n').map((line, j) => (
                        <React.Fragment key={j}>{j > 0 && <br />}{line}</React.Fragment>
                    ))}
                </p>
            ))}
        </>
    );
}

type Mark = 'chosen-right' | 'chosen-wrong' | 'missed' | 'neutral';

function markOf(selected: boolean, correct: boolean): Mark {
    if (selected && correct) return 'chosen-right';
    if (selected && !correct) return 'chosen-wrong';
    if (!selected && correct) return 'missed';
    return 'neutral';
}

const markBox: Record<Mark, string> = {
    'chosen-right': 'border-pack-ok bg-pack-okWash',
    'chosen-wrong': 'border-pack-bad bg-pack-badWash',
    missed: 'border-pack-ok border-dashed bg-white',
    neutral: 'border-pack-rule bg-white',
};

function MarkTag({ mark, lang }: { mark: Mark; lang: Lang }) {
    const s = STR[lang];
    if (mark === 'neutral') return null;
    if (mark === 'chosen-wrong') return <span className="inline-flex items-center gap-1 text-sm font-bold text-pack-bad"><X aria-hidden className="h-4 w-4" />{s.yourAnswer}</span>;
    return (
        <span className="inline-flex items-center gap-1 text-sm font-bold text-pack-ok">
            <Check aria-hidden className="h-4 w-4" />
            {mark === 'chosen-right' ? `${s.yourAnswer} · ${s.rightAnswer.toLowerCase()}` : s.rightAnswer}
        </span>
    );
}

function Rationale({ text, lang }: { text?: Loc; lang: Lang }) {
    if (!text) return null;
    return <div className="mt-2 text-[0.95rem] leading-relaxed text-pack-muted"><Prose text={t(text, lang)} className="mb-1 last:mb-0" /></div>;
}

/** A selectable option row (radio or checkbox), large tap target, native input for keyboard and screen readers. */
function Choice({ name, kind, option, lang, selected, onToggle, revealed, correct, disabled }: {
    name: string; kind: 'radio' | 'checkbox'; option: Option; lang: Lang; selected: boolean; onToggle: () => void; revealed: boolean; correct: boolean; disabled?: boolean;
}) {
    const id = `${name}-${option.id}`;
    const mark = revealed ? markOf(selected, correct) : 'neutral';
    return (
        <li className={`rounded-md border-2 transition-colors ${revealed ? markBox[mark] : selected ? 'border-pack-teal bg-pack-tealWash' : 'border-pack-rule bg-white hover:border-pack-muted'}`}>
            <label htmlFor={id} className={`flex min-h-[48px] items-start gap-3 px-4 py-3 ${revealed || disabled ? '' : 'cursor-pointer'}`}>
                <input
                    id={id} type={kind} name={name} checked={selected} onChange={onToggle} disabled={revealed || disabled}
                    className="mt-1 h-5 w-5 shrink-0 accent-[#0B6B61]"
                />
                <span className="flex-1">
                    <span className="block text-[1.05rem] leading-snug text-pack-ink">{t(option.text, lang)}</span>
                    {revealed && <span className="mt-1 block"><MarkTag mark={mark} lang={lang} /></span>}
                    {revealed && <Rationale text={option.rationale} lang={lang} />}
                </span>
            </label>
        </li>
    );
}

function Exhibit({ item, lang }: { item: Item; lang: Lang }) {
    const ex = item.exhibit;
    if (!ex) return null;
    return (
        <figure className="my-5 rounded-md border border-pack-rule bg-pack-paper p-4">
            <figcaption className="mb-2 font-bold text-pack-ink">{STR[lang].exhibit}: {t(ex.title, lang)}</figcaption>
            {ex.text && <div className="text-pack-ink"><Prose text={t(ex.text, lang)} className="mb-2 last:mb-0" /></div>}
            {ex.table && ex.table.length > 0 && (
                <div className="overflow-x-auto">
                    <table className="mt-2 w-full border-collapse text-left text-[0.95rem]">
                        <thead>
                            <tr>{ex.table[0].map((c, i) => <th key={i} scope="col" className="border-b-2 border-pack-rule px-2 py-1.5 font-bold">{t(c, lang)}</th>)}</tr>
                        </thead>
                        <tbody>
                            {ex.table.slice(1).map((row, r) => (
                                <tr key={r} className="border-b border-pack-rule last:border-0">
                                    {row.map((c, i) => (i === 0 ? <th key={i} scope="row" className="px-2 py-1.5 font-normal">{t(c, lang)}</th> : <td key={i} className="px-2 py-1.5">{t(c, lang)}</td>))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </figure>
    );
}

/** Case study: the client record, in tabs (arrow keys move between tabs). */
export function CasePanel({ cs, lang }: { cs: CaseStudy; lang: Lang }) {
    const [active, setActive] = useState(cs.tabs[0]?.id);
    const base = useId();
    const onKey = (e: React.KeyboardEvent, i: number) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const n = cs.tabs.length;
        const next = cs.tabs[(i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n];
        setActive(next.id);
        document.getElementById(`${base}-tab-${next.id}`)?.focus();
    };
    return (
        <section aria-label={`${STR[lang].caseStudy}: ${t(cs.title, lang)}`} className="mb-6 rounded-md border border-pack-rule bg-pack-paper">
            <h3 className="flex items-center gap-2 px-4 pt-3 font-bold text-pack-ink"><BookOpen aria-hidden className="h-4 w-4" />{STR[lang].caseStudy}: {t(cs.title, lang)}</h3>
            <div role="tablist" aria-label={t(cs.title, lang)} className="mt-2 flex flex-wrap gap-1 border-b border-pack-rule px-3">
                {cs.tabs.map((tab, i) => (
                    <button
                        key={tab.id} id={`${base}-tab-${tab.id}`} role="tab" type="button" aria-selected={active === tab.id} aria-controls={`${base}-panel-${tab.id}`}
                        tabIndex={active === tab.id ? 0 : -1} onClick={() => setActive(tab.id)} onKeyDown={(e) => onKey(e, i)}
                        className={`-mb-px min-h-[44px] border-b-2 px-3 text-[0.95rem] ${active === tab.id ? 'border-pack-teal font-bold text-pack-ink' : 'border-transparent text-pack-muted hover:text-pack-ink'}`}
                    >
                        {t(tab.label, lang)}
                    </button>
                ))}
            </div>
            {cs.tabs.map((tab) => (
                <div key={tab.id} id={`${base}-panel-${tab.id}`} role="tabpanel" aria-labelledby={`${base}-tab-${tab.id}`} hidden={active !== tab.id} tabIndex={0} className="max-h-[22rem] overflow-y-auto px-4 py-3 text-pack-ink">
                    <Prose text={t(tab.content, lang)} className="mb-2 last:mb-0" />
                </div>
            ))}
        </section>
    );
}

export function ItemView({ item, lang, response, onChange, revealed, score, caseStudy, flagged, onFlag, position }: ItemViewProps) {
    const s = STR[lang];
    const name = useId();
    const legendId = `${name}-legend`;
    const frMissing = missingFr(item.stem, lang);

    const help = useMemo(() => {
        switch (item.type) {
            case 'mcq': return s.selectOne;
            case 'sata': return s.selectAll;
            case 'ordered': return s.orderHelp;
            case 'matrix': return item.multi ? s.matrixMultiHelp : s.matrixHelp;
            case 'cloze': return s.clozeHelp;
            case 'highlight': return s.highlightHelp;
            case 'bowtie': return s.bowtieHelp;
            case 'calc': return s.calcHelp;
        }
    }, [item, s]);

    return (
        <article className="font-pack text-pack-ink" lang={frMissing ? 'en' : lang}>
            {caseStudy && <CasePanel cs={caseStudy} lang={lang} />}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                {position && <p className="text-[0.95rem] text-pack-muted">{position}</p>}
                {onFlag && (
                    <button type="button" onClick={onFlag} aria-pressed={!!flagged} className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-3 text-[0.95rem] ${flagged ? 'font-bold text-pack-amber' : 'text-pack-muted hover:text-pack-ink'}`}>
                        <Flag aria-hidden className="h-4 w-4" fill={flagged ? 'currentColor' : 'none'} />{flagged ? s.flagged : s.flag}
                    </button>
                )}
            </div>
            {frMissing && <p className="mb-3 rounded-md bg-pack-amberWash px-3 py-2 text-[0.95rem] text-pack-amber" lang="fr">{s.frMissing}</p>}
            <Exhibit item={item} lang={lang} />
            <fieldset aria-describedby={`${name}-help`}>
                <legend id={legendId} className="mb-2 max-w-[68ch] text-[1.2rem] leading-relaxed">
                    <Prose text={t(item.stem, lang)} className="mb-2 last:mb-0" />
                </legend>
                <p id={`${name}-help`} className="mb-4 text-[0.95rem] text-pack-muted">{help}</p>
                <Body item={item} lang={lang} response={response} onChange={onChange} revealed={revealed} name={name} />
            </fieldset>
            {revealed && <Feedback item={item} lang={lang} score={score} />}
        </article>
    );
}

function Body({ item, lang, response, onChange, revealed, name }: { item: Item; lang: Lang; response: Response; onChange: (r: Response) => void; revealed: boolean; name: string }) {
    const s = STR[lang];
    switch (item.type) {
        case 'mcq': {
            const v = response.type === 'mcq' ? response.value : null;
            return (
                <ul className="space-y-2.5">
                    {item.options.map((o) => (
                        <Choice key={o.id} name={name} kind="radio" option={o} lang={lang} selected={v === o.id} onToggle={() => onChange({ type: 'mcq', value: o.id })} revealed={revealed} correct={item.answer === o.id} />
                    ))}
                </ul>
            );
        }
        case 'sata': {
            const v = response.type === 'sata' ? response.value : [];
            const toggle = (id: string) => onChange({ type: 'sata', value: v.includes(id) ? v.filter((x) => x !== id) : [...v, id] });
            return (
                <ul className="space-y-2.5">
                    {item.options.map((o) => (
                        <Choice key={o.id} name={name} kind="checkbox" option={o} lang={lang} selected={v.includes(o.id)} onToggle={() => toggle(o.id)} revealed={revealed} correct={item.answer.includes(o.id)} />
                    ))}
                </ul>
            );
        }
        case 'ordered': {
            const v = response.type === 'ordered' ? response.value : item.options.map((o) => o.id);
            const move = (i: number, d: -1 | 1) => {
                const j = i + d;
                if (j < 0 || j >= v.length) return;
                const next = [...v];
                [next[i], next[j]] = [next[j], next[i]];
                onChange({ type: 'ordered', value: next });
                requestAnimationFrame(() => document.getElementById(`${name}-ord-${next[j]}-${d < 0 ? 'up' : 'down'}`)?.focus());
            };
            return (
                <ol className="space-y-2.5" aria-live="polite">
                    {v.map((id, i) => {
                        const o = item.options.find((x) => x.id === id)!;
                        const right = item.answer[i] === id;
                        const mark: Mark = revealed ? (right ? 'chosen-right' : 'chosen-wrong') : 'neutral';
                        return (
                            <li key={id} className={`flex items-start gap-3 rounded-md border-2 px-4 py-3 ${revealed ? markBox[mark] : 'border-pack-rule bg-white'}`}>
                                <span className="mt-0.5 w-6 shrink-0 text-right font-bold tabular-nums text-pack-muted" aria-hidden>{i + 1}</span>
                                <span className="flex-1">
                                    <span className="block text-[1.05rem] leading-snug">{t(o.text, lang)}</span>
                                    {revealed && (
                                        <span className="mt-1 block text-sm font-bold">
                                            {right
                                                ? <span className="inline-flex items-center gap-1 text-pack-ok"><Check aria-hidden className="h-4 w-4" />{lang === 'fr' ? `Bonne position (${i + 1})` : `Right position (${i + 1})`}</span>
                                                : <span className="inline-flex items-center gap-1 text-pack-bad"><X aria-hidden className="h-4 w-4" />{lang === 'fr' ? `Va en position ${item.answer.indexOf(id) + 1}` : `Belongs in position ${item.answer.indexOf(id) + 1}`}</span>}
                                        </span>
                                    )}
                                    {revealed && <Rationale text={o.rationale} lang={lang} />}
                                </span>
                                {!revealed && (
                                    <span className="flex shrink-0 flex-col gap-1">
                                        <button type="button" id={`${name}-ord-${id}-up`} onClick={() => move(i, -1)} disabled={i === 0} aria-label={`${s.moveUp}: ${t(o.text, lang)}`} className="grid h-11 w-11 place-items-center rounded-md border border-pack-rule text-pack-ink hover:bg-pack-paper disabled:opacity-30"><ArrowUp aria-hidden className="h-4 w-4" /></button>
                                        <button type="button" id={`${name}-ord-${id}-down`} onClick={() => move(i, 1)} disabled={i === v.length - 1} aria-label={`${s.moveDown}: ${t(o.text, lang)}`} className="grid h-11 w-11 place-items-center rounded-md border border-pack-rule text-pack-ink hover:bg-pack-paper disabled:opacity-30"><ArrowDown aria-hidden className="h-4 w-4" /></button>
                                    </span>
                                )}
                            </li>
                        );
                    })}
                </ol>
            );
        }
        case 'matrix': {
            const v = response.type === 'matrix' ? response.value : {};
            const set = (row: string, col: string) => {
                if (item.multi) {
                    const cur = (v[row] as string[]) || [];
                    onChange({ type: 'matrix', value: { ...v, [row]: cur.includes(col) ? cur.filter((x) => x !== col) : [...cur, col] } });
                } else onChange({ type: 'matrix', value: { ...v, [row]: col } });
            };
            return (
                <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                        <thead>
                            <tr>
                                <td className="p-2" />
                                {item.columns.map((c) => <th key={c.id} scope="col" className="min-w-[6rem] border-b-2 border-pack-rule p-2 text-center text-[0.95rem] font-bold">{t(c.text, lang)}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {item.rows.map((r) => {
                                const key = item.answer[r.id];
                                const keyList = Array.isArray(key) ? key : [key];
                                const sel = v[r.id];
                                const selList = Array.isArray(sel) ? sel : sel ? [sel] : [];
                                const rowRight = revealed && keyList.length === selList.length && keyList.every((k) => selList.includes(k));
                                return (
                                    <tr key={r.id} className="border-b border-pack-rule align-top">
                                        <th scope="row" className="p-2 text-[1rem] font-normal">
                                            {t(r.text, lang)}
                                            {revealed && (
                                                <span className={`mt-1 flex items-center gap-1 text-sm font-bold ${rowRight ? 'text-pack-ok' : 'text-pack-bad'}`}>
                                                    {rowRight ? <Check aria-hidden className="h-4 w-4" /> : <X aria-hidden className="h-4 w-4" />}
                                                    {rowRight ? s.correct : `${s.rightAnswer}: ${keyList.map((k) => t(item.columns.find((c) => c.id === k)?.text, lang)).join(', ')}`}
                                                </span>
                                            )}
                                            {revealed && <Rationale text={r.rationale} lang={lang} />}
                                        </th>
                                        {item.columns.map((c) => {
                                            const checked = selList.includes(c.id);
                                            const isKey = keyList.includes(c.id);
                                            return (
                                                <td key={c.id} className={`p-2 text-center ${revealed && isKey ? 'bg-pack-okWash' : ''}`}>
                                                    <input
                                                        type={item.multi ? 'checkbox' : 'radio'} name={`${name}-${r.id}`} checked={checked} disabled={revealed}
                                                        onChange={() => set(r.id, c.id)} aria-label={`${t(r.text, lang)}: ${t(c.text, lang)}`}
                                                        className="h-6 w-6 accent-[#0B6B61]"
                                                    />
                                                </td>
                                            );
                                        })}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            );
        }
        case 'cloze': {
            const v = response.type === 'cloze' ? response.value : {};
            const parts = t(item.template, lang).split(/(\[\[[a-z0-9_-]+\]\])/i);
            return (
                <div>
                    <p className="max-w-[68ch] text-[1.1rem] leading-[2.6]">
                        {parts.map((p, i) => {
                            const m = p.match(/^\[\[([a-z0-9_-]+)\]\]$/i);
                            if (!m) return <React.Fragment key={i}>{p}</React.Fragment>;
                            const b = item.blanks.find((x) => x.id === m[1]);
                            if (!b) return null;
                            const ok = v[b.id] === b.answer;
                            const n = item.blanks.indexOf(b) + 1;
                            return (
                                <span key={i} className="inline-block align-baseline">
                                    <label htmlFor={`${name}-${b.id}`} className="sr-only">{lang === 'fr' ? `Espace ${n}` : `Blank ${n}`}</label>
                                    <select
                                        id={`${name}-${b.id}`} value={v[b.id] || ''} disabled={revealed}
                                        onChange={(e) => onChange({ type: 'cloze', value: { ...v, [b.id]: e.target.value } })}
                                        className={`mx-1 min-h-[44px] rounded-md border-2 bg-white px-2 py-1 text-[1rem] ${revealed ? (ok ? 'border-pack-ok' : 'border-pack-bad') : 'border-pack-teal'}`}
                                    >
                                        <option value="">{s.choose}</option>
                                        {b.options.map((o) => <option key={o.id} value={o.id}>{t(o.text, lang)}</option>)}
                                    </select>
                                </span>
                            );
                        })}
                    </p>
                    {revealed && (
                        <ol className="mt-4 space-y-3">
                            {item.blanks.map((b, i) => {
                                const ok = v[b.id] === b.answer;
                                return (
                                    <li key={b.id} className={`rounded-md border-2 px-4 py-3 ${ok ? markBox['chosen-right'] : markBox['chosen-wrong']}`}>
                                        <span className={`flex items-center gap-1 text-sm font-bold ${ok ? 'text-pack-ok' : 'text-pack-bad'}`}>
                                            {ok ? <Check aria-hidden className="h-4 w-4" /> : <X aria-hidden className="h-4 w-4" />}
                                            {lang === 'fr' ? `Espace ${i + 1}` : `Blank ${i + 1}`}: {t(b.options.find((o) => o.id === b.answer)?.text, lang)}
                                        </span>
                                        <Rationale text={b.rationale} lang={lang} />
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                </div>
            );
        }
        case 'highlight': {
            const v = response.type === 'highlight' ? response.value : [];
            const toggle = (id: string) => onChange({ type: 'highlight', value: v.includes(id) ? v.filter((x) => x !== id) : [...v, id] });
            return (
                <div>
                    <div className="max-w-[68ch] rounded-md border border-pack-rule bg-white p-4 text-[1.1rem] leading-[2.1]">
                        {item.segments.map((seg) => {
                            if (!seg.selectable) return <span key={seg.id}>{t(seg.text, lang)}</span>;
                            const on = v.includes(seg.id);
                            const key = item.answer.includes(seg.id);
                            const mark = revealed ? markOf(on, key) : 'neutral';
                            return (
                                <button
                                    key={seg.id} type="button" aria-pressed={on} disabled={revealed} onClick={() => toggle(seg.id)}
                                    className={`rounded px-0.5 text-left underline decoration-dotted underline-offset-4 ${revealed
                                        ? mark === 'chosen-right' ? 'bg-pack-okWash font-bold text-pack-ok no-underline' : mark === 'chosen-wrong' ? 'bg-pack-badWash text-pack-bad line-through' : mark === 'missed' ? 'font-bold text-pack-ok' : 'no-underline'
                                        : on ? 'bg-[#FFE9A8] decoration-solid' : 'hover:bg-pack-paper'}`}
                                >
                                    {t(seg.text, lang)}
                                </button>
                            );
                        })}
                    </div>
                    {revealed && (
                        <ul className="mt-4 space-y-3">
                            {item.segments.filter((sg) => sg.selectable).map((sg) => {
                                const mark = markOf(v.includes(sg.id), item.answer.includes(sg.id));
                                return (
                                    <li key={sg.id} className={`rounded-md border-2 px-4 py-3 ${markBox[mark]}`}>
                                        <span className="block">“{t(sg.text, lang).trim()}”</span>
                                        <MarkTag mark={mark} lang={lang} />
                                        <Rationale text={sg.rationale} lang={lang} />
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            );
        }
        case 'bowtie': {
            const v = response.type === 'bowtie' ? response.value : { condition: null, actions: [], parameters: [] };
            const pick2 = (key: 'actions' | 'parameters', id: string) => {
                const cur = v[key];
                const next = cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= 2 ? cur : [...cur, id];
                onChange({ type: 'bowtie', value: { ...v, [key]: next } });
            };
            const group = (title: string, opts: Option[], kind: 'radio' | 'checkbox', isSel: (id: string) => boolean, isKey: (id: string) => boolean, onT: (id: string) => void, full?: boolean) => (
                <fieldset className="min-w-0 flex-1">
                    <legend className="mb-2 font-bold">{title}</legend>
                    <ul className="space-y-2">
                        {opts.map((o) => <Choice key={o.id} name={`${name}-${title}`} kind={kind} option={o} lang={lang} selected={isSel(o.id)} onToggle={() => onT(o.id)} revealed={revealed} correct={isKey(o.id)} disabled={full && !isSel(o.id)} />)}
                    </ul>
                </fieldset>
            );
            return (
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
                    {group(s.bowtieActions, item.bowtie.actions, 'checkbox', (id) => v.actions.includes(id), (id) => item.answer.actions.includes(id), (id) => pick2('actions', id), v.actions.length >= 2)}
                    <div className="lg:max-w-[16rem] lg:self-center">{group(s.bowtieCondition, item.bowtie.conditions, 'radio', (id) => v.condition === id, (id) => item.answer.condition === id, (id) => onChange({ type: 'bowtie', value: { ...v, condition: id } }))}</div>
                    {group(s.bowtieParams, item.bowtie.parameters, 'checkbox', (id) => v.parameters.includes(id), (id) => item.answer.parameters.includes(id), (id) => pick2('parameters', id), v.parameters.length >= 2)}
                </div>
            );
        }
        case 'calc': {
            const v = response.type === 'calc' ? response.value : '';
            return (
                <div className="flex flex-wrap items-center gap-3">
                    <label htmlFor={`${name}-calc`} className="font-bold">{s.answerUnit}</label>
                    <input
                        id={`${name}-calc`} type="text" inputMode="decimal" autoComplete="off" value={v} disabled={revealed}
                        onChange={(e) => onChange({ type: 'calc', value: e.target.value.slice(0, 20) })}
                        className="min-h-[48px] w-40 rounded-md border-2 border-pack-teal bg-white px-3 text-[1.1rem] tabular-nums disabled:bg-pack-paper"
                    />
                    <span className="text-[1.05rem]">{item.answer.unit}</span>
                    {revealed && (
                        <p className="w-full text-[1rem] font-bold text-pack-ok">
                            <Check aria-hidden className="mr-1 inline h-4 w-4" />{s.rightAnswer}: {item.answer.value.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA')} {item.answer.unit}
                        </p>
                    )}
                </div>
            );
        }
    }
}

function Feedback({ item, lang, score }: { item: Item; lang: Lang; score?: Score | null }) {
    const s = STR[lang];
    return (
        <section aria-live="polite" className="mt-6 border-t-2 border-pack-rule pt-5">
            {score && (
                <p className={`mb-3 flex items-center gap-2 text-[1.15rem] font-bold ${score.correct ? 'text-pack-ok' : 'text-pack-bad'}`}>
                    {score.correct ? <Check aria-hidden className="h-5 w-5" /> : <X aria-hidden className="h-5 w-5" />}
                    {score.correct ? s.correct : score.max > 1 ? `${s.incorrect}: ${s.partly(score.earned, score.max)}` : s.incorrect}
                </p>
            )}
            <h3 className="mb-1 font-bold">{s.whyTitle}</h3>
            <div className="max-w-[68ch] leading-relaxed"><Prose text={t(item.rationale, lang)} className="mb-2 last:mb-0" /></div>
            {item.references.length > 0 && (
                <>
                    <h3 className="mb-1 mt-4 font-bold">{s.sources}</h3>
                    <ul className="space-y-1 text-[0.95rem]">
                        {item.references.map((r, i) => (
                            <li key={i}>
                                <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-pack-teal underline underline-offset-2 hover:text-pack-tealDark">
                                    {r.title}{r.section ? `, ${r.section}` : ''}
                                </a>
                                {r.publisher && <span className="text-pack-muted"> ({r.publisher})</span>}
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
}
