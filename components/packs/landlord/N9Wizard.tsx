'use client';
import React, { useCallback, useMemo } from 'react';
import { n9, isIso, isPeriodEnd, type Iso } from '@/lib/landlord/dates';
import { n9Values, type N9Data, type Address, type Signer } from '@/lib/landlord/forms';
import { formCopy } from '@/lib/landlord/copy';
import type { Lang } from '@/lib/packs/routes';
import type { CheckoutChoice } from '@/components/packs/CheckoutBox';
import { Text, DateField, Choice, Check, AddressFields, SignerFields, emptyAddress, emptySigner, addressLine } from './Fields';
import { WizardShell, useStored, useOfficialPdf, OfficialPdfStep, PreviewStep, ServiceFields, serviceErrors, emptyService, Ledger, fmtDay, serviceLabel, type ServiceState, type LedgerRow } from './Wizard';
import { PeriodFields, emptyPeriod, toPeriod, type PeriodState } from './PeriodFields';

interface State {
    case: 'standard' | 'after-n12-n13' | ''; period: PeriodState; fixed: boolean; fixedEnd: Iso | ''; service: ServiceState; termination: Iso | '';
    landlords: string; tenants: string; address: Address; signer: Signer;
}
const init = (): State => ({ case: 'standard', period: emptyPeriod(), fixed: false, fixedEnd: '', service: emptyService(), termination: '', landlords: '', tenants: '', address: emptyAddress(), signer: emptySigner() });

export function N9Wizard({ lang, choices, monthlyEnabled, returnPath }: { lang: Lang; choices: CheckoutChoice[]; monthlyEnabled: boolean; returnPath: string }) {
    const fr = lang === 'fr';
    const copy = formCopy('n9', lang);
    const initial = useCallback(init, []);
    const [s, setS, reset] = useStored<State>('pdfca.landlord.n9.v1', initial);
    const [pdf, setPdf] = useOfficialPdf('n9');
    const up = (p: Partial<State>) => setS((o) => ({ ...o, ...p }));
    const period = toPeriod(s.period);
    const fixedEnd = s.fixed && s.fixedEnd && isIso(s.fixedEnd) ? s.fixedEnd : undefined;
    const special = s.case === 'after-n12-n13';

    const calc = useMemo(() => (period && s.service.sent && isIso(s.service.sent) && s.service.how
        ? n9({ sent: s.service.sent, how: s.service.how, late: s.service.late, period, fixedEnd: special ? undefined : fixedEnd, case: special ? 'after-n12-n13' : 'standard' }) : null), [period, s.service, fixedEnd, special]);
    const chosen = s.termination && isIso(s.termination) ? s.termination : undefined;
    const termination = calc ? (chosen && chosen >= calc.earliest ? chosen : calc.earliest) : '';
    const badChosen = !!(chosen && period && calc && (chosen < calc.earliest || (!special && !isPeriodEnd(chosen, period) && chosen !== fixedEnd)));

    const data: N9Data | null = termination ? { landlords: s.landlords, tenants: s.tenants, address: addressLine(s.address, lang), termination: termination as Iso, signer: s.signer } : null;

    const ledger: LedgerRow[] = calc ? [
        { label: fr ? 'Avis réputé remis' : 'Notice counts as given', value: fmtDay(calc.given, lang), note: calc.given !== s.service.sent ? (fr ? `Remis le ${fmtDay(s.service.sent as Iso, lang)} ${serviceLabel(s.service.how, lang)}` : `Sent ${fmtDay(s.service.sent as Iso, lang)} ${serviceLabel(s.service.how, lang)}`) : undefined },
        { label: fr ? 'Préavis minimal' : 'Minimum notice', value: calc.rule === 'n9-10' ? (fr ? '10 jours, n’importe quel jour' : '10 days, any day') : calc.rule === 'n9-28' ? (fr ? '28 jours, puis fin de période' : '28 days, then end of a period') : (fr ? '60 jours, puis fin de période' : '60 days, then end of a period') },
        ...(calc.febMarRule ? [{ label: fr ? 'Règle spéciale' : 'Special rule', value: fr ? 'Février ou mars' : 'February or March', note: fr ? 'Fin février si remis au plus tard le 1er janvier; fin mars si remis au plus tard le 1er février.' : 'End of February if given by January 1; end of March if given by February 1.', tone: 'ok' as const }] : []),
        { label: fr ? 'Date de résiliation la plus proche' : 'Earliest termination date', value: fmtDay(calc.earliest, lang), strong: true },
        ...(termination !== calc.earliest ? [{ label: fr ? 'Date choisie' : 'Date chosen', value: fmtDay(termination as Iso, lang) }] : []),
    ] : [];

    const steps = [
        {
            id: 'dates', title: fr ? 'Votre situation et les dates' : 'Your situation and dates',
            render: () => (<>
                <Choice legend={fr ? 'Votre situation' : 'Your situation'} value={s.case} onChange={(c) => up({ case: c })} options={[
                    { value: 'standard', label: fr ? 'Je déménage (cas habituel)' : 'I am moving out (the usual case)' },
                    { value: 'after-n12-n13', label: fr ? 'Mon locateur m’a remis un N12 ou un N13' : 'My landlord gave me an N12 or N13', hint: fr ? '10 jours de préavis suffisent, n’importe quel jour.' : '10 days’ notice is enough, on any day.' },
                ]} hint={fr ? 'Cessions refusées et maisons de soins : règles différentes; voir la page 2 du N9.' : 'Refused assignment and care homes have different rules; see page 2 of the N9.'} />
                <PeriodFields lang={lang} value={s.period} onChange={(period) => up({ period })} />
                {!special && <Check label={fr ? 'Bail à durée fixe encore en cours' : 'Fixed-term lease still running'} hint={fr ? 'Si votre bail est terminé, la location continue au mois.' : 'If your lease has ended, the tenancy continues month to month.'} checked={s.fixed} onChange={(fixed) => up({ fixed })} />}
                {!special && s.fixed && <DateField label={fr ? 'Dernier jour du bail' : 'Last day of the lease'} value={s.fixedEnd} onChange={(v) => up({ fixedEnd: v as Iso })} />}
                <ServiceFields lang={lang} giver="tenant" value={s.service} onChange={(service) => up({ service })} />
                {calc && (
                    <DateField label={fr ? 'Dernier jour de votre location (date de résiliation)' : 'Last day of your tenancy (termination date)'} hint={fr ? `Au plus tôt le ${fmtDay(calc.earliest, lang)}.` : `No earlier than ${fmtDay(calc.earliest, lang)}.`}
                        value={termination} onChange={(v) => up({ termination: v as Iso })} error={badChosen ? (fr ? 'Cette date n’est pas valide (trop tôt ou pas un dernier jour de période).' : 'This date is not valid (too early, or not the last day of a period).') : null} />
                )}
            </>),
            errors: () => [
                ...(!period ? [fr ? 'Indiquez quand le loyer est dû.' : 'Say when rent is due.'] : []),
                ...(!special && s.fixed && !fixedEnd ? [fr ? 'Indiquez la fin du bail.' : 'Enter the end of the lease.'] : []),
                ...serviceErrors(s.service, lang),
                ...(badChosen ? [fr ? 'Corrigez la date de résiliation.' : 'Fix the termination date.'] : []),
            ],
        },
        {
            id: 'people', title: fr ? 'Parties et logement' : 'People and unit',
            render: () => (<>
                <Text multiline label={fr ? 'Locateur(s) (destinataire)' : 'Landlord(s) (to)'} value={s.landlords} onChange={(v) => up({ landlords: v })} />
                <Text multiline label={fr ? 'Locataire(s) (expéditeur)' : 'Tenant(s) (from)'} hint={fr ? 'Tous les locataires.' : 'All tenants.'} value={s.tenants} onChange={(v) => up({ tenants: v })} />
                <AddressFields lang={lang} legend={fr ? 'Adresse du logement locatif' : 'Address of the rental unit'} value={s.address} onChange={(address) => up({ address })} />
                <SignerFields lang={lang} who="tenant" value={s.signer} onChange={(signer) => up({ signer })} />
            </>),
            errors: () => [
                ...(!s.landlords.trim() ? [fr ? 'Nommez le locateur.' : 'Name the landlord.'] : []),
                ...(!s.tenants.trim() ? [fr ? 'Nommez les locataires.' : 'Name the tenants.'] : []),
                ...(!s.address.number || !s.address.street || !s.address.city ? [fr ? 'Complétez l’adresse.' : 'Complete the address.'] : []),
                ...(!s.signer.first || !s.signer.last ? [fr ? 'Nom de la personne qui signe.' : 'Name of the person signing.'] : []),
            ],
        },
        {
            id: 'pdf', title: fr ? 'Votre formulaire officiel' : 'Your official form',
            render: () => <OfficialPdfStep lang={lang} form="n9" officialName={copy.officialName} fileHint={copy.fileHint} pdf={pdf} onPdf={setPdf} />,
            errors: () => (pdf ? [] : [fr ? 'Choisissez le PDF officiel.' : 'Choose the official PDF.']),
        },
        {
            id: 'preview', title: fr ? 'Aperçu et téléchargement' : 'Preview and download',
            render: () => data && (
                <PreviewStep lang={lang} form="n9" pdf={pdf} values={n9Values(data)} choices={choices} monthlyEnabled={monthlyEnabled} returnPath={returnPath} fileName={`N9-${termination}.pdf`}
                    summary={[
                        { label: fr ? 'Locateur(s)' : 'Landlord(s)', value: s.landlords }, { label: fr ? 'Adresse' : 'Address', value: data.address },
                        { label: fr ? 'Date de résiliation' : 'Termination date', value: fmtDay(termination as Iso, lang) },
                    ]}
                    after={
                        <ol className="ml-5 list-decimal space-y-1">
                            <li>{fr ? 'Signez, datez et gardez une copie.' : 'Sign, date and keep a copy.'}</li>
                            <li>{fr ? `Remettez-le le ${fmtDay(s.service.sent as Iso, lang)} ${serviceLabel(s.service.how, lang)}.` : `Give it on ${fmtDay(s.service.sent as Iso, lang)} ${serviceLabel(s.service.how, lang)}.`}</li>
                            <li>{fr ? 'Quittez le logement et retirez vos biens au plus tard à la date de résiliation; les biens laissés peuvent être jetés.' : 'Move out and remove your belongings by the termination date; anything left behind can be disposed of.'}</li>
                        </ol>
                    } />
            ),
        },
    ];

    return <WizardShell lang={lang} steps={steps} onReset={() => { reset(); setPdf(null); }} storageKey="pdfca.landlord.n9" aside={ledger.length ? <Ledger caption={fr ? 'Comment la date est calculée' : 'How the date is worked out'} rows={ledger} /> : <p className="text-[0.95rem] text-pack-muted">{fr ? 'Le calcul des dates s’affiche ici.' : 'The date calculation appears here.'}</p>} />;
}
