/**
 * Field maps for the official forms the user downloads themselves (we never host or recreate them):
 * - LTB N4 (2026/09), N12 (2026/10), N9 (v. 01/04/2022), English and French: hybrid XFA forms; the French
 *   versions use the same field names.
 * - Ontario Residential Tenancy Agreement 2229E, "static" version (2229e_standard-lease_static.pdf, 2020/12).
 *   The dynamic 2229E and the French 2229F are XFA-only and cannot be filled in a browser.
 * Fields are matched by the end of their name, so the "form1[0]." prefix and office-use variants do not matter.
 * Checked against the downloaded files on 2026-12-06 (tests/packs/landlord-forms.test.ts keeps the names honest).
 */
import { toLtb, toLease, money, type Iso } from './dates';

export type FormId = 'n4' | 'n9' | 'n12' | 'lease';
export type Value = string | boolean;

export interface Address { unit: string; number: string; street: string; city: string; postal: string }
export interface Signer { first: string; last: string; phone: string; rep: boolean; date: Iso | '' }

export interface N4Data {
    tenants: string; landlords: string; address: Address; termination: Iso;
    rows: { from: Iso; to: Iso; charged: number; paid: number }[]; // cents
    signer: Signer;
}
export type Relation = 1 | 2 | 3 | 4 | 5 | 6; // N12 order: self/purchaser, spouse, child, parent, spouse's child, spouse's parent
export interface N12Data {
    tenants: string; landlords: string; address: Address; termination: Iso;
    reason: 1 | 2; occupant: string; relation: Relation; caregiver: boolean;
    signer: Signer;
}
export interface N9Data { landlords: string; tenants: string; address: string; termination: Iso; signer: Signer }

export type YesNo = 'yes' | 'no' | '';
export interface LeaseData {
    landlord: string;
    tenants: { last: string; first: string }[]; // up to 4
    unit: Address; parking: string; condo: YesNo;
    notice: Address & { po: string; province: string };
    emailOk: YesNo; emails: string; contactOk: YesNo; contact: string;
    start: Iso | ''; term: 'fixed' | 'monthly' | 'other'; end: Iso | ''; termOther: string;
    rentDay: string; rentEach: 'month' | 'other'; rentEachOther: string;
    base: number; parkingRent: number; extras: { what: string; cents: number }[]; // up to 3
    payableTo: string; methods: string;
    partial: { cents: number; on: Iso | ''; from: Iso | ''; to: Iso | '' } | null;
    nsf: number | null;
    services: { gas: YesNo; ac: YesNo; storage: YesNo; laundry: YesNo; laundryPay: 'free' | 'per-use' | ''; guest: YesNo; guestPay: 'free' | 'per-use' | '' };
    otherServices: { what: string; included: YesNo }[]; // up to 3
    servicesNote: string;
    utilities: { electricity: 'landlord' | 'tenant' | ''; heat: 'landlord' | 'tenant' | ''; water: 'landlord' | 'tenant' | '' };
    utilitiesNote: string;
    discount: string; // empty = none
    deposit: number | null; keyDeposit: number | null; keyNote: string;
    smoking: string; // empty = no extra rules
    insurance: boolean; additionalTerms: boolean;
    signDate: Iso | '';
}

/** Which form a file is, from its field names; null when it is none of ours. */
export function detectForm(names: string[]): FormId | null {
    const has = (s: string) => names.some((n) => n.endsWith(s));
    if (has('InfofromLandlord1[0].txtOweMeAmount[0]') && has('RentOwing[0].Row1[0].DateFrom1[0]')) return 'n4';
    if (has('Reasons[0].Reason1[0].Reason1[0]') && has('InfofromLandlord1[0].TerminationDate[0]')) return 'n12';
    if (has('Notice_Name_and_Address[0].RentalUnitAddress[0]') && has('#subform[0].TerminationDate[0]')) return 'n9';
    if (has('section17[0].tenants[0].signature1[0].name[0]') && has('section4[0].question1[0].date[0]')) return 'lease';
    return null;
}

/** Turn suffix-keyed values into full field names present in the file. Unknown suffixes are reported. */
export function resolve(names: string[], values: Record<string, Value>): { values: Record<string, Value>; missing: string[] } {
    const out: Record<string, Value> = {};
    const missing: string[] = [];
    for (const [suffix, v] of Object.entries(values)) {
        const hit = names.find((n) => n === suffix || n.endsWith('.' + suffix));
        if (hit) out[hit] = v; else missing.push(suffix);
    }
    return { values: out, missing };
}

const party = (a: Address): Record<string, Value> => ({
    'PartyAddressInfo[0].txtNumber[0]': a.number,
    'PartyAddressInfo[0].txtName[0]': a.street,
    'PartyAddressInfo[0].txtUnit[0]': a.unit,
    'PartyAddressInfo[0].txtCity[0]': a.city,
    'PartyAddressInfo[0].txtPostalCode[0]': a.postal.toUpperCase().replace(/\s+/g, ''),
});
const ltbSigner = (s: Signer): Record<string, Value> => ({
    'Signature[0].PartyType[0]': s.rep ? '2' : '1',
    'Signature[0].txtFirstName[0]': s.first,
    'Signature[0].txtLastName[0]': s.last,
    'Signature[0].txtPhone1[0]': s.phone,
    ...(s.date ? { 'Signature[0].dptSignDate[0]': toLtb(s.date) } : {}),
});

export const n4Total = (rows: N4Data['rows']) => rows.reduce((t, r) => t + Math.max(0, r.charged - r.paid), 0);

export function n4Values(d: N4Data): Record<string, Value> {
    const v: Record<string, Value> = {
        'PartyAddressInfo[0].txtTenant[0]': d.tenants,
        'PartyAddressInfo[0].txtLandlord[0]': d.landlords,
        ...party(d.address),
        'InfofromLandlord1[0].txtOweMeAmount[0]': money(n4Total(d.rows)),
        'InfofromLandlord1[0].dptPayDate[0]': toLtb(d.termination),
        'InfofromLandlord2[0].TotalRentOwing[0]': money(n4Total(d.rows)),
        ...ltbSigner(d.signer),
    };
    d.rows.slice(0, 3).forEach((r, i) => {
        const n = i + 1;
        const p = `RentOwing[0].Row${n}[0].`;
        v[`${p}DateFrom${n}[0]`] = toLtb(r.from);
        v[`${p}DateTo${n}[0]`] = toLtb(r.to);
        v[`${p}Charged${n}[0]`] = money(r.charged);
        v[`${p}Paid${n}[0]`] = money(r.paid);
        v[`${p}Owing${n}[0]`] = money(Math.max(0, r.charged - r.paid));
    });
    return v;
}

export function n12Values(d: N12Data): Record<string, Value> {
    const R = `Reasons[0].Reason${d.reason}[0].`;
    const v: Record<string, Value> = {
        'PartyAddressInfo[0].txtTenant[0]': d.tenants,
        'PartyAddressInfo[0].txtLandlord[0]': d.landlords,
        ...party(d.address),
        'InfofromLandlord1[0].TerminationDate[0]': toLtb(d.termination),
        [`${R}Reason${d.reason}[0]`]: '1',
        [`${R}Reason${d.reason}A[0].NameReason${d.reason}[0]`]: d.occupant,
        ...ltbSigner(d.signer),
    };
    if (d.caregiver) {
        v[`${R}Reason${d.reason}B[0].Reason${d.reason}_B[0]`] = true;
        v[`${R}Reason${d.reason}B[0].Reason${d.reason}_B${d.relation}[0]`] = true;
    } else {
        v[`${R}Reason${d.reason}A[0].Reason${d.reason}_A${d.relation}[0]`] = true;
    }
    return v;
}

export function n9Values(d: N9Data): Record<string, Value> {
    // Field names on the N9 are swapped relative to their labels: "TO_TenameName" is the landlord ("To"), and
    // "From_LandlordName" is the tenant ("From"). The tooltips, which we follow, say so.
    return {
        'Notice_Name_and_Address[0].TO_TenameName[0]': d.landlords,
        'Notice_Name_and_Address[0].From_LandlordName[0]': d.tenants,
        'Notice_Name_and_Address[0].RentalUnitAddress[0]': d.address,
        '#subform[0].TerminationDate[0]': toLtb(d.termination),
        'SelectSign[0]': d.signer.rep ? '2' : '1',
        'Signature_for_Notice[0].RFirstName[0]': d.signer.first,
        'Signature_for_Notice[0].RLastName[0]': d.signer.last,
        'Signature_for_Notice[0].RDayPhone[0]': d.signer.phone,
        ...(d.signer.date ? { 'Signature_for_Notice[0].SignDate[0]': toLtb(d.signer.date) } : {}),
    };
}

export const leaseTotal = (d: Pick<LeaseData, 'base' | 'parkingRent' | 'extras'>) => d.base + d.parkingRent + d.extras.reduce((t, e) => t + e.cents, 0);

export function leaseValues(d: LeaseData): Record<string, Value> {
    const S = (n: number) => `body[0].section${n}[0].`;
    const yn = (prefix: string, v: YesNo, yes = 'yes[0]', no = 'no[0]'): Record<string, Value> =>
        v ? { [prefix + yes]: v === 'yes', [prefix + no]: v === 'no' } : {};
    const amt = (c: number) => (c ? money(c) : '');
    const v: Record<string, Value> = {
        [`${S(1)}landlord[0].instructorInfo[0].instructorName[0].instrName[0]`]: d.landlord,
        [`${S(2)}busUnitNo[0]`]: d.unit.unit,
        [`${S(2)}busStreetNo[0]`]: d.unit.number,
        [`${S(2)}busStreetName[0]`]: d.unit.street,
        [`${S(2)}busCity[0]`]: d.unit.city,
        [`${S(2)}busPostalCode[0]`]: d.unit.postal.toUpperCase().replace(/\s+/g, ''),
        [`${S(2)}vehicle[0]`]: d.parking,
        ...yn(`${S(2)}#subform[0].`, d.condo),
        [`${S(3)}unitNo[0]`]: d.notice.unit,
        [`${S(3)}streetNo[0]`]: d.notice.number,
        [`${S(3)}streetName[0]`]: d.notice.street,
        [`${S(3)}unitNo[1]`]: d.notice.po,
        [`${S(3)}city[0]`]: d.notice.city,
        [`${S(3)}province[0]`]: d.notice.province || 'ON',
        [`${S(3)}postalCode[0]`]: d.notice.postal.toUpperCase(),
        ...yn(`${S(3)}question1[0].`, d.emailOk),
        [`${S(3)}question1[0].email[0]`]: d.emailOk === 'yes' ? d.emails : '',
        ...yn(`${S(3)}question2[0].`, d.contactOk),
        [`${S(3)}question2[0].comment[0]`]: d.contactOk === 'yes' ? d.contact : '',
        [`${S(4)}question1[0].date[0]`]: d.start ? toLease(d.start) : '',
        [`${S(4)}question2[0].choice1[0]`]: d.term === 'fixed',
        [`${S(4)}question2[0].date[0]`]: d.term === 'fixed' && d.end ? toLease(d.end) : '',
        [`${S(4)}question2[0].choice2[0]`]: d.term === 'monthly',
        [`${S(4)}question2[0].choice3[0]`]: d.term === 'other',
        [`${S(4)}question2[0].specify[0]`]: d.term === 'other' ? d.termOther : '',
        [`${S(5)}text[0]`]: d.rentDay,
        [`${S(5)}month[0]`]: d.rentEach === 'month',
        [`${S(5)}other[0]`]: d.rentEach === 'other',
        [`${S(5)}specify[0]`]: d.rentEach === 'other' ? d.rentEachOther : '',
        [`${S(5)}Table1[0].Row1[0].cost[0]`]: amt(d.base),
        [`${S(5)}Table1[0].Row2[0].cost[0]`]: amt(d.parkingRent),
        [`${S(5)}Table1[0].Row6[0].totalcost[0]`]: money(leaseTotal(d)),
        [`${S(5)}#subform[2].questionc[0]`]: d.payableTo,
        [`${S(5)}#subform[3].questiond[0]`]: d.methods,
        [`${S(5)}questionf[0].day[0]`]: d.nsf ? money(d.nsf) : '',
        [`${S(7)}question2[0].yes[0]`]: !d.discount,
        [`${S(7)}question2[0].c[0]`]: !!d.discount,
        [`${S(7)}comment[0]`]: d.discount,
        [`${S(8)}question2[0].yes[0]`]: !d.deposit,
        [`${S(8)}question2[0].c[0]`]: !!d.deposit,
        [`${S(8)}question2[0].deposit[0]`]: d.deposit ? money(d.deposit) : '',
        [`${S(9)}question2[0].yes[0]`]: !d.keyDeposit,
        [`${S(9)}question2[0].c[0]`]: !!d.keyDeposit,
        [`${S(9)}question2[0].deposit[0]`]: d.keyDeposit ? money(d.keyDeposit) : '',
        [`${S(9)}comment[0]`]: d.keyDeposit ? d.keyNote : '',
        [`${S(10)}question2[0].None[0]`]: !d.smoking,
        [`${S(10)}question2[0].Smokingrules[0]`]: !!d.smoking,
        [`${S(10)}comment[0]`]: d.smoking,
        [`${S(11)}question2[0].choice1[0]`]: !d.insurance,
        [`${S(11)}question2[0].choice2[0]`]: d.insurance,
        [`${S(15)}choice1[0]`]: !d.additionalTerms,
        [`${S(15)}choice1[1]`]: d.additionalTerms,
        [`${S(6)}comment[0]`]: d.servicesNote,
        [`${S(6)}comment2[0]`]: d.utilitiesNote,
    };
    d.tenants.slice(0, 4).forEach((t, i) => {
        const p = `${S(1)}tenantsnames[0].tenant[${i}].instructorInfo[0].instructorName[0].`;
        v[`${p}instrName[0]`] = t.last;
        v[`${p}evalName[0]`] = t.first;
        v[`${S(17)}tenants[0].signature${i + 1}[0].name[0]`] = `${t.first} ${t.last}`.trim();
        if (d.signDate) v[`${S(17)}tenants[0].signature${i + 1}[0].date[0]`] = toLease(d.signDate);
    });
    v[`${S(17)}landlords[0].signature1[0].name[0]`] = d.landlord;
    if (d.signDate) v[`${S(17)}landlords[0].signature1[0].date[0]`] = toLease(d.signDate);
    d.extras.slice(0, 3).forEach((e, i) => {
        v[`${S(5)}Table1[0].Row4[${i}].specify[0]`] = e.what;
        v[`${S(5)}Table1[0].Row4[${i}].cost[0]`] = amt(e.cents);
    });
    if (d.partial) {
        v[`${S(5)}questione[0].day[0]`] = money(d.partial.cents);
        if (d.partial.on) v[`${S(5)}questione[0].date[0]`] = toLease(d.partial.on);
        if (d.partial.from) v[`${S(5)}questione[0].RWFrom[0]`] = toLease(d.partial.from);
        if (d.partial.to) v[`${S(5)}questione[0].RWTO[0]`] = toLease(d.partial.to);
    }
    const sv = `${S(6)}suggestions[0].service[0].`;
    const pairs: [YesNo, number][] = [[d.services.gas, 0], [d.services.ac, 1], [d.services.storage, 2], [d.services.laundry, 3], [d.services.guest, 4]];
    for (const [val, i] of pairs) Object.assign(v, yn(sv, val, `yes[${i}]`, `no[${i}]`));
    if (d.services.laundry === 'yes' && d.services.laundryPay) { v[`${sv}charge1[0]`] = d.services.laundryPay === 'free'; v[`${sv}payperuse1[0]`] = d.services.laundryPay === 'per-use'; }
    if (d.services.guest === 'yes' && d.services.guestPay) { v[`${sv}charge2[0]`] = d.services.guestPay === 'free'; v[`${sv}payperuse2[0]`] = d.services.guestPay === 'per-use'; }
    d.otherServices.slice(0, 3).forEach((o, i) => {
        v[`${sv}other[${i}].specify[0]`] = o.what;
        Object.assign(v, yn(`${sv}other[${i}].`, o.included));
    });
    const ut = `${S(6)}utilities[0].`;
    (['electricity', 'heat', 'water'] as const).forEach((k, i) => {
        const who = d.utilities[k];
        if (who) { v[`${ut}Landlord[${i}]`] = who === 'landlord'; v[`${ut}tenant[${i}]`] = who === 'tenant'; }
    });
    return v;
}

/** Lease fields shipped read-only that the dynamic form unlocks when the matching choice is made (or computes,
 *  like the total). We unlock only these, and only to write the value the choice calls for. */
export const LEASE_UNLOCK = [
    'section3[0].question1[0].email[0]', 'section3[0].question2[0].comment[0]', 'section4[0].question2[0].date[0]',
    'section4[0].question2[0].specify[0]', 'section5[0].specify[0]', 'section5[0].Table1[0].Row6[0].totalcost[0]',
    'section6[0].suggestions[0].service[0].charge1[0]', 'section6[0].suggestions[0].service[0].payperuse1[0]',
    'section6[0].suggestions[0].service[0].charge2[0]', 'section6[0].suggestions[0].service[0].payperuse2[0]',
];

/** Statutory limits checked before download (RTA s. 106: a rent deposit may not exceed one period's rent, or one
 *  month's rent if the period is longer than a month). */
export function leaseWarnings(d: LeaseData): string[] {
    const w: string[] = [];
    if (d.deposit && d.deposit > leaseTotal(d)) w.push('deposit-too-high');
    if (d.tenants.length > 4) w.push('too-many-tenants');
    if (d.extras.length > 3) w.push('too-many-extras');
    if (d.term === 'fixed' && d.start && d.end && d.end <= d.start) w.push('end-before-start');
    return w;
}
