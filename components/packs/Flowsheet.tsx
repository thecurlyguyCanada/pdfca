/**
 * The flowsheet: one row per exam area on faint chart-paper gridlines. Used three ways: the blueprint on landing
 * pages (share of the exam), the diagnostic result and the app report (your score per area). A real table, so
 * screen readers get the numbers; bars are decoration on top of printed values.
 */
import React from 'react';
import type { Lang } from '@/lib/packs/routes';

export interface FlowRow { id: string; name: string; weight: number; score?: number | null; seen?: number; total?: number }

const pct = (x: number) => `${Math.round(x * 100)}%`;
const grid = { backgroundImage: 'repeating-linear-gradient(to right, #D3DEDB 0 1px, transparent 1px 10%)' } as const;

export function Flowsheet({ rows, lang, mode, caption, maxWeight }: { rows: FlowRow[]; lang: Lang; mode: 'weights' | 'scores'; caption: string; maxWeight?: number }) {
    const fr = lang === 'fr';
    const top = maxWeight ?? Math.max(...rows.map((r) => r.weight), 1);
    return (
        <table className="w-full border-collapse font-pack text-pack-ink">
            <caption className="sr-only">{caption}</caption>
            <thead>
                <tr className="border-b-2 border-pack-ink text-left text-[0.9rem]">
                    <th scope="col" className="py-2 pr-3 font-bold">{fr ? 'Domaine' : 'Area'}</th>
                    <th scope="col" className="w-[45%] py-2 font-bold">{mode === 'weights' ? (fr ? 'Part de l’examen' : 'Share of the exam') : (fr ? 'Votre résultat' : 'Your score')}</th>
                    <th scope="col" className="w-16 py-2 pl-2 text-right font-bold">%</th>
                </tr>
            </thead>
            <tbody>
                {rows.map((r) => {
                    const value = mode === 'weights' ? r.weight / 100 : r.score ?? null;
                    const width = mode === 'weights' ? r.weight / top : value ?? 0;
                    const tone = mode === 'weights' ? 'bg-pack-teal' : value === null ? '' : value >= 0.75 ? 'bg-pack-teal' : value >= 0.5 ? 'bg-[#4F8F86]' : 'bg-pack-amber';
                    return (
                        <tr key={r.id} className="border-b border-pack-rule">
                            <th scope="row" className="py-2.5 pr-3 text-left text-[0.98rem] font-normal leading-snug">
                                {r.name}
                                {mode === 'scores' && r.seen !== undefined && (
                                    <span className="block text-[0.85rem] text-pack-muted">
                                        {fr ? `${r.seen} question${r.seen > 1 ? 's' : ''} répondue${r.seen > 1 ? 's' : ''}` : `${r.seen} answered`}
                                        {r.total ? (fr ? ` sur ${r.total}` : ` of ${r.total}`) : ''}
                                    </span>
                                )}
                            </th>
                            <td className="py-2.5 align-middle">
                                <div className="relative h-4 w-full" style={grid} aria-hidden>
                                    {value !== null && <div className={`absolute inset-y-0.5 left-0 rounded-r-sm ${tone}`} style={{ width: `${Math.max(2, width * 100)}%` }} />}
                                    {value === null && <div className="absolute inset-y-[7px] left-0 w-full border-t border-dashed border-pack-muted" />}
                                </div>
                            </td>
                            <td className="py-2.5 pl-2 text-right tabular-nums">
                                {value === null ? <span className="text-[0.85rem] text-pack-muted">{fr ? 'n.d.' : 'n/a'}</span> : mode === 'weights' ? `${r.weight}%` : pct(value)}
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}
