'use client';
import React, { useCallback, useMemo } from 'react';
import { n4, periodsFrom, cents, money, isIso, type Iso, type Period } from '@/lib/landlord/dates';
import { n4Values, n4Total, type N4Data, type Address, type Signer } from '@/lib/landlord/forms';
import { formCopy } from '@/lib/landlord/copy';
import type { Lang } from '@/lib/packs/routes';
import type { CheckoutChoice } from '@/components/packs/CheckoutBox';
import { Text, DateField, Money, AddressFields, SignerFields, emptyAddress, emptySigner } from './Fields';
import { WizardShell, useStored, useOfficialPdf, OfficialPdfStep, PreviewStep, ServiceFields, serviceErrors, emptyService, Ledger, fmtDay, fmtMoney, serviceLabel, type ServiceState, type LedgerRow } from './Wizard';
import { PeriodFields, emptyPeriod, toPeriod, type PeriodState } from './PeriodFields';

interface Row { from: Iso | ''; to: Iso | ''; charged: string; paid: string }
interface State {
    due: Iso | ''; rent: string; period: PeriodState; service: ServiceState; termination: Iso | '';
    rows: Row[]; tenants: string; landlords: string; address: Address; signer: Signer;
}
const init = (): State => ({ due: '', rent: '', period: emptyPeriod(), service: emptyService(), termination: '', rows: [], tenants: '', landlords: '', address: emptyAddress(), signer: emptySigner() });

export function N4Wizard({ lang, choices, monthlyEnabled, returnPath }: { lang: Lang; choices: CheckoutChoice[]; monthlyEnabled: boolean; returnPath: string }) {
    const fr = lang === 'fr';
    const copy = formCopy('n4', lang);
    const initial = useCallback(init, []);
    const [s, setS, reset] = useStored<State>('pdfca.landlord.n4.v1', initial);
    const [pdf, setPdf] = useOfficialPdf('n4');
    const up = (p: Partial<State>) => setS((o) => ({ ...o, ...p }));
    const period: Period | null = toPeriod(s.period);

    const calc = useMemo(() => (s.due && isIso(s.due) && s.service.sent && isIso(s.service.sent) && s.service.how ? n4({ due: s.due, sent: s.service.sent, how: s.service.how, late: s.service.late }) : null), [s.due, s.service]);
    const termination = s.termination && calc && s.termination >= calc.earliest ? s.termination : calc?.earliest ?? '';
    const rows = s.rows.map((r) => ({ from: r.from as Iso, to: r.to as Iso, charged: cents(r.charged) ?? 0, paid: cents(r.paid) ?? 0 }));
    const total = n4Total(rows);

    const buildRows = () => {
        if (!period || !s.due || !isIso(s.due)) return;
        const rent = s.rent;
        const ps = periodsFrom(s.due, period, 1);
        up({ rows: ps.map((p) => ({ from: p.from, to: p.to, charged: rent, paid: '0' })) });
    };

    const data: N4Data | null = termination ? { tenants: s.tenants, landlords: s.landlords, address: s.address, termination: termination as Iso, rows, signer: s.signer } : null;

    const ledger: LedgerRow[] = calc ? [
        { label: fr ? 'Loyer impayé, dû le' : 'Unpaid rent was due', value: fmtDay(s.due as Iso, lang) },
        { label: fr ? 'Remise au plus tôt' : 'Earliest day to give it', value: fmtDay(calc.earliestSend, lang), tone: calc.errors.length ? 'warn' : undefined },
        { label: fr ? 'Avis réputé remis' : 'Notice counts as given', value: fmtDay(calc.given, lang), note: calc.given !== s.service.sent ? (fr ? `Remis le ${fmtDay(s.service.sent as Iso, lang)}, plus le délai de livraison` : `Sent ${fmtDay(s.service.sent as Iso, lang)}, plus delivery time`) : undefined },
        { label: fr ? 'Préavis minimal' : 'Minimum notice', value: fr ? '7 jours, sans compter le jour de remise' : '7 days, not counting the day given' },
        { label: fr ? 'Date de résiliation la plus proche' : 'Earliest termination date', value: fmtDay(calc.earliest, lang), strong: true },
        ...(total ? [{ label: fr ? 'Total à inscrire' : 'Total to write', value: fmtMoney(total, lang) }] : []),
    ] : [];

    const steps = [
        {
            id: 'dates', title: fr ? 'Loyer et dates' : 'Rent and dates',
            render: () => (<>
                <div className="grid gap-4 sm:grid-cols-2">
                    <DateField label={fr ? 'Date d’échéance du loyer impayé' : 'Date the unpaid rent was due'} hint={fr ? 'La première échéance non payée en entier.' : 'The first due date not paid in full.'} value={s.due} onChange={(v) => up({ due: v as Iso })} />
                    <Money label={fr ? 'Loyer par période' : 'Rent per period'} value={s.rent} onChange={(v) => up({ rent: v })} error={s.rent && cents(s.rent) === null ? (fr ? 'Montant invalide' : 'Not a valid amount') : null} />
                </div>
                <PeriodFields lang={lang} value={s.period} onChange={(period) => up({ period })} />
                <ServiceFields lang={lang} giver="landlord" value={s.service} onChange={(service) => up({ service })} />
                {calc && (
                    <DateField label={fr ? 'Date de résiliation à inscrire' : 'Termination date to write'} hint={fr ? `Au plus tôt le ${fmtDay(calc.earliest, lang)}. Une date plus tardive est aussi valide.` : `No earlier than ${fmtDay(calc.earliest, lang)}. A later date is also valid.`}
                        value={termination} onChange={(v) => up({ termination: v as Iso })} error={s.termination && s.termination < calc.earliest ? (fr ? 'Trop tôt : l’avis serait nul.' : 'Too early: the notice would be void.') : null} />
                )}
            </>),
            errors: () => [
                ...(!s.due ? [fr ? 'Indiquez la date d’échéance.' : 'Enter the due date.'] : []),
                ...(!period ? [fr ? 'Indiquez quand le loyer est dû.' : 'Say when rent is due.'] : []),
                ...(cents(s.rent) === null ? [fr ? 'Indiquez le loyer.' : 'Enter the rent.'] : []),
                ...serviceErrors(s.service, lang),
                ...(calc?.errors.includes('n4-too-early') ? [fr ? `Trop tôt : remettez l’avis au plus tôt le ${fmtDay(calc.earliestSend, lang)}.` : `Too early: give the notice no earlier than ${fmtDay(calc.earliestSend, lang)}.`] : []),
            ],
        },
        {
            id: 'rent', title: fr ? 'Loyer dû' : 'Rent owing',
            render: () => (<>
                <p>{fr ? 'Inscrivez seulement le loyer : pas de frais de retard, de frais pour chèque sans provision, de dommages ni de services publics non compris dans le loyer. Le formulaire a 3 lignes.' : 'Enter rent only: no late fees, NSF charges, damage, or utilities that are not part of the rent. The form has 3 rows.'}</p>
                {s.rows.length === 0 && <button type="button" className="pack-btn-quiet justify-self-start" onClick={buildRows}>{fr ? 'Commencer avec la période impayée' : 'Start with the unpaid period'}</button>}
                {s.rows.map((r, i) => (
                    <fieldset key={i} className="grid gap-3 rounded-md border border-pack-rule bg-white p-3 sm:grid-cols-4">
                        <legend className="px-1 font-bold">{fr ? `Période ${i + 1}` : `Period ${i + 1}`}</legend>
                        <DateField label={fr ? 'Du' : 'From'} value={r.from} onChange={(v) => up({ rows: s.rows.map((x, j) => (j === i ? { ...x, from: v as Iso } : x)) })} />
                        <DateField label={fr ? 'Au' : 'To'} value={r.to} onChange={(v) => up({ rows: s.rows.map((x, j) => (j === i ? { ...x, to: v as Iso } : x)) })} />
                        <Money label={fr ? 'Loyer exigé' : 'Rent charged'} value={r.charged} onChange={(v) => up({ rows: s.rows.map((x, j) => (j === i ? { ...x, charged: v } : x)) })} />
                        <Money label={fr ? 'Loyer payé' : 'Rent paid'} value={r.paid} onChange={(v) => up({ rows: s.rows.map((x, j) => (j === i ? { ...x, paid: v } : x)) })} />
                        <p className="sm:col-span-3 self-center">{fr ? 'Dû pour cette période : ' : 'Owing for this period: '}<strong>{fmtMoney(Math.max(0, (cents(r.charged) ?? 0) - (cents(r.paid) ?? 0)), lang)}</strong></p>
                        <button type="button" className="text-left text-pack-bad underline sm:text-right" onClick={() => up({ rows: s.rows.filter((_, j) => j !== i) })}>{fr ? 'Retirer' : 'Remove'}</button>
                    </fieldset>
                ))}
                {s.rows.length > 0 && s.rows.length < 3 && period && (
                    <button type="button" className="pack-btn-quiet justify-self-start" onClick={() => {
                        const last = s.rows[s.rows.length - 1];
                        const nextFrom = last.to && isIso(last.to) ? periodsFrom(last.to, period, 2)[1] : null;
                        up({ rows: [...s.rows, { from: nextFrom?.from ?? '', to: nextFrom?.to ?? '', charged: s.rent, paid: '0' }] });
                    }}>{fr ? 'Ajouter la période suivante' : 'Add the next period'}</button>
                )}
                {s.rows.length >= 3 && <p className="text-[0.95rem] text-pack-amber">{fr ? 'Le formulaire n’a que 3 lignes. Si plus de périodes sont impayées, demandez conseil à la CLI ou à un juriste sur la façon de les présenter.' : 'The form has only 3 rows. If more periods are unpaid, ask the LTB or a legal professional how to show them.'}</p>}
                <p className="text-[1.1rem]">{fr ? 'Total du loyer dû : ' : 'Total rent owing: '}<strong>{fmtMoney(total, lang)}</strong> <span className="text-pack-muted">({fr ? 'inscrit aux pages 1 et 3' : 'written on pages 1 and 3'})</span></p>
            </>),
            errors: () => [
                ...(s.rows.length === 0 ? [fr ? 'Ajoutez au moins une période.' : 'Add at least one period.'] : []),
                ...(s.rows.some((r) => !r.from || !r.to || cents(r.charged) === null || cents(r.paid) === null) ? [fr ? 'Complétez chaque ligne (dates et montants).' : 'Complete every row (dates and amounts).'] : []),
                ...(s.rows.some((r) => r.from && r.to && r.to < r.from) ? [fr ? 'Une période se termine avant de commencer.' : 'A period ends before it starts.'] : []),
                ...(total <= 0 ? [fr ? 'Le total dû doit être plus que 0 $.' : 'The total owing must be more than $0.'] : []),
            ],
        },
        {
            id: 'people', title: fr ? 'Parties et logement' : 'People and unit',
            render: () => (<>
                <Text multiline label={fr ? 'Locataire(s)' : 'Tenant(s)'} hint={fr ? 'Tous les locataires du logement, un par ligne. Pas les enfants ni les invités.' : 'Every tenant in the unit, one per line. Not children or guests.'} value={s.tenants} onChange={(v) => up({ tenants: v })} />
                <Text multiline label={fr ? 'Locateur(s)' : 'Landlord(s)'} hint={fr ? 'Tous les locateurs.' : 'Every landlord.'} value={s.landlords} onChange={(v) => up({ landlords: v })} />
                <AddressFields lang={lang} legend={fr ? 'Adresse du logement locatif' : 'Address of the rental unit'} value={s.address} onChange={(address) => up({ address })} />
                <SignerFields lang={lang} who="landlord" value={s.signer} onChange={(signer) => up({ signer })} />
            </>),
            errors: () => [
                ...(!s.tenants.trim() ? [fr ? 'Nommez chaque locataire.' : 'Name each tenant.'] : []),
                ...(!s.landlords.trim() ? [fr ? 'Nommez le locateur.' : 'Name the landlord.'] : []),
                ...(!s.address.number || !s.address.street || !s.address.city ? [fr ? 'Complétez l’adresse.' : 'Complete the address.'] : []),
                ...(!s.signer.first || !s.signer.last ? [fr ? 'Nom de la personne qui signe.' : 'Name of the person signing.'] : []),
            ],
        },
        {
            id: 'pdf', title: fr ? 'Votre formulaire officiel' : 'Your official form',
            render: () => <OfficialPdfStep lang={lang} form="n4" officialName={copy.officialName} fileHint={copy.fileHint} pdf={pdf} onPdf={setPdf} />,
            errors: () => (pdf ? [] : [fr ? 'Choisissez le PDF officiel.' : 'Choose the official PDF.']),
        },
        {
            id: 'preview', title: fr ? 'Aperçu et téléchargement' : 'Preview and download',
            render: () => data && (
                <PreviewStep lang={lang} form="n4" pdf={pdf} values={n4Values(data)} choices={choices} monthlyEnabled={monthlyEnabled} returnPath={returnPath}
                    fileName={`N4-${termination}.pdf`}
                    summary={[
                        { label: fr ? 'Locataire(s)' : 'Tenant(s)', value: s.tenants }, { label: fr ? 'Montant dû' : 'Amount owing', value: fmtMoney(total, lang) },
                        { label: fr ? 'Date de résiliation' : 'Termination date', value: fmtDay(termination as Iso, lang) },
                    ]}
                    after={<NextSteps lang={lang} termination={termination as Iso} how={s.service.how} sent={s.service.sent as Iso} />} />
            ),
        },
    ];

    return <WizardShell lang={lang} steps={steps} onReset={() => { reset(); setPdf(null); }} storageKey="pdfca.landlord.n4" aside={ledger.length ? <Ledger caption={fr ? 'Comment la date est calculée' : 'How the date is worked out'} rows={ledger} /> : <p className="text-[0.95rem] text-pack-muted">{fr ? 'Le calcul des dates s’affiche ici dès que vous indiquez l’échéance et la remise.' : 'The date calculation appears here once you enter the due date and how you will give the notice.'}</p>} />;
}

function NextSteps({ lang, termination, how, sent }: { lang: Lang; termination: Iso; how: ServiceState['how']; sent: Iso }) {
    const fr = lang === 'fr';
    return (
        <div>
            <h3 className="text-[1.1rem] font-bold">{fr ? 'Ensuite' : 'Next'}</h3>
            <ol className="ml-5 mt-2 list-decimal space-y-1">
                <li>{fr ? 'Signez et datez le formulaire. Gardez une copie.' : 'Sign and date the form. Keep a copy.'}</li>
                <li>{fr ? `Remettez-le le ${fmtDay(sent, lang)} ${serviceLabel(how, lang)}. Notez comment et quand.` : `Give it on ${fmtDay(sent, lang)} ${serviceLabel(how, lang)}. Write down how and when.`}</li>
                <li>{fr ? 'Si le locataire paie tout le montant dû avant la date de résiliation, l’avis est annulé.' : 'If the tenant pays everything owing by the termination date, the notice is void.'}</li>
                <li>{fr ? `Sinon, vous pouvez déposer une requête L1 à la CLI au plus tôt le lendemain du ${fmtDay(termination, lang)}.` : `Otherwise you can file an L1 application with the LTB starting the day after ${fmtDay(termination, lang)}.`}</li>
            </ol>
        </div>
    );
}
