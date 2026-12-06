'use client';
import React, { useId } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { PROVS, type Prov } from '@/lib/letters/model';
import type { Lang } from '@/lib/packs/routes';

export function ProvSelect({ lang, label, value, onChange, blank }: { lang: Lang; label: string; value: Prov | ''; onChange: (v: Prov | '') => void; blank?: boolean }) {
    const id = useId();
    const list = (Object.keys(PROVS) as Prov[]).sort((a, b) => PROVS[a][lang].localeCompare(PROVS[b][lang], lang));
    return (
        <div>
            <label htmlFor={id} className="block font-bold">{label}</label>
            <select id={id} value={value} onChange={(e) => onChange(e.target.value as Prov | '')}
                className="mt-1 block w-full rounded-md border border-pack-rule bg-white px-3 py-2 text-[1.05rem] text-pack-ink focus:border-pack-teal">
                {blank && <option value="">{lang === 'fr' ? '(en blanc)' : '(leave blank)'}</option>}
                {list.map((p) => <option key={p} value={p}>{PROVS[p][lang]}</option>)}
            </select>
        </div>
    );
}

export function NextSteps({ lang, items }: { lang: Lang; items: string[] }) {
    return (
        <div>
            <p className="flex items-center gap-2 font-bold text-pack-ok"><CheckCircle2 aria-hidden className="h-5 w-5" />{lang === 'fr' ? 'Ensuite' : 'Next'}</p>
            <ol className="mt-1 ml-5 list-decimal space-y-1">{items.map((t) => <li key={t}>{t}</li>)}</ol>
        </div>
    );
}
