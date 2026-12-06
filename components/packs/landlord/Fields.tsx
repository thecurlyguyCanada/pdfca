'use client';
/** Labelled, keyboard-friendly inputs for the Pack B/C wizards. Every control has a visible label; errors and hints
 *  are tied to the control with aria-describedby. */
import React, { useId } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { Address, Signer } from '@/lib/landlord/forms';
import type { Lang } from '@/lib/packs/routes';

const box = 'mt-1 block w-full rounded-md border border-pack-rule bg-white px-3 py-2 text-[1.05rem] text-pack-ink focus:border-pack-teal';

export function Text({ label, value, onChange, hint, error, multiline, maxLength, type = 'text', inputMode, autoComplete, className = '', required }: {
    label: string; value: string; onChange: (v: string) => void; hint?: string; error?: string | null; multiline?: boolean; maxLength?: number;
    type?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']; autoComplete?: string; className?: string; required?: boolean;
}) {
    const id = useId();
    const desc = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined;
    return (
        <div className={className}>
            <label htmlFor={id} className="block font-bold">{label}{required && <span aria-hidden className="text-pack-bad"> *</span>}</label>
            {hint && <p id={`${id}-h`} className="text-[0.92rem] text-pack-muted">{hint}</p>}
            {multiline
                ? <textarea id={id} className={`${box} min-h-[5.5rem]`} value={value} maxLength={maxLength} aria-describedby={desc} aria-invalid={!!error || undefined} required={required} onChange={(e) => onChange(e.target.value)} />
                : <input id={id} className={box} type={type} value={value} maxLength={maxLength} inputMode={inputMode} autoComplete={autoComplete} aria-describedby={desc} aria-invalid={!!error || undefined} required={required} onChange={(e) => onChange(e.target.value)} />}
            {error && <p id={`${id}-e`} className="mt-1 flex items-start gap-1 text-[0.95rem] font-bold text-pack-bad"><AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
        </div>
    );
}

export const DateField = (p: Omit<Parameters<typeof Text>[0], 'type'>) => <Text {...p} type="date" />;
export const Money = (p: Omit<Parameters<typeof Text>[0], 'type' | 'inputMode'>) => <Text {...p} inputMode="decimal" />;

export function Choice<T extends string>({ legend, value, onChange, options, hint, inline }: {
    legend: string; value: T | ''; onChange: (v: T) => void; options: { value: T; label: string; hint?: string }[]; hint?: string; inline?: boolean;
}) {
    const name = useId();
    return (
        <fieldset>
            <legend className="font-bold">{legend}</legend>
            {hint && <p className="text-[0.92rem] text-pack-muted">{hint}</p>}
            <div className={`mt-2 ${inline ? 'flex flex-wrap gap-2' : 'grid gap-2'}`}>
                {options.map((o) => (
                    <label key={o.value} className={`flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2 ${value === o.value ? 'border-pack-teal bg-pack-tealWash' : 'border-pack-rule bg-white'}`}>
                        <input type="radio" name={name} className="mt-1.5 h-4 w-4 accent-[#0B6B61]" checked={value === o.value} onChange={() => onChange(o.value)} />
                        <span><span className="block">{o.label}</span>{o.hint && <span className="block text-[0.9rem] text-pack-muted">{o.hint}</span>}</span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

export function Check({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
    const id = useId();
    return (
        <div className="flex items-start gap-3">
            <input id={id} type="checkbox" className="mt-1.5 h-4 w-4 accent-[#0B6B61]" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-describedby={hint ? `${id}-h` : undefined} />
            <div><label htmlFor={id}>{label}</label>{hint && <p id={`${id}-h`} className="text-[0.9rem] text-pack-muted">{hint}</p>}</div>
        </div>
    );
}

export function YesNo({ legend, value, onChange, lang, hint }: { legend: string; value: 'yes' | 'no' | ''; onChange: (v: 'yes' | 'no') => void; lang: Lang; hint?: string }) {
    return <Choice inline legend={legend} hint={hint} value={value} onChange={onChange} options={[{ value: 'yes', label: lang === 'fr' ? 'Oui' : 'Yes' }, { value: 'no', label: lang === 'fr' ? 'Non' : 'No' }]} />;
}

export function AddressFields({ lang, value, onChange, legend }: { lang: Lang; value: Address; onChange: (a: Address) => void; legend: string }) {
    const fr = lang === 'fr';
    const set = (k: keyof Address) => (v: string) => onChange({ ...value, [k]: v });
    const postalBad = value.postal && !/^[A-Za-z]\d[A-Za-z] ?\d[A-Za-z]\d$/.test(value.postal.trim());
    return (
        <fieldset className="grid gap-3 sm:grid-cols-6">
            <legend className="mb-1 text-[1.15rem] font-bold">{legend}</legend>
            <Text className="sm:col-span-2" label={fr ? 'Numéro' : 'Street number'} value={value.number} onChange={set('number')} autoComplete="off" />
            <Text className="sm:col-span-4" label={fr ? 'Rue' : 'Street name'} value={value.street} onChange={set('street')} autoComplete="off" />
            <Text className="sm:col-span-2" label={fr ? 'Logement / app.' : 'Unit / apt.'} value={value.unit} onChange={set('unit')} autoComplete="off" />
            <Text className="sm:col-span-2" label={fr ? 'Municipalité' : 'Municipality'} value={value.city} onChange={set('city')} autoComplete="off" />
            <Text className="sm:col-span-2" label={fr ? 'Code postal' : 'Postal code'} value={value.postal} onChange={set('postal')} maxLength={7} autoComplete="off" error={postalBad ? (fr ? 'Format : A1A 1A1' : 'Format: A1A 1A1') : null} />
        </fieldset>
    );
}

export function SignerFields({ lang, value, onChange, who }: { lang: Lang; value: Signer; onChange: (s: Signer) => void; who: 'landlord' | 'tenant' }) {
    const fr = lang === 'fr';
    const set = <K extends keyof Signer>(k: K) => (v: Signer[K]) => onChange({ ...value, [k]: v });
    const party = who === 'landlord' ? (fr ? 'Locateur' : 'Landlord') : (fr ? 'Locataire' : 'Tenant');
    return (
        <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-1 text-[1.15rem] font-bold">{fr ? 'Qui signe' : 'Who signs'}</legend>
            <div className="sm:col-span-2">
                <Choice inline legend={fr ? 'Vous êtes' : 'You are the'} value={value.rep ? 'rep' : 'party'} onChange={(v) => set('rep')(v === 'rep')}
                    options={[{ value: 'party', label: party }, { value: 'rep', label: fr ? 'Représentant' : 'Representative' }]} />
            </div>
            <Text label={fr ? 'Prénom' : 'First name'} value={value.first} onChange={set('first')} maxLength={39} autoComplete="given-name" />
            <Text label={fr ? 'Nom' : 'Last name'} value={value.last} onChange={set('last')} maxLength={39} autoComplete="family-name" />
            <Text label={fr ? 'Téléphone' : 'Phone'} value={value.phone} onChange={set('phone')} type="tel" maxLength={13} autoComplete="tel" />
            <DateField label={fr ? 'Date de signature' : 'Date signed'} hint={fr ? 'Laissez vide pour l’écrire à la main.' : 'Leave blank to write it by hand.'} value={value.date} onChange={(v) => set('date')(v as Signer['date'])} />
            {value.rep && <p className="sm:col-span-2 text-[0.95rem] text-pack-muted">{fr ? 'Les coordonnées du représentant (no du Barreau, adresse) se remplissent ensuite à la main ou dans un lecteur PDF.' : 'Representative details (LSO number, address) can be added by hand or in any PDF reader afterwards.'}</p>}
            <p className="sm:col-span-2 text-[0.95rem] text-pack-muted">{fr ? 'La signature elle-même se fait à la main après l’impression, ou avec notre outil gratuit Signer un PDF.' : 'Sign by hand after printing, or with our free Sign PDF tool.'}</p>
        </fieldset>
    );
}

export const emptyAddress = (): Address => ({ unit: '', number: '', street: '', city: '', postal: '' });
export const emptySigner = (): Signer => ({ first: '', last: '', phone: '', rep: false, date: '' });
export const addressLine = (a: Address, lang: Lang) => {
    const unit = a.unit ? `${a.unit}-` : '';
    const street = lang === 'fr' ? `${unit}${a.number}, ${a.street}` : `${unit}${a.number} ${a.street}`;
    return [street.trim(), a.city && `${a.city}${lang === 'fr' ? ' (Ontario)' : ' ON'}`, a.postal.toUpperCase()].filter((x) => x && x !== ',').join(lang === 'fr' ? ' ' : ', ').replace(/\s+/g, ' ').trim();
};
