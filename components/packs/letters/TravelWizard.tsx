'use client';
import React, { useCallback, useMemo } from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { buildTravel, travelErrors, type TravelData, type Person, type Child } from '@/lib/letters/travel';
import type { Lang } from '@/lib/packs/routes';
import type { CheckoutChoice } from '@/components/packs/CheckoutBox';
import { Text, DateField, Choice, Check } from '../landlord/Fields';
import { WizardShell, useStored, today } from '../landlord/Wizard';
import { NextSteps } from './LetterFields';
import { LetterPreview } from './LetterPreview';
import { GC_TEMPLATE } from '@/lib/letters/copy';

type Parent = TravelData['parents'][number];
const person = (): Person => ({ name: '', address: '', phone: '', email: '' });
const parent = (): Parent => ({ ...person(), role: 'parent' });
const child = (): Child => ({ name: '', dob: '', passport: '', country: '' });
const MAX = 4, MAX_KIDS = 8;

function Remove({ label, onClick }: { label: string; onClick: () => void }) {
    return <button type="button" className="pack-btn-quiet inline-flex items-center gap-1 justify-self-start" onClick={onClick}><Trash2 aria-hidden className="h-4 w-4" />{label}</button>;
}
function Add({ label, onClick }: { label: string; onClick: () => void }) {
    return <button type="button" className="pack-btn-quiet inline-flex items-center gap-1 justify-self-start" onClick={onClick}><Plus aria-hidden className="h-4 w-4" />{label}</button>;
}

function PersonFields({ lang, value, onChange, legend, emailOptional = true }: { lang: Lang; value: Person; onChange: (p: Person) => void; legend: string; emailOptional?: boolean }) {
    const fr = lang === 'fr';
    const set = (k: keyof Person) => (v: string) => onChange({ ...value, [k]: v });
    return (
        <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-1 text-[1.15rem] font-bold">{legend}</legend>
            <Text label={fr ? 'Nom complet' : 'Full name'} value={value.name} onChange={set('name')} required />
            <Text label={fr ? 'Téléphone' : 'Phone'} type="tel" value={value.phone} onChange={set('phone')} required />
            <Text className="sm:col-span-2" label={fr ? 'Adresse complète' : 'Full address'} value={value.address} onChange={set('address')} required />
            <Text label={fr ? `Courriel${emailOptional ? ' (facultatif)' : ''}` : `Email${emailOptional ? ' (optional)' : ''}`} type="email" value={value.email} onChange={set('email')} />
        </fieldset>
    );
}

export function TravelWizard({ lang, choices, returnPath }: { lang: Lang; choices: CheckoutChoice[]; returnPath: string }) {
    const fr = lang === 'fr';
    const initial = useCallback((): TravelData => ({
        lang, date: today(), parents: [parent()], children: [child()], mode: 'adult',
        adult: { ...person(), relationship: '', passport: '' }, group: { name: '', contact: '', phone: '' },
        destinations: '', depart: '', return: '', medical: true, notes: '',
    }), [lang]);
    const [s, setS, reset] = useStored<TravelData>('pdfca.letters.travel.v1', initial);
    const up = (p: Partial<TravelData>) => setS((o) => ({ ...o, ...p }));
    const errs = travelErrors(s);
    const blocks = useMemo(() => buildTravel(s), [JSON.stringify(s)]); // eslint-disable-line react-hooks/exhaustive-deps
    const kids = s.children.length > 1;
    const msg: Record<string, string> = fr
        ? { parents: 'Indiquez le nom, l’adresse et le téléphone de chaque parent ou tuteur.', children: 'Indiquez le nom et la date de naissance de chaque enfant.', adult: 'Indiquez le nom de l’adulte accompagnateur et son lien avec l’enfant.', group: 'Indiquez le nom du groupe ou de l’organisme.', trip: 'Indiquez la destination et les dates du voyage.', dates: 'La date de retour est avant la date de départ.' }
        : { parents: 'Enter the name, address and phone of each parent or guardian.', children: 'Enter the name and date of birth of each child.', adult: 'Enter the accompanying adult’s name and relationship to the child.', group: 'Enter the name of the group or organization.', trip: 'Enter the destination and the trip dates.', dates: 'The return date is before the departure date.' };
    const pick = (...keys: string[]) => () => errs.filter((e) => keys.includes(e)).map((e) => msg[e]);

    return (
        <WizardShell lang={lang} storageKey="pdfca.letters.travel" onReset={reset} steps={[
            {
                id: 'letter', title: fr ? 'La lettre' : 'The letter',
                render: () => (<>
                    <div className="rounded-md bg-pack-paper p-4 text-[1rem]">
                        <p>{fr
                            ? 'Une lettre de consentement n’est pas exigée par la loi canadienne, mais le gouvernement du Canada la recommande, et des agents frontaliers ou des transporteurs peuvent la demander. Le gouvernement offre aussi un modèle gratuit à remplir à la main : '
                            : 'A consent letter is not required by Canadian law, but the Government of Canada recommends one, and border officers or airlines may ask for it. The government also offers a free template you fill in by hand: '}
                            <a className="inline-flex items-center gap-1 font-bold text-pack-teal underline" href={GC_TEMPLATE[lang]} target="_blank" rel="noopener noreferrer">{fr ? 'voyage.gc.ca' : 'travel.gc.ca'}<ExternalLink aria-hidden className="h-4 w-4" /></a>.
                            {fr ? ' Cet outil rédige la lettre à partir de vos réponses, en français, en anglais ou dans les deux langues.' : ' This tool writes the letter from your answers, in English, French or both.'}</p>
                    </div>
                    <Choice legend={fr ? 'Langue de la lettre' : 'Language of the letter'} value={s.lang} onChange={(l) => up({ lang: l })}
                        hint={fr ? 'Les deux langues : utile si vous voyagez dans un pays francophone ou si vous ne savez pas qui la lira.' : 'Both: handy if you travel to a French-speaking country or don’t know who will read it.'}
                        options={[{ value: 'en', label: 'English' }, { value: 'fr', label: 'Français' }, { value: 'both', label: fr ? 'Les deux (anglais puis français)' : 'Both (English, then French)' }]} />
                    <DateField label={fr ? 'Date de la lettre' : 'Date of the letter'} value={s.date} onChange={(date) => up({ date })} />
                </>),
            },
            {
                id: 'parents', title: fr ? 'Parents ou tuteurs' : 'Parents or guardians', errors: pick('parents'),
                render: () => (<>
                    <p className="max-w-[62ch]">{fr
                        ? 'Inscrivez chaque parent ou tuteur qui consent, surtout celui ou ceux qui ne voyagent pas. L’ASFC indique que la lettre doit contenir le nom complet, l’adresse et le téléphone de chacun.'
                        : 'List each parent or guardian who consents, especially any who are not travelling. CBSA says the letter must include each one’s full name, address and phone number.'}</p>
                    {s.parents.map((p, i) => (
                        <div key={i} className="grid gap-3 rounded-lg border border-pack-rule bg-white p-4">
                            <PersonFields lang={lang} legend={fr ? `Personne ${i + 1}` : `Person ${i + 1}`} value={p} onChange={(v) => up({ parents: s.parents.map((x, n) => (n === i ? { ...x, ...v } : x)) })} />
                            <Choice inline legend={fr ? 'Rôle' : 'Role'} value={p.role} onChange={(role) => up({ parents: s.parents.map((x, n) => (n === i ? { ...x, role } : x)) })}
                                options={[{ value: 'parent', label: fr ? 'Parent' : 'Parent' }, { value: 'guardian', label: fr ? 'Tuteur ou personne ayant les responsabilités décisionnelles' : 'Guardian or person with decision-making responsibility' }]} />
                            {s.parents.length > 1 && <Remove label={fr ? `Retirer la personne ${i + 1}` : `Remove person ${i + 1}`} onClick={() => up({ parents: s.parents.filter((_, n) => n !== i) })} />}
                        </div>
                    ))}
                    {s.parents.length < MAX && <Add label={fr ? 'Ajouter un parent ou tuteur' : 'Add a parent or guardian'} onClick={() => up({ parents: [...s.parents, parent()] })} />}
                </>),
            },
            {
                id: 'children', title: fr ? 'Enfants' : 'Children', errors: pick('children'),
                render: () => (<>
                    {s.children.map((c, i) => {
                        const set = (k: keyof Child) => (v: string) => up({ children: s.children.map((x, n) => (n === i ? { ...x, [k]: v } : x)) });
                        return (
                            <fieldset key={i} className="grid gap-3 rounded-lg border border-pack-rule bg-white p-4 sm:grid-cols-2">
                                <legend className="px-1 text-[1.15rem] font-bold">{fr ? `Enfant ${i + 1}` : `Child ${i + 1}`}</legend>
                                <Text label={fr ? 'Nom complet (comme sur le passeport)' : 'Full name (as on the passport)'} value={c.name} onChange={set('name')} required />
                                <DateField label={fr ? 'Date de naissance' : 'Date of birth'} value={c.dob} onChange={set('dob')} required />
                                <Text label={fr ? 'No de passeport (facultatif)' : 'Passport number (optional)'} value={c.passport} onChange={set('passport')} />
                                <Text label={fr ? 'Pays de délivrance (facultatif)' : 'Issuing country (optional)'} value={c.country} onChange={set('country')} />
                                {s.children.length > 1 && <div className="sm:col-span-2"><Remove label={fr ? `Retirer l’enfant ${i + 1}` : `Remove child ${i + 1}`} onClick={() => up({ children: s.children.filter((_, n) => n !== i) })} /></div>}
                            </fieldset>
                        );
                    })}
                    {s.children.length < MAX_KIDS && <Add label={fr ? 'Ajouter un enfant' : 'Add a child'} onClick={() => up({ children: [...s.children, child()] })} />}
                </>),
            },
            {
                id: 'trip', title: fr ? 'Le voyage' : 'The trip', errors: pick('trip', 'dates', 'adult', 'group'),
                render: () => (<>
                    <Text label={fr ? 'Destination(s)' : 'Destination(s)'} hint={fr ? 'Pays et villes. Ex. : Paris et Lyon, France' : 'Countries and cities. E.g. Orlando, Florida, United States'} value={s.destinations} onChange={(destinations) => up({ destinations })} required />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <DateField label={fr ? 'Départ' : 'Departure'} value={s.depart} onChange={(depart) => up({ depart })} required />
                        <DateField label={fr ? 'Retour' : 'Return'} value={s.return} onChange={(r) => up({ return: r })} required />
                    </div>
                    <Choice legend={fr ? `${kids ? 'Les enfants voyagent' : 'L’enfant voyage'}` : `The ${kids ? 'children travel' : 'child travels'}`} value={s.mode} onChange={(mode) => up({ mode })}
                        options={[
                            { value: 'adult', label: fr ? 'Avec un adulte (un parent, un membre de la famille, un ami)' : 'With an adult (one parent, a relative, a friend)' },
                            { value: 'group', label: fr ? 'Avec un groupe (école, équipe, organisme)' : 'With a group (school, team, organization)' },
                            { value: 'alone', label: fr ? 'Seul(s)' : 'Alone' },
                        ]} />
                    {s.mode === 'adult' && (
                        <div className="grid gap-3 rounded-lg border border-pack-rule bg-white p-4">
                            <PersonFields lang={lang} legend={fr ? 'Adulte accompagnateur' : 'Accompanying adult'} value={s.adult} onChange={(v) => up({ adult: { ...s.adult, ...v } })} />
                            <div className="grid gap-3 sm:grid-cols-2">
                                <Text label={fr ? 'Lien avec l’enfant' : 'Relationship to the child'} hint={fr ? 'Ex. : mère, grand-père, tante, ami de la famille' : 'E.g. mother, grandfather, aunt, family friend'} value={s.adult.relationship} onChange={(relationship) => up({ adult: { ...s.adult, relationship } })} required />
                                <Text label={fr ? 'No de passeport (facultatif)' : 'Passport number (optional)'} value={s.adult.passport} onChange={(passport) => up({ adult: { ...s.adult, passport } })} />
                            </div>
                        </div>
                    )}
                    {s.mode === 'group' && (
                        <fieldset className="grid gap-3 rounded-lg border border-pack-rule bg-white p-4 sm:grid-cols-3">
                            <legend className="px-1 text-[1.15rem] font-bold">{fr ? 'Groupe' : 'Group'}</legend>
                            <Text label={fr ? 'Nom du groupe ou de l’organisme' : 'Group or organization'} value={s.group.name} onChange={(name) => up({ group: { ...s.group, name } })} required />
                            <Text label={fr ? 'Responsable' : 'Person in charge'} value={s.group.contact} onChange={(contact) => up({ group: { ...s.group, contact } })} />
                            <Text label={fr ? 'Téléphone' : 'Phone'} type="tel" value={s.group.phone} onChange={(phone) => up({ group: { ...s.group, phone } })} />
                        </fieldset>
                    )}
                    {s.mode === 'alone' && <p className="rounded-md bg-pack-amberWash p-3 text-pack-amber">{fr ? 'Les transporteurs ont leurs propres règles et formulaires pour les mineurs non accompagnés. Vérifiez auprès de la compagnie aérienne.' : 'Airlines have their own rules and forms for unaccompanied minors. Check with the airline.'}</p>}
                    {s.mode !== 'alone' && <Check label={fr ? 'Autoriser l’accompagnateur à consentir à des soins médicaux urgents si vous ne pouvez pas être joint' : 'Allow the accompanying adult to consent to emergency medical care if you cannot be reached'} checked={s.medical} onChange={(medical) => up({ medical })} />}
                    <Text multiline label={fr ? 'Autre précision (facultatif)' : 'Anything else (optional)'} hint={fr ? 'Ex. : vol AC 870 du 10 mars; l’enfant voyage avec son passeport canadien.' : 'E.g. flight AC 870 on March 10; the child travels on a Canadian passport.'} value={s.notes} onChange={(notes) => up({ notes })} maxLength={800} />
                </>),
            },
            {
                id: 'preview', title: fr ? 'Aperçu et téléchargement' : 'Preview and download',
                render: () => errs.length
                    ? <p className="rounded-md bg-pack-amberWash p-3 text-pack-amber">{fr ? 'Il manque des réponses aux étapes précédentes.' : 'Some answers are missing in the earlier steps.'}</p>
                    : <LetterPreview lang={lang} scope="letters:travel" blocks={blocks} title={s.lang === 'fr' ? 'Lettre de consentement' : 'Consent letter'}
                        fileBase={s.lang === 'fr' ? 'lettre-consentement-voyage' : 'travel-consent-letter'} choices={choices} returnPath={returnPath}
                        after={<NextSteps lang={lang} items={fr
                            ? ['Imprimez la lettre. Chaque parent ou tuteur la signe, de préférence devant un témoin.', 'Le gouvernement recommande de la faire signer par un notaire ou un commissaire, surtout pour un long voyage.', 'L’adulte accompagnateur garde l’original et une copie des pièces d’identité de l’enfant pendant tout le voyage.', 'Vérifiez les exigences d’entrée du pays de destination sur voyage.gc.ca.']
                            : ['Print the letter. Each parent or guardian signs it, ideally in front of a witness.', 'The government recommends having it signed by a notary or commissioner, especially for a long trip.', 'The accompanying adult keeps the original and copies of the child’s ID for the whole trip.', 'Check the destination country’s entry requirements on travel.gc.ca.']} />} />,
            },
        ]} />
    );
}
