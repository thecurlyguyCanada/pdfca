/**
 * Fills the real official PDFs and reads the values back. The forms are not in the repo (we never re-host them):
 * download them and point LTB_FORMS_DIR at the folder, e.g.
 *   LTB_FORMS_DIR=~/ltb npx vitest run tests/packs/landlord-forms.test.ts
 * Expected file names: N4.pdf, N9.pdf, N12.pdf, Fr_N4.pdf, Fr_N9.pdf, Fr_N12.pdf, lease_static.pdf
 * (2229e_standard-lease_static.pdf from the Ontario Central Forms Repository).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { inspectForm, fillForm } from '@/utils/pdfFormFill';
import { detectForm, resolve, n4Values, n9Values, n12Values, leaseValues, LEASE_UNLOCK, type LeaseData, type FormId, type Value } from '@/lib/landlord/forms';

const DIR = process.env.LTB_FORMS_DIR;
const file = (n: string) => (DIR ? path.join(DIR, n) : '');
const have = (n: string) => !!DIR && fs.existsSync(file(n));

const addr = { unit: '2', number: '15', street: 'Elm Street', city: 'Ottawa', postal: 'k1a 0b1' };
const signer = { first: 'Ana', last: 'Silva', phone: '613-555-0100', rep: false, date: '2027-03-03' };

const lease: LeaseData = {
    landlord: 'Ana Silva', tenants: [{ last: 'Roy', first: 'Marc' }, { last: 'Roy', first: 'Julie' }],
    unit: addr, parking: '1 outdoor space, rear lot', condo: 'no',
    notice: { ...addr, po: '', province: 'ON' }, emailOk: 'yes', emails: 'ana@example.com', contactOk: 'no', contact: '',
    start: '2027-04-01', term: 'fixed', end: '2028-03-31', termOther: '',
    rentDay: 'first', rentEach: 'month', rentEachOther: '', base: 180000, parkingRent: 5000, extras: [{ what: 'Storage locker', cents: 2500 }],
    payableTo: 'Ana Silva', methods: 'E-transfer', partial: null, nsf: 2000,
    services: { gas: 'no', ac: 'yes', storage: 'yes', laundry: 'yes', laundryPay: 'per-use', guest: 'no', guestPay: '' },
    otherServices: [], servicesNote: '', utilities: { electricity: 'tenant', heat: 'landlord', water: 'landlord' }, utilitiesNote: 'Tenant sets up hydro account.',
    discount: '', deposit: 185000, keyDeposit: null, keyNote: '', smoking: '', insurance: true, additionalTerms: false, signDate: '2027-03-15',
};

const cases: [string, FormId, Record<string, Value>][] = [
    ['N4.pdf', 'n4', n4Values({ tenants: 'Marc Roy', landlords: 'Ana Silva', address: addr, termination: '2027-03-10', rows: [{ from: '2027-03-01', to: '2027-03-31', charged: 180000, paid: 50000 }], signer })],
    ['Fr_N4.pdf', 'n4', n4Values({ tenants: 'Marc Roy', landlords: 'Ana Silva', address: addr, termination: '2027-03-10', rows: [{ from: '2027-03-01', to: '2027-03-31', charged: 180000, paid: 0 }], signer })],
    ['N12.pdf', 'n12', n12Values({ tenants: 'Marc Roy', landlords: 'Ana Silva', address: addr, termination: '2027-09-30', reason: 1, occupant: 'Ana Silva', relation: 1, caregiver: false, signer })],
    ['Fr_N12.pdf', 'n12', n12Values({ tenants: 'Marc Roy', landlords: 'Ana Silva', address: addr, termination: '2027-09-30', reason: 2, occupant: 'Léa Côté', relation: 3, caregiver: true, signer: { ...signer, rep: true } })],
    ['N9.pdf', 'n9', n9Values({ landlords: 'Ana Silva', tenants: 'Marc Roy', address: '2-15 Elm Street, Ottawa ON K1A 0B1', termination: '2027-06-30', signer })],
    ['Fr_N9.pdf', 'n9', n9Values({ landlords: 'Ana Silva', tenants: 'Marc Roy', address: '2-15, rue Elm, Ottawa (Ontario) K1A 0B1', termination: '2027-06-30', signer })],
    ['lease_static.pdf', 'lease', leaseValues(lease)],
];

describe.skipIf(!DIR)('official forms', () => {
    for (const [name, form, values] of cases) {
        it.skipIf(!have(name))(`${name}: detected, every field found, values written`, async () => {
            const bytes = new Uint8Array(fs.readFileSync(file(name)));
            const ins = await inspectForm(bytes);
            const names = ins.fields.map((f) => f.name);
            expect(detectForm(names)).toBe(form);
            const r = resolve(names, values);
            expect(r.missing).toEqual([]);
            const out = await fillForm(bytes, r.values, { flatten: false, unlock: form === 'lease' ? LEASE_UNLOCK : undefined });
            expect(out.skipped).toEqual([]);
            const back = await inspectForm(out.bytes);
            for (const [k, v] of Object.entries(r.values)) {
                const f = back.fields.find((x) => x.name === k)!;
                if (typeof v === 'string' && f.kind !== 'radio') expect(String(f.value)).toBe(v.slice(0, f.maxLength ?? 9999));
                if (typeof v === 'boolean') expect(f.value).toBe(v);
                if (f.kind === 'radio') expect(f.value).toBe(v);
            }
        }, 30_000);
    }
});
