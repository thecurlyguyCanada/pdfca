'use client';
import React, { useCallback, useMemo } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { buildStatdec, statdecErrors, type StatdecData } from '@/lib/letters/statdec';
import type { Prov } from '@/lib/letters/model';
import type { Lang } from '@/lib/packs/routes';
import type { CheckoutChoice } from '@/components/packs/CheckoutBox';
import { Text, Choice } from '../landlord/Fields';
import { WizardShell, useStored } from '../landlord/Wizard';
import { ProvSelect, NextSteps } from './LetterFields';
import { LetterPreview } from './LetterPreview';

type State = Omit<StatdecData, 'lang'> & { doc: 'en' | 'fr' };
const MAX_FACTS = 15;

export function StatdecWizard({ lang, choices, returnPath }: { lang: Lang; choices: CheckoutChoice[]; returnPath: string }) {
    const fr = lang === 'fr';
    const initial = useCallback((): State => ({ doc: lang, name: '', city: '', prov: 'ON', matter: '', facts: [''], juratCity: '', juratProv: '' }), [lang]);
    const [s, setS, reset] = useStored<State>('pdfca.letters.statdec.v1', initial);
    const up = (p: Partial<State>) => setS((o) => ({ ...o, ...p }));
    const data: StatdecData = { ...s, lang: s.doc };
    const errs = statdecErrors(data);
    const blocks = useMemo(() => buildStatdec(data), [JSON.stringify(data)]); // eslint-disable-line react-hooks/exhaustive-deps
    const setFact = (i: number, v: string) => up({ facts: s.facts.map((f, n) => (n === i ? v : f)) });

    return (
        <WizardShell lang={lang} storageKey="pdfca.letters.statdec" onReset={reset} steps={[
            {
                id: 'you', title: fr ? 'Vous' : 'About you',
                errors: () => [
                    ...(errs.includes('name') ? [fr ? 'Indiquez votre nom complet.' : 'Enter your full name.'] : []),
                    ...(errs.includes('city') ? [fr ? 'Indiquez votre ville.' : 'Enter your city or town.'] : []),
                ],
                render: () => (<>
                    <Choice inline legend={fr ? 'Langue de la déclaration' : 'Language of the declaration'} value={s.doc} onChange={(doc) => up({ doc })}
                        options={[{ value: 'en', label: 'English' }, { value: 'fr', label: 'Français' }]}
                        hint={fr ? 'Choisissez la langue que l’organisme qui la demande acceptera.' : 'Pick the language the organization asking for it will accept.'} />
                    <Text label={fr ? 'Votre nom complet' : 'Your full name'} hint={fr ? 'Tel qu’il figure sur la pièce d’identité que vous montrerez.' : 'As it appears on the ID you will show.'} value={s.name} onChange={(name) => up({ name })} autoComplete="name" required />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Text label={fr ? 'Ville où vous habitez' : 'City or town where you live'} value={s.city} onChange={(city) => up({ city })} autoComplete="address-level2" required />
                        <ProvSelect lang={lang} label={fr ? 'Province ou territoire' : 'Province or territory'} value={s.prov} onChange={(prov) => up({ prov: prov as Prov })} />
                    </div>
                </>),
            },
            {
                id: 'facts', title: fr ? 'Ce que vous déclarez' : 'What you are declaring',
                errors: () => (errs.includes('facts') ? [fr ? 'Écrivez au moins un fait.' : 'Write at least one fact.'] : []),
                render: () => (<>
                    <div className="rounded-md bg-pack-paper p-4 text-[1rem]">
                        <p className="font-bold">{fr ? 'Avant de commencer' : 'Before you start'}</p>
                        <ul className="mt-1 ml-5 list-disc space-y-1">
                            <li>{fr ? 'Si l’organisme qui la demande a son propre formulaire (par exemple l’IMM 5409 d’IRCC pour l’union de fait), utilisez le sien.' : 'If the organization asking has its own form (for example IRCC’s IMM 5409 for a common-law union), use theirs.'}</li>
                            <li>{fr ? 'Un fait par paragraphe, que vous connaissez personnellement. Soyez précis : dates, lieux, montants.' : 'One fact per paragraph, things you know yourself. Be specific: dates, places, amounts.'}</li>
                            <li>{fr ? 'Faire sciemment une fausse déclaration solennelle est une infraction criminelle.' : 'Knowingly making a false solemn declaration is a criminal offence.'}</li>
                        </ul>
                    </div>
                    <Text label={fr ? 'Objet (facultatif)' : 'Subject (optional)'} hint={fr ? 'S’imprime « DANS L’AFFAIRE DE … ». Ex. : la succession de Jean Tremblay' : 'Prints as “IN THE MATTER OF …”. E.g. the estate of John Smith, or my application for a replacement passport'} value={s.matter} onChange={(matter) => up({ matter })} maxLength={240} />
                    <ol className="grid gap-4">
                        {s.facts.map((f, i) => (
                            <li key={i} className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
                                <Text multiline label={fr ? `Fait ${i + 1}` : `Fact ${i + 1}`} value={f} onChange={(v) => setFact(i, v)} maxLength={1500}
                                    hint={i === 0 ? (fr ? 'Ex. : J’ai perdu mon permis de conduire vers le 3 mai 2026, à Ottawa. Je ne l’ai pas retrouvé.' : 'E.g. I lost my driver’s licence on or about May 3, 2026 in Ottawa. I have not found it.') : undefined} />
                                {s.facts.length > 1 && (
                                    <button type="button" className="pack-btn-quiet inline-flex items-center gap-1 justify-self-start" onClick={() => up({ facts: s.facts.filter((_, n) => n !== i) })}>
                                        <Trash2 aria-hidden className="h-4 w-4" />{fr ? `Retirer le fait ${i + 1}` : `Remove fact ${i + 1}`}
                                    </button>
                                )}
                            </li>
                        ))}
                    </ol>
                    {s.facts.length < MAX_FACTS && <button type="button" className="pack-btn-quiet inline-flex items-center gap-1 justify-self-start" onClick={() => up({ facts: [...s.facts, ''] })}><Plus aria-hidden className="h-4 w-4" />{fr ? 'Ajouter un fait' : 'Add a fact'}</button>}
                </>),
            },
            {
                id: 'where', title: fr ? 'Où vous la ferez' : 'Where you will declare it',
                render: () => (<>
                    <p className="max-w-[62ch]">{fr
                        ? 'Vous signez devant une personne autorisée : commissaire aux affidavits, notaire, avocat ou autre personne que la loi désigne. Vous pouvez inscrire le lieu à l’avance, ou le laisser en blanc pour qu’il soit écrit à la main.'
                        : 'You sign in front of an authorized person: a commissioner for taking affidavits, a notary public, a lawyer or another person the law names. You can fill in the place now, or leave it blank to be written by hand.'}</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Text label={fr ? 'Ville (facultatif)' : 'City or town (optional)'} value={s.juratCity} onChange={(juratCity) => up({ juratCity })} />
                        <ProvSelect lang={lang} blank label={fr ? 'Province ou territoire (facultatif)' : 'Province or territory (optional)'} value={s.juratProv} onChange={(juratProv) => up({ juratProv: juratProv as Prov | '' })} />
                    </div>
                    <p className="text-[0.95rem] text-pack-muted">{fr ? 'La date reste toujours en blanc : elle est écrite le jour de la signature.' : 'The date is always left blank: it is written on the day you sign.'}</p>
                </>),
            },
            {
                id: 'preview', title: fr ? 'Aperçu et téléchargement' : 'Preview and download',
                errors: () => [],
                render: () => errs.length
                    ? <p className="rounded-md bg-pack-amberWash p-3 text-pack-amber">{fr ? 'Il manque des réponses aux étapes précédentes.' : 'Some answers are missing in the earlier steps.'}</p>
                    : <LetterPreview lang={lang} scope="letters:statdec" blocks={blocks} title={s.doc === 'fr' ? 'Déclaration solennelle' : 'Statutory declaration'}
                        fileBase={s.doc === 'fr' ? 'declaration-solennelle' : 'statutory-declaration'} choices={choices} returnPath={returnPath}
                        after={<NextSteps lang={lang} items={fr
                            ? ['Imprimez-la, sans la signer.', 'Apportez une pièce d’identité avec photo chez un commissaire aux affidavits, un notaire ou un avocat. Appelez d’abord : les frais et les exigences varient.', 'Signez devant cette personne, qui remplit la date et signe à son tour.']
                            : ['Print it, without signing.', 'Bring photo ID to a commissioner for taking affidavits, a notary public or a lawyer. Call first: fees and requirements vary.', 'Sign in front of that person, who fills in the date and signs too.']} />} />,
            },
        ]} />
    );
}
