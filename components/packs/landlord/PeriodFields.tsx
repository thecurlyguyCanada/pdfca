'use client';
import React from 'react';
import type { Period } from '@/lib/landlord/dates';
import type { Lang } from '@/lib/packs/routes';
import { Choice } from './Fields';

export interface PeriodState { kind: 'monthly' | 'weekly' | 'daily' | ''; day: string; weekday: string }
export const emptyPeriod = (): PeriodState => ({ kind: 'monthly', day: '1', weekday: '1' });
export const toPeriod = (p: PeriodState): Period | null => {
    if (p.kind === 'monthly') { const d = Number(p.day); return d >= 1 && d <= 31 ? { kind: 'monthly', day: d } : null; }
    if (p.kind === 'weekly') { const w = Number(p.weekday); return w >= 0 && w <= 6 ? { kind: 'weekly', weekday: w } : null; }
    if (p.kind === 'daily') return { kind: 'daily' };
    return null;
};

const sel = 'mt-1 block rounded-md border border-pack-rule bg-white px-3 py-2 text-[1.05rem]';

export function PeriodFields({ lang, value, onChange }: { lang: Lang; value: PeriodState; onChange: (p: PeriodState) => void }) {
    const fr = lang === 'fr';
    const days = fr ? ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'] : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return (
        <div className="grid gap-3">
            <Choice inline legend={fr ? 'Le loyer est payé' : 'Rent is paid'} value={value.kind} onChange={(kind) => onChange({ ...value, kind })}
                options={[{ value: 'monthly', label: fr ? 'Au mois' : 'Monthly' }, { value: 'weekly', label: fr ? 'À la semaine' : 'Weekly' }, { value: 'daily', label: fr ? 'À la journée' : 'Daily' }]} />
            {value.kind === 'monthly' && (
                <label className="block font-bold">{fr ? 'Jour du mois où le loyer est dû' : 'Day of the month rent is due'}
                    <select className={sel} value={value.day} onChange={(e) => onChange({ ...value, day: e.target.value })}>
                        {Array.from({ length: 31 }, (_, i) => <option key={i} value={String(i + 1)}>{i + 1}</option>)}
                    </select>
                </label>
            )}
            {value.kind === 'weekly' && (
                <label className="block font-bold">{fr ? 'Jour de la semaine où le loyer est dû' : 'Weekday rent is due'}
                    <select className={sel} value={value.weekday} onChange={(e) => onChange({ ...value, weekday: e.target.value })}>
                        {days.map((d, i) => <option key={d} value={String(i)}>{d}</option>)}
                    </select>
                </label>
            )}
        </div>
    );
}
