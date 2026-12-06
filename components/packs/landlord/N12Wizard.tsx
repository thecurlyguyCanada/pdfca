'use client';
import React, { useCallback, useMemo } from 'react';
import { n12, cents, isIso, isPeriodEnd, type Iso } from '@/lib/landlord/dates';
import { n12Values, type N12Data, type Address, type Signer, type Relation } from '@/lib/landlord/forms';
import { formCopy } from '@/lib/landlord/copy';
import type { Lang } from '@/lib/packs/routes';
import type { CheckoutChoice } from '@/components/packs/CheckoutBox';
import { Text, DateField, Money, Choice, Check, AddressFields, SignerFields, emptyAddress, emptySigner } from './Fields';
import { WizardShell, useStored, useOfficialPdf, OfficialPdfStep, PreviewStep, ServiceFields, serviceErrors, emptyService, Ledger, fmtDay, fmtMoney, serviceLabel, type ServiceState, type LedgerRow } from './Wizard';
import { PeriodFields, emptyPeriod, toPeriod, type PeriodState } from './PeriodFields';

interface State {
    reason: '1' | '2' | ''; occupant: string; relation: string; caregiver: boolean; smallBuilding: boolean;
    period: PeriodState; fixed: boolean; fixedEnd: Iso | ''; rent: string; service: ServiceState; termination: Iso | '';
    tenants: string; landlords: string; address: Address; signer: Signer;
}
const init = (): State => ({ reason: '', occupant: '', relation: '1', caregiver: false, smallBuilding: false, period: emptyPeriod(), fixed: false, fixedEnd: '', rent: '', service: emptyService(), termination: '', tenants: '', landlords: '', address: emptyAddress(), signer: emptySigner() });

export function N12Wizard({ lang, choices, monthlyEnabled, returnPath }: { lang: Lang; choices: CheckoutChoice[]; monthlyEnabled: boolean; returnPath: string }) {
    const fr = lang === 'fr';
    const copy = formCopy('n12', lang);
    const initial = useCallback(init, []);
    const [s, setS, reset] = useStored<State>('pdfca.landlord.n12.v1', initial);
    const [pdf, setPdf] = useOfficialPdf('n12');
    const up = (p: Partial<State>) => setS((o) => ({ ...o, ...p }));
    const period = toPeriod(s.period);
    const reason = s.reason === '2' ? 2 : 1;
    const fixedEnd = s.fixed && s.fixedEnd && isIso(s.fixedEnd) ? s.fixedEnd : undefined;

    const base = useMemo(() => (period && s.service.sent && isIso(s.service.sent) && s.service.how && s.reason
        ? n12({ sent: s.service.sent, how: s.service.how, late: s.service.late, period, fixedEnd, reason }) : null), [period, s.service, fixedEnd, reason, s.reason]);
    const chosen = s.termination && isIso(s.termination) ? s.termination : undefined;
    const calc = useMemo(() => (base && period ? n12({ sent: s.service.sent as Iso, how: s.service.how as never, late: s.service.late, period, fixedEnd, reason, chosen: chosen && chosen >= base.earliest ? chosen : undefined }) : null), [base, period, s.service, fixedEnd, reason, chosen]);
    const termination = calc ? (chosen && chosen >= calc.earliest ? chosen : calc.earliest) : '';
    const rent = cents(s.rent);

    const rel1 = fr ? ['Moi', 'Mon conjoint', 'Mon enfant', 'Mon père ou ma mère', 'L’enfant de mon conjoint', 'Le père ou la mère de mon conjoint'] : ['Me', 'My spouse', 'My child', 'My parent', 'My spouse’s child', 'My spouse’s parent'];
    const rel2 = fr ? ['L’acheteur', 'Le conjoint de l’acheteur', 'L’enfant de l’acheteur', 'Le père ou la mère de l’acheteur', 'L’enfant du conjoint de l’acheteur', 'Le père ou la mère du conjoint de l’acheteur'] : ['The purchaser', 'The purchaser’s spouse', 'The purchaser’s child', 'The purchaser’s parent', 'The purchaser’s spouse’s child', 'The purchaser’s spouse’s parent'];
    const rels = reason === 2 ? rel2 : rel1;

    const data: N12Data | null = termination ? { tenants: s.tenants, landlords: s.landlords, address: s.address, termination: termination as Iso, reason, occupant: s.occupant, relation: Number(s.relation) as Relation, caregiver: s.caregiver, signer: s.signer } : null;

    const ledger: LedgerRow[] = calc ? [
        { label: fr ? 'Avis réputé remis' : 'Notice counts as given', value: fmtDay(calc.given, lang), note: calc.given !== s.service.sent ? (fr ? `Remis le ${fmtDay(s.service.sent as Iso, lang)} ${serviceLabel(s.service.how, lang)}` : `Sent ${fmtDay(s.service.sent as Iso, lang)} ${serviceLabel(s.service.how, lang)}`) : undefined },
        { label: fr ? 'Préavis minimal' : 'Minimum notice', value: fr ? '60 jours, puis fin de période' : '60 days, then end of a period', note: fixedEnd ? (fr ? `Pas avant la fin du bail : ${fmtDay(fixedEnd, lang)}` : `Not before the lease ends: ${fmtDay(fixedEnd, lang)}`) : undefined },
        { label: fr ? 'Date de résiliation la plus proche' : 'Earliest termination date', value: fmtDay(calc.earliest, lang), strong: true },
        ...(termination !== calc.earliest ? [{ label: fr ? 'Date choisie' : 'Date chosen', value: fmtDay(termination as Iso, lang) }] : []),
        calc.compensationBy
            ? { label: fr ? 'Indemnité' : 'Compensation', value: rent ? fmtMoney(rent, lang) : (fr ? 'Un mois de loyer' : 'One month’s rent'), note: fr ? `À payer au plus tard le ${fmtDay(calc.compensationBy, lang)}, ou offrir un autre logement acceptable.` : `Pay by ${fmtDay(calc.compensationBy, lang)}, or offer another acceptable unit.`, tone: 'warn' as const }
            : { label: fr ? 'Indemnité' : 'Compensation', value: fr ? 'Non due' : 'Not owed', note: fr ? 'Motif 1 et au moins 120 jours de préavis.' : 'Reason 1 and at least 120 days’ notice.', tone: 'ok' as const },
        ...(calc.compensationBy && calc.noCompensationFrom ? [{ label: fr ? 'Sans indemnité à partir du' : 'No compensation from', value: fmtDay(calc.noCompensationFrom, lang), note: fr ? 'Motif 1 : une date à 120 jours ou plus évite l’indemnité.' : 'Reason 1: a date 120 or more days out avoids compensation.' }] : []),
    ] : [];

    const steps = [
        {
            id: 'reason', title: fr ? 'Motif' : 'Reason',
            render: () => (<>
                <Choice legend={fr ? 'Pourquoi le logement est-il requis?' : 'Why is the unit needed?'} value={s.reason} onChange={(r) => up({ reason: r, relation: '1' })} options={[
                    { value: '1', label: fr ? 'Motif 1 : moi ou un membre de ma famille y habitera' : 'Reason 1: I or a family member will live there', hint: fr ? 'Pendant au moins un an.' : 'For at least one year.' },
                    { value: '2', label: fr ? 'Motif 2 : j’ai vendu et l’acheteur ou sa famille y habitera' : 'Reason 2: I sold, and the buyer or their family will live there', hint: fr ? 'Convention d’achat-vente signée.' : 'Signed agreement of purchase and sale.' },
                ]} />
                {s.reason === '2' && <Check label={fr ? 'L’immeuble compte au plus 3 logements résidentiels.' : 'The building has no more than 3 residential units.'} hint={fr ? 'Le motif 2 ne s’applique qu’à ces immeubles.' : 'Reason 2 applies only to these buildings.'} checked={s.smallBuilding} onChange={(smallBuilding) => up({ smallBuilding })} />}
                {s.reason && (<>
                    <Text label={fr ? 'Nom de la personne qui emménagera' : 'Name of the person moving in'} hint={fr ? 'Une seule personne suffit.' : 'Only one person needs to be named.'} value={s.occupant} onChange={(occupant) => up({ occupant })} />
                    <Check label={fr ? 'Cette personne fournira des soins (plutôt que d’être la personne elle-même)' : 'This person provides care services (rather than being the family member)'} checked={s.caregiver} onChange={(caregiver) => up({ caregiver })} />
                    <Choice legend={s.caregiver ? (fr ? 'Elle fournit des soins à' : 'They provide care to') : (fr ? 'Cette personne est' : 'This person is')} value={s.relation} onChange={(relation) => up({ relation })} options={rels.map((l, i) => ({ value: String(i + 1), label: l }))} />
                </>)}
                <p className="rounded-md bg-pack-amberWash p-3 text-[0.95rem] text-pack-amber">{fr ? 'Un N12 doit être donné de bonne foi. Si vous présentez une requête L2 à la CLI, la personne qui emménage devra signer une déclaration. Les amendes pour mauvaise foi sont lourdes.' : 'An N12 must be given in good faith. If you apply to the LTB (form L2), the person moving in must sign a declaration. Fines for bad faith are large.'}</p>
            </>),
            errors: () => [
                ...(!s.reason ? [fr ? 'Choisissez un motif.' : 'Choose a reason.'] : []),
                ...(s.reason === '2' && !s.smallBuilding ? [fr ? 'Le motif 2 exige un immeuble d’au plus 3 logements.' : 'Reason 2 requires a building with no more than 3 units.'] : []),
                ...(s.reason && !s.occupant.trim() ? [fr ? 'Nommez la personne qui emménagera.' : 'Name the person moving in.'] : []),
            ],
        },
        {
            id: 'dates', title: fr ? 'Location et dates' : 'Tenancy and dates',
            render: () => (<>
                <PeriodFields lang={lang} value={s.period} onChange={(period) => up({ period })} />
                <Money label={fr ? 'Loyer mensuel' : 'Monthly rent'} hint={fr ? 'Pour calculer l’indemnité d’un mois.' : 'To work out one month’s compensation.'} value={s.rent} onChange={(v) => up({ rent: v })} />
                <Check label={fr ? 'Bail à durée fixe encore en cours' : 'Fixed-term lease still running'} checked={s.fixed} onChange={(fixed) => up({ fixed })} />
                {s.fixed && <DateField label={fr ? 'Dernier jour du bail' : 'Last day of the lease'} value={s.fixedEnd} onChange={(v) => up({ fixedEnd: v as Iso })} />}
                <ServiceFields lang={lang} giver="landlord" value={s.service} onChange={(service) => up({ service })} />
                {calc && period && (
                    <DateField label={fr ? 'Date de résiliation à inscrire' : 'Termination date to write'} hint={fr ? `Au plus tôt le ${fmtDay(calc.earliest, lang)}; toujours un dernier jour de période.` : `No earlier than ${fmtDay(calc.earliest, lang)}; always the last day of a period.`}
                        value={termination} onChange={(v) => up({ termination: v as Iso })}
                        error={chosen && chosen < calc.earliest ? (fr ? 'Trop tôt : l’avis serait nul.' : 'Too early: the notice would be void.') : chosen && !isPeriodEnd(chosen, period) && chosen !== fixedEnd ? (fr ? 'Ce n’est pas le dernier jour d’une période de location.' : 'This is not the last day of a rental period.') : null} />
                )}
            </>),
            errors: () => [
                ...(!period ? [fr ? 'Indiquez quand le loyer est dû.' : 'Say when rent is due.'] : []),
                ...(s.fixed && !fixedEnd ? [fr ? 'Indiquez la fin du bail.' : 'Enter the end of the lease.'] : []),
                ...serviceErrors(s.service, lang),
                ...(chosen && period && calc && (chosen < calc.earliest || (!isPeriodEnd(chosen, period) && chosen !== fixedEnd)) ? [fr ? 'Corrigez la date de résiliation.' : 'Fix the termination date.'] : []),
            ],
        },
        {
            id: 'people', title: fr ? 'Parties et logement' : 'People and unit',
            render: () => (<>
                <Text multiline label={fr ? 'Locataire(s)' : 'Tenant(s)'} hint={fr ? 'Tous les locataires du logement.' : 'Every tenant in the unit.'} value={s.tenants} onChange={(v) => up({ tenants: v })} />
                <Text multiline label={fr ? 'Locateur(s)' : 'Landlord(s)'} value={s.landlords} onChange={(v) => up({ landlords: v })} />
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
            render: () => <OfficialPdfStep lang={lang} form="n12" officialName={copy.officialName} fileHint={copy.fileHint} pdf={pdf} onPdf={setPdf} />,
            errors: () => (pdf ? [] : [fr ? 'Choisissez le PDF officiel.' : 'Choose the official PDF.']),
        },
        {
            id: 'preview', title: fr ? 'Aperçu et téléchargement' : 'Preview and download',
            render: () => data && calc && (
                <PreviewStep lang={lang} form="n12" pdf={pdf} values={n12Values(data)} choices={choices} monthlyEnabled={monthlyEnabled} returnPath={returnPath} fileName={`N12-${termination}.pdf`}
                    summary={[
                        { label: fr ? 'Locataire(s)' : 'Tenant(s)', value: s.tenants },
                        { label: fr ? 'Date de résiliation' : 'Termination date', value: fmtDay(termination as Iso, lang) },
                        { label: fr ? 'Motif' : 'Reason', value: `${reason} · ${s.occupant} (${rels[Number(s.relation) - 1]}${s.caregiver ? (fr ? ', aidant' : ', caregiver') : ''})` },
                    ]}
                    after={
                        <div>
                            <h3 className="text-[1.1rem] font-bold">{fr ? 'Ensuite' : 'Next'}</h3>
                            <ol className="ml-5 mt-2 list-decimal space-y-1">
                                <li>{fr ? 'Signez, datez et gardez une copie.' : 'Sign, date and keep a copy.'}</li>
                                <li>{fr ? `Remettez-le le ${fmtDay(s.service.sent as Iso, lang)} ${serviceLabel(s.service.how, lang)}.` : `Give it on ${fmtDay(s.service.sent as Iso, lang)} ${serviceLabel(s.service.how, lang)}.`}</li>
                                {calc.compensationBy && <li>{fr ? `Versez l’indemnité (${rent ? fmtMoney(rent, lang) : 'un mois de loyer'}) au plus tard le ${fmtDay(calc.compensationBy, lang)}.` : `Pay the compensation (${rent ? fmtMoney(rent, lang) : 'one month’s rent'}) by ${fmtDay(calc.compensationBy, lang)}.`}</li>}
                                <li>{fr ? 'Le locataire peut partir plus tôt avec un préavis de 10 jours (formulaire N9).' : 'The tenant may leave earlier with 10 days’ notice (form N9).'}</li>
                                <li>{fr ? 'Une requête L2 peut être déposée dès la remise de l’avis, et au plus tard 30 jours après la date de résiliation.' : 'You can apply to the LTB (form L2) as soon as the notice is given, and no later than 30 days after the termination date.'}</li>
                            </ol>
                        </div>
                    } />
            ),
        },
    ];

    return <WizardShell lang={lang} steps={steps} onReset={() => { reset(); setPdf(null); }} storageKey="pdfca.landlord.n12" aside={ledger.length ? <Ledger caption={fr ? 'Comment la date est calculée' : 'How the date is worked out'} rows={ledger} /> : <p className="text-[0.95rem] text-pack-muted">{fr ? 'Le calcul des dates et de l’indemnité s’affiche ici.' : 'The date and compensation calculation appears here.'}</p>} />;
}
