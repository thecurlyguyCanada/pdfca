'use client';
import React, { useCallback } from 'react';
import { cents, isIso, type Iso } from '@/lib/landlord/dates';
import { leaseValues, leaseTotal, leaseWarnings, LEASE_UNLOCK, type LeaseData, type YesNo } from '@/lib/landlord/forms';
import { formCopy } from '@/lib/landlord/copy';
import type { Lang } from '@/lib/packs/routes';
import type { CheckoutChoice } from '@/components/packs/CheckoutBox';
import { Text, DateField, Money, Choice, Check, YesNo as YN, AddressFields, emptyAddress, addressLine } from './Fields';
import { WizardShell, useStored, useOfficialPdf, OfficialPdfStep, PreviewStep, Ledger, fmtDay, fmtMoney, type LedgerRow } from './Wizard';

type Pay = 'free' | 'per-use' | '';
type Who = 'landlord' | 'tenant' | '';
interface State {
    landlord: string; tenants: { last: string; first: string }[];
    unit: ReturnType<typeof emptyAddress>; parking: string; condo: YesNo;
    sameNotice: boolean; notice: ReturnType<typeof emptyAddress> & { po: string; province: string };
    emailOk: YesNo; emails: string; contactOk: YesNo; contact: string;
    start: Iso | ''; term: 'fixed' | 'monthly' | 'other'; end: Iso | ''; termOther: string;
    rentDay: string; rentEach: 'month' | 'other'; rentEachOther: string;
    base: string; parkingRent: string; extras: { what: string; amount: string }[];
    payableTo: string; methods: string;
    hasPartial: boolean; partial: { amount: string; on: Iso | ''; from: Iso | ''; to: Iso | '' }; nsf: string;
    services: { gas: YesNo; ac: YesNo; storage: YesNo; laundry: YesNo; laundryPay: Pay; guest: YesNo; guestPay: Pay };
    otherServices: { what: string; included: YesNo }[]; servicesNote: string;
    utilities: { electricity: Who; heat: Who; water: Who }; utilitiesNote: string;
    discount: string; deposit: string; keyDeposit: string; keyNote: string; smoking: string;
    insurance: boolean; additionalTerms: boolean; signDate: Iso | '';
}
const init = (): State => ({
    landlord: '', tenants: [{ last: '', first: '' }], unit: emptyAddress(), parking: '', condo: '',
    sameNotice: false, notice: { ...emptyAddress(), po: '', province: 'ON' }, emailOk: '', emails: '', contactOk: '', contact: '',
    start: '', term: 'fixed', end: '', termOther: '', rentDay: 'first', rentEach: 'month', rentEachOther: '',
    base: '', parkingRent: '', extras: [], payableTo: '', methods: '',
    hasPartial: false, partial: { amount: '', on: '', from: '', to: '' }, nsf: '',
    services: { gas: '', ac: '', storage: '', laundry: '', laundryPay: '', guest: '', guestPay: '' }, otherServices: [], servicesNote: '',
    utilities: { electricity: '', heat: '', water: '' }, utilitiesNote: '',
    discount: '', deposit: '', keyDeposit: '', keyNote: '', smoking: '', insurance: false, additionalTerms: false, signDate: '',
});

export function LeaseWizard({ lang, choices, monthlyEnabled, returnPath }: { lang: Lang; choices: CheckoutChoice[]; monthlyEnabled: boolean; returnPath: string }) {
    const fr = lang === 'fr';
    const copy = formCopy('lease', lang);
    const initial = useCallback(init, []);
    const [s, setS, reset] = useStored<State>('pdfca.landlord.lease.v1', initial);
    const [pdf, setPdf] = useOfficialPdf('lease');
    const up = (p: Partial<State>) => setS((o) => ({ ...o, ...p }));
    const c = (v: string) => cents(v) ?? 0;

    const data: LeaseData = {
        landlord: s.landlord, tenants: s.tenants.filter((t) => t.last || t.first), unit: s.unit, parking: s.parking, condo: s.condo,
        notice: s.sameNotice ? { ...s.unit, po: '', province: 'ON' } : s.notice,
        emailOk: s.emailOk, emails: s.emails, contactOk: s.contactOk, contact: s.contact,
        start: s.start, term: s.term, end: s.end, termOther: s.termOther, rentDay: s.rentDay, rentEach: s.rentEach, rentEachOther: s.rentEachOther,
        base: c(s.base), parkingRent: c(s.parkingRent), extras: s.extras.filter((e) => e.what).map((e) => ({ what: e.what, cents: c(e.amount) })),
        payableTo: s.payableTo, methods: s.methods,
        partial: s.hasPartial ? { cents: c(s.partial.amount), on: s.partial.on, from: s.partial.from, to: s.partial.to } : null,
        nsf: s.nsf ? c(s.nsf) : null, services: s.services, otherServices: s.otherServices.filter((o) => o.what), servicesNote: s.servicesNote,
        utilities: s.utilities, utilitiesNote: s.utilitiesNote, discount: s.discount,
        deposit: s.deposit ? c(s.deposit) : null, keyDeposit: s.keyDeposit ? c(s.keyDeposit) : null, keyNote: s.keyNote,
        smoking: s.smoking, insurance: s.insurance, additionalTerms: s.additionalTerms, signDate: s.signDate,
    };
    const total = leaseTotal(data);
    const warn = leaseWarnings(data);

    const aside: LedgerRow[] = [
        { label: fr ? 'Loyer de base' : 'Base rent', value: fmtMoney(data.base, lang) },
        ...(data.parkingRent ? [{ label: fr ? 'Stationnement' : 'Parking', value: fmtMoney(data.parkingRent, lang) }] : []),
        ...data.extras.map((e) => ({ label: e.what, value: fmtMoney(e.cents, lang) })),
        { label: fr ? 'Loyer total (loyer légal)' : 'Total rent (lawful rent)', value: fmtMoney(total, lang), strong: true },
        ...(data.deposit ? [{ label: fr ? 'Dépôt de loyer' : 'Rent deposit', value: fmtMoney(data.deposit, lang), tone: warn.includes('deposit-too-high') ? 'warn' as const : 'ok' as const, note: warn.includes('deposit-too-high') ? (fr ? 'Plus qu’une période de loyer : non permis.' : 'More than one period’s rent: not allowed.') : (fr ? 'Dans la limite légale.' : 'Within the legal limit.') }] : []),
        ...(s.start && isIso(s.start) ? [{ label: fr ? 'Début' : 'Starts', value: fmtDay(s.start, lang) }] : []),
    ];

    const svc = <K extends keyof State['services']>(k: K) => (v: State['services'][K]) => up({ services: { ...s.services, [k]: v } });
    const ut = (k: keyof State['utilities']) => (v: Who) => up({ utilities: { ...s.utilities, [k]: v } });
    const who = [{ value: 'landlord' as const, label: fr ? 'Locateur' : 'Landlord' }, { value: 'tenant' as const, label: fr ? 'Locataire' : 'Tenant' }];
    const payOpts = [{ value: 'free' as const, label: fr ? 'Sans frais' : 'No charge' }, { value: 'per-use' as const, label: fr ? 'Payé à l’utilisation' : 'Pay per use' }];

    const steps = [
        {
            id: 'parties', title: fr ? 'Parties et logement' : 'Parties and unit',
            render: () => (<>
                {fr && <p className="rounded-md bg-pack-amberWash p-3 text-pack-amber">{fr ? 'Le formulaire rempli est la version anglaise (2229E) : le bail français n’existe qu’en version dynamique, qu’un navigateur ne peut pas remplir.' : ''}</p>}
                <Text label={fr ? 'Nom légal du locateur' : 'Landlord’s legal name'} hint={fr ? 'S’il y a plusieurs locateurs, séparez les noms par « et ».' : 'Several landlords: separate the names with “and”.'} value={s.landlord} onChange={(landlord) => up({ landlord })} />
                <fieldset className="grid gap-3">
                    <legend className="font-bold">{fr ? 'Locataires (jusqu’à 4)' : 'Tenants (up to 4)'}</legend>
                    {s.tenants.map((t, i) => (
                        <div key={i} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                            <Text label={fr ? `Nom de famille ${i + 1}` : `Last name ${i + 1}`} value={t.last} maxLength={50} onChange={(v) => up({ tenants: s.tenants.map((x, j) => (j === i ? { ...x, last: v } : x)) })} />
                            <Text label={fr ? `Prénom ${i + 1}` : `First name ${i + 1}`} value={t.first} maxLength={30} onChange={(v) => up({ tenants: s.tenants.map((x, j) => (j === i ? { ...x, first: v } : x)) })} />
                            {s.tenants.length > 1 && <button type="button" className="self-end pb-2 text-pack-bad underline" onClick={() => up({ tenants: s.tenants.filter((_, j) => j !== i) })}>{fr ? 'Retirer' : 'Remove'}</button>}
                        </div>
                    ))}
                    {s.tenants.length < 4 && <button type="button" className="pack-btn-quiet justify-self-start" onClick={() => up({ tenants: [...s.tenants, { last: '', first: '' }] })}>{fr ? 'Ajouter un locataire' : 'Add a tenant'}</button>}
                </fieldset>
                <AddressFields lang={lang} legend={fr ? 'Logement loué' : 'Rental unit'} value={s.unit} onChange={(unit) => up({ unit })} />
                <Text label={fr ? 'Places de stationnement (nombre et description)' : 'Parking spaces (number and description)'} value={s.parking} onChange={(parking) => up({ parking })} />
                <YN lang={lang} legend={fr ? 'Le logement est dans un condominium' : 'The unit is in a condominium'} value={s.condo} onChange={(condo) => up({ condo })} />
            </>),
            errors: () => [
                ...(!s.landlord.trim() ? [fr ? 'Nom du locateur.' : 'Landlord’s name.'] : []),
                ...(!data.tenants.length ? [fr ? 'Au moins un locataire.' : 'At least one tenant.'] : []),
                ...(!s.unit.number || !s.unit.street || !s.unit.city ? [fr ? 'Adresse du logement.' : 'Address of the unit.'] : []),
                ...(!s.condo ? [fr ? 'Condominium : oui ou non.' : 'Condominium: yes or no.'] : []),
            ],
        },
        {
            id: 'contact', title: fr ? 'Coordonnées et avis' : 'Contact and notices',
            render: () => (<>
                <Check label={fr ? 'Les avis au locateur vont à l’adresse du logement' : 'Notices to the landlord go to the unit’s address'} checked={s.sameNotice} onChange={(sameNotice) => up({ sameNotice })} />
                {!s.sameNotice && (<>
                    <AddressFields lang={lang} legend={fr ? 'Adresse pour remettre les avis au locateur' : 'Address for giving notices to the landlord'} value={s.notice} onChange={(a) => up({ notice: { ...s.notice, ...a } })} />
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Text label={fr ? 'Case postale (s’il y a lieu)' : 'PO box (if any)'} value={s.notice.po} onChange={(po) => up({ notice: { ...s.notice, po } })} />
                        <Text label={fr ? 'Province ou État' : 'Province or state'} value={s.notice.province} onChange={(province) => up({ notice: { ...s.notice, province } })} />
                    </div>
                </>)}
                <YN lang={lang} legend={fr ? 'Les deux parties acceptent les avis par courriel' : 'Both sides agree to notices by email'} value={s.emailOk} onChange={(emailOk) => up({ emailOk })} />
                {s.emailOk === 'yes' && <Text multiline label={fr ? 'Adresses courriel' : 'Email addresses'} value={s.emails} onChange={(emails) => up({ emails })} />}
                <YN lang={lang} legend={fr ? 'Le locateur donne un téléphone ou un courriel pour les urgences ou les communications courantes' : 'The landlord gives a phone or email for emergencies or day-to-day contact'} value={s.contactOk} onChange={(contactOk) => up({ contactOk })} />
                {s.contactOk === 'yes' && <Text multiline label={fr ? 'Coordonnées' : 'Contact information'} value={s.contact} onChange={(contact) => up({ contact })} />}
            </>),
            errors: () => [
                ...(!s.sameNotice && (!s.notice.street || !s.notice.city) ? [fr ? 'Adresse pour les avis.' : 'Address for notices.'] : []),
                ...(!s.emailOk || !s.contactOk ? [fr ? 'Répondez aux deux questions oui/non.' : 'Answer both yes/no questions.'] : []),
            ],
        },
        {
            id: 'rent', title: fr ? 'Durée et loyer' : 'Term and rent',
            render: () => (<>
                <DateField label={fr ? 'Début de la location' : 'Tenancy starts on'} value={s.start} onChange={(v) => up({ start: v as Iso })} />
                <Choice legend={fr ? 'Type de location' : 'Type of tenancy'} value={s.term} onChange={(term) => up({ term })} options={[
                    { value: 'fixed', label: fr ? 'Durée fixe' : 'Fixed length', hint: fr ? 'Le locataire n’a pas à partir à la fin du bail.' : 'The tenant does not have to move out at the end.' },
                    { value: 'monthly', label: fr ? 'Au mois' : 'Monthly' }, { value: 'other', label: fr ? 'Autre (à la journée, à la semaine…)' : 'Other (daily, weekly…)' },
                ]} />
                {s.term === 'fixed' && <DateField label={fr ? 'Fin de la durée fixe' : 'Fixed term ends on'} value={s.end} onChange={(v) => up({ end: v as Iso })} />}
                {s.term === 'other' && <Text label={fr ? 'Précisez' : 'Specify'} value={s.termOther} onChange={(termOther) => up({ termOther })} />}
                <div className="grid gap-3 sm:grid-cols-2">
                    <Text label={fr ? 'Loyer payable le … jour' : 'Rent is paid on the … day'} hint={fr ? 'p. ex. first, last (le formulaire est en anglais)' : 'e.g. first, second, last'} value={s.rentDay} onChange={(rentDay) => up({ rentDay })} />
                    <Choice inline legend={fr ? 'de chaque' : 'of each'} value={s.rentEach} onChange={(rentEach) => up({ rentEach })} options={[{ value: 'month', label: fr ? 'mois' : 'month' }, { value: 'other', label: fr ? 'autre' : 'other' }]} />
                </div>
                {s.rentEach === 'other' && <Text label={fr ? 'Précisez (p. ex. weekly)' : 'Specify (e.g. weekly)'} value={s.rentEachOther} onChange={(rentEachOther) => up({ rentEachOther })} />}
                <div className="grid gap-3 sm:grid-cols-2">
                    <Money label={fr ? 'Loyer de base' : 'Base rent'} value={s.base} onChange={(base) => up({ base })} error={s.base && cents(s.base) === null ? (fr ? 'Montant invalide' : 'Not a valid amount') : null} />
                    <Money label={fr ? 'Stationnement (s’il y a lieu)' : 'Parking (if any)'} value={s.parkingRent} onChange={(parkingRent) => up({ parkingRent })} />
                </div>
                {s.extras.map((e, i) => (
                    <div key={i} className="grid gap-3 sm:grid-cols-[2fr_1fr_auto]">
                        <Text label={fr ? `Autre service ${i + 1}` : `Other service ${i + 1}`} value={e.what} onChange={(v) => up({ extras: s.extras.map((x, j) => (j === i ? { ...x, what: v } : x)) })} />
                        <Money label={fr ? 'Montant' : 'Amount'} value={e.amount} onChange={(v) => up({ extras: s.extras.map((x, j) => (j === i ? { ...x, amount: v } : x)) })} />
                        <button type="button" className="self-end pb-2 text-pack-bad underline" onClick={() => up({ extras: s.extras.filter((_, j) => j !== i) })}>{fr ? 'Retirer' : 'Remove'}</button>
                    </div>
                ))}
                {s.extras.length < 3 && <button type="button" className="pack-btn-quiet justify-self-start" onClick={() => up({ extras: [...s.extras, { what: '', amount: '' }] })}>{fr ? 'Ajouter un service payant' : 'Add a paid service or utility'}</button>}
                <Text multiline label={fr ? 'Loyer payable à' : 'Rent is payable to'} value={s.payableTo} onChange={(payableTo) => up({ payableTo })} />
                <Text multiline label={fr ? 'Modes de paiement' : 'Payment methods'} value={s.methods} onChange={(methods) => up({ methods })} />
                <Check label={fr ? 'La première période est partielle' : 'The first period is partial'} checked={s.hasPartial} onChange={(hasPartial) => up({ hasPartial })} />
                {s.hasPartial && (
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Money label={fr ? 'Loyer partiel' : 'Partial rent'} value={s.partial.amount} onChange={(amount) => up({ partial: { ...s.partial, amount } })} />
                        <DateField label={fr ? 'Payé le' : 'Paid on'} value={s.partial.on} onChange={(v) => up({ partial: { ...s.partial, on: v as Iso } })} />
                        <DateField label={fr ? 'Couvre du' : 'Covers from'} value={s.partial.from} onChange={(v) => up({ partial: { ...s.partial, from: v as Iso } })} />
                        <DateField label={fr ? 'au' : 'to'} value={s.partial.to} onChange={(v) => up({ partial: { ...s.partial, to: v as Iso } })} />
                    </div>
                )}
                <Money label={fr ? 'Frais d’administration pour chèque sans provision (facultatif)' : 'NSF administration charge (optional)'} hint={fr ? 'Plus les frais bancaires du locateur.' : 'Plus the landlord’s bank charges.'} value={s.nsf} onChange={(nsf) => up({ nsf })} />
            </>),
            errors: () => [
                ...(!s.start ? [fr ? 'Date de début.' : 'Start date.'] : []),
                ...(s.term === 'fixed' && !s.end ? [fr ? 'Fin de la durée fixe.' : 'End of the fixed term.'] : []),
                ...(warn.includes('end-before-start') ? [fr ? 'La fin est avant le début.' : 'The end is before the start.'] : []),
                ...(!c(s.base) ? [fr ? 'Loyer de base.' : 'Base rent.'] : []),
                ...(!s.payableTo.trim() || !s.methods.trim() ? [fr ? 'À qui et comment le loyer est payé.' : 'Who rent is paid to, and how.'] : []),
            ],
        },
        {
            id: 'services', title: fr ? 'Services et services publics' : 'Services and utilities',
            render: () => (<>
                <p>{fr ? 'Compris dans le loyer légal :' : 'Included in the lawful rent:'}</p>
                <div className="grid gap-4 sm:grid-cols-2">
                    <YN lang={lang} legend={fr ? 'Gaz' : 'Gas'} value={s.services.gas} onChange={svc('gas')} />
                    <YN lang={lang} legend={fr ? 'Climatisation' : 'Air conditioning'} value={s.services.ac} onChange={svc('ac')} />
                    <YN lang={lang} legend={fr ? 'Espace de rangement supplémentaire' : 'Additional storage space'} value={s.services.storage} onChange={svc('storage')} />
                    <div className="grid gap-2"><YN lang={lang} legend={fr ? 'Buanderie sur place' : 'On-site laundry'} value={s.services.laundry} onChange={svc('laundry')} />
                        {s.services.laundry === 'yes' && <Choice inline legend={fr ? 'Buanderie' : 'Laundry'} value={s.services.laundryPay} onChange={svc('laundryPay')} options={payOpts} />}</div>
                    <div className="grid gap-2"><YN lang={lang} legend={fr ? 'Stationnement pour visiteurs' : 'Guest parking'} value={s.services.guest} onChange={svc('guest')} />
                        {s.services.guest === 'yes' && <Choice inline legend={fr ? 'Stationnement visiteurs' : 'Guest parking'} value={s.services.guestPay} onChange={svc('guestPay')} options={payOpts} />}</div>
                </div>
                {s.otherServices.map((o, i) => (
                    <div key={i} className="grid gap-3 sm:grid-cols-[2fr_1fr_auto]">
                        <Text label={fr ? `Autre service ${i + 1}` : `Other service ${i + 1}`} value={o.what} onChange={(v) => up({ otherServices: s.otherServices.map((x, j) => (j === i ? { ...x, what: v } : x)) })} />
                        <YN lang={lang} legend={fr ? 'Compris' : 'Included'} value={o.included} onChange={(v) => up({ otherServices: s.otherServices.map((x, j) => (j === i ? { ...x, included: v } : x)) })} />
                        <button type="button" className="self-end pb-2 text-pack-bad underline" onClick={() => up({ otherServices: s.otherServices.filter((_, j) => j !== i) })}>{fr ? 'Retirer' : 'Remove'}</button>
                    </div>
                ))}
                {s.otherServices.length < 3 && <button type="button" className="pack-btn-quiet justify-self-start" onClick={() => up({ otherServices: [...s.otherServices, { what: '', included: '' }] })}>{fr ? 'Ajouter un service' : 'Add a service'}</button>}
                <Text multiline label={fr ? 'Détails sur les services (facultatif)' : 'Details about services (optional)'} value={s.servicesNote} onChange={(servicesNote) => up({ servicesNote })} />
                <p className="font-bold">{fr ? 'Qui est responsable de :' : 'Who is responsible for:'}</p>
                <div className="grid gap-4 sm:grid-cols-3">
                    <Choice legend={fr ? 'Électricité' : 'Electricity'} value={s.utilities.electricity} onChange={ut('electricity')} options={who} />
                    <Choice legend={fr ? 'Chauffage' : 'Heat'} value={s.utilities.heat} onChange={ut('heat')} options={who} />
                    <Choice legend={fr ? 'Eau' : 'Water'} value={s.utilities.water} onChange={ut('water')} options={who} />
                </div>
                {Object.values(s.utilities).includes('tenant') && <Text multiline label={fr ? 'Entente pour les services publics à la charge du locataire' : 'Arrangements for utilities the tenant pays'} value={s.utilitiesNote} onChange={(utilitiesNote) => up({ utilitiesNote })} />}
            </>),
            errors: () => [
                ...((['gas', 'ac', 'storage', 'laundry', 'guest'] as const).some((k) => !s.services[k]) ? [fr ? 'Répondez pour chaque service.' : 'Answer for each service.'] : []),
                ...(Object.values(s.utilities).some((v) => !v) ? [fr ? 'Indiquez qui paie chaque service public.' : 'Say who pays each utility.'] : []),
            ],
        },
        {
            id: 'deposits', title: fr ? 'Dépôts et règles' : 'Deposits and rules',
            render: () => (<>
                <Text multiline label={fr ? 'Rabais de loyer (laissez vide s’il n’y en a pas)' : 'Rent discount (leave blank if none)'} value={s.discount} onChange={(discount) => up({ discount })} />
                <Money label={fr ? 'Dépôt de loyer (laissez vide s’il n’y en a pas)' : 'Rent deposit (leave blank if none)'} hint={fr ? `Maximum : le loyer d’une période (${fmtMoney(total, lang)}).` : `Maximum: one period’s rent (${fmtMoney(total, lang)}).`} value={s.deposit} onChange={(deposit) => up({ deposit })}
                    error={warn.includes('deposit-too-high') ? (fr ? 'Plus que le loyer d’une période : non permis par la loi.' : 'More than one period’s rent: not allowed by law.') : null} />
                <Money label={fr ? 'Dépôt remboursable pour les clés (laissez vide s’il n’y en a pas)' : 'Refundable key deposit (leave blank if none)'} value={s.keyDeposit} onChange={(keyDeposit) => up({ keyDeposit })} />
                {s.keyDeposit && <Text multiline label={fr ? 'Description et nombre de clés' : 'Description and number of keys'} value={s.keyNote} onChange={(keyNote) => up({ keyNote })} />}
                <Text multiline label={fr ? 'Règles sur le tabac (laissez vide s’il n’y en a pas d’autres que la loi)' : 'Smoking rules (leave blank if none beyond the law)'} value={s.smoking} onChange={(smoking) => up({ smoking })} />
                <Check label={fr ? 'Le locataire doit avoir une assurance responsabilité' : 'The tenant must have liability insurance'} checked={s.insurance} onChange={(insurance) => up({ insurance })} />
                <Check label={fr ? 'Une annexe de conditions supplémentaires est jointe' : 'An attachment with additional terms is included'} hint={fr ? 'Les conditions qui contredisent la loi sont nulles; envisagez un avis juridique.' : 'Terms that conflict with the law are void; consider legal advice.'} checked={s.additionalTerms} onChange={(additionalTerms) => up({ additionalTerms })} />
                <DateField label={fr ? 'Date de signature (facultatif)' : 'Signing date (optional)'} value={s.signDate} onChange={(v) => up({ signDate: v as Iso })} />
            </>),
            errors: () => (warn.includes('deposit-too-high') ? [fr ? 'Le dépôt de loyer dépasse la limite légale.' : 'The rent deposit is above the legal limit.'] : []),
        },
        {
            id: 'pdf', title: fr ? 'Votre formulaire officiel' : 'Your official form',
            render: () => <OfficialPdfStep lang={lang} form="lease" officialName={copy.officialName} fileHint={copy.fileHint} pdf={pdf} onPdf={setPdf} />,
            errors: () => (pdf ? [] : [fr ? 'Choisissez le PDF officiel.' : 'Choose the official PDF.']),
        },
        {
            id: 'preview', title: fr ? 'Aperçu et téléchargement' : 'Preview and download',
            render: () => (
                <PreviewStep lang={lang} form="lease" pdf={pdf} values={leaseValues(data)} unlock={LEASE_UNLOCK} choices={choices} monthlyEnabled={monthlyEnabled} returnPath={returnPath} fileName={`Standard-Lease-${s.start || 'draft'}.pdf`}
                    summary={[
                        { label: fr ? 'Locateur' : 'Landlord', value: s.landlord },
                        { label: fr ? 'Locataires' : 'Tenants', value: data.tenants.map((t) => `${t.first} ${t.last}`).join('\n') },
                        { label: fr ? 'Logement' : 'Unit', value: addressLine(s.unit, lang) },
                        { label: fr ? 'Loyer total' : 'Total rent', value: fmtMoney(total, lang) },
                    ]}
                    after={
                        <ol className="ml-5 list-decimal space-y-1">
                            <li>{fr ? 'Relisez chaque page, puis signez (section 17). Chaque partie garde une copie.' : 'Read every page, then sign (section 17). Each side keeps a copy.'}</li>
                            <li>{fr ? 'Le locateur doit remettre une copie du bail signé au locataire dans les 21 jours suivant la signature.' : 'The landlord must give the tenant a copy of the signed lease within 21 days of signing.'}</li>
                        </ol>
                    } />
            ),
        },
    ];

    return <WizardShell lang={lang} steps={steps} onReset={() => { reset(); setPdf(null); }} storageKey="pdfca.landlord.lease" aside={<Ledger caption={fr ? 'Résumé du loyer' : 'Rent summary'} rows={aside} />} />;
}
