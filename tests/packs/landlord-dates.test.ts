import { describe, expect, it } from 'vitest';
import { addDays, deemedGiven, isPeriodEnd, ltbHolidays, n4, n9, n12, periodEndOnOrAfter, periodsFrom, toLtb, toLease, cents, isIso } from '@/lib/landlord/dates';

const monthly1 = { kind: 'monthly' as const, day: 1 };

describe('LTB worked examples', () => {
    it('N4 instructions: handed March 3 → March 10; mailed → March 15', () => {
        expect(n4({ due: '2027-03-01', sent: '2027-03-03', how: 'hand' }).earliest).toBe('2027-03-10');
        expect(n4({ due: '2027-03-01', sent: '2027-03-03', how: 'mail' }).earliest).toBe('2027-03-15');
    });
    it('N12 instructions: monthly, rent on the 1st, handed August 1 → September 30; mailed → October 31', () => {
        expect(n12({ sent: '2027-08-01', how: 'hand', period: monthly1, reason: 2 }).earliest).toBe('2027-09-30');
        expect(n12({ sent: '2027-08-01', how: 'mail', period: monthly1, reason: 2 }).earliest).toBe('2027-10-31');
    });
});

describe('N4', () => {
    it('cannot be given on or before the day rent is due', () => {
        const r = n4({ due: '2027-03-01', sent: '2027-03-01', how: 'hand' });
        expect(r.errors).toContain('n4-too-early');
        expect(r.earliestSend).toBe('2027-03-02');
    });
    it('courier adds one business day, skipping weekends and holidays', () => {
        // Friday 2027-07-02 → next day Saturday → Monday 2027-07-05 → +7
        expect(n4({ due: '2027-07-01', sent: '2027-07-02', how: 'courier' }).given).toBe('2027-07-05');
        expect(n4({ due: '2027-07-01', sent: '2027-07-02', how: 'courier' }).earliest).toBe('2027-07-12');
        // Thursday 2027-12-23 courier → Friday 24th is fine
        expect(deemedGiven('2027-12-23', 'courier').date).toBe('2027-12-24');
        // Thursday 2027-12-24 → 25 Sat, 26 Sun, 27 Mon (Christmas observed), 28 Tue (Boxing Day observed) → Wed 29
        expect(deemedGiven('2027-12-24', 'courier').date).toBe('2027-12-29');
    });
    it('a late email is counted from the next day, to be safe', () => {
        expect(n4({ due: '2027-03-01', sent: '2027-03-03', how: 'email', late: true }).earliest).toBe('2027-03-11');
        expect(n4({ due: '2027-03-01', sent: '2027-03-03', how: 'email' }).earliest).toBe('2027-03-10');
    });
    it('mailbox or mail slot counts the same day', () => {
        expect(n4({ due: '2027-03-01', sent: '2027-03-03', how: 'mailbox' }).earliest).toBe('2027-03-10');
    });
});

describe('N12', () => {
    it('rolls to the end of the rental period', () => {
        // rent on the 15th: periods end on the 14th
        const r = n12({ sent: '2027-01-10', how: 'hand', period: { kind: 'monthly', day: 15 }, reason: 2 });
        expect(r.earliest).toBe('2027-03-14'); // Jan 10 + 60 = Mar 11 → Mar 14
    });
    it('respects a fixed term', () => {
        const r = n12({ sent: '2027-01-10', how: 'hand', period: monthly1, fixedEnd: '2027-08-31', reason: 1 });
        expect(r.earliest).toBe('2027-08-31');
    });
    it('compensation: owed unless Reason 1 with at least 120 days', () => {
        const a = n12({ sent: '2027-08-01', how: 'hand', period: monthly1, reason: 1 });
        expect(a.compensationBy).toBe('2027-09-30');
        expect(a.noCompensationFrom).toBe('2027-11-30'); // Aug 1 + 120 = Nov 29 → Nov 30
        const b = n12({ sent: '2027-08-01', how: 'hand', period: monthly1, reason: 1, chosen: '2027-11-30' });
        expect(b.compensationBy).toBeNull();
        const c = n12({ sent: '2027-08-01', how: 'hand', period: monthly1, reason: 2, chosen: '2027-11-30' });
        expect(c.compensationBy).toBe('2027-11-30');
    });
    it('flags a chosen date that is too soon or not a period end', () => {
        expect(n12({ sent: '2027-08-01', how: 'hand', period: monthly1, reason: 2, chosen: '2027-09-29' }).errors).toContain('too-soon');
        expect(n12({ sent: '2027-08-01', how: 'hand', period: monthly1, reason: 2, chosen: '2027-10-15' }).errors).toContain('not-period-end');
    });
});

describe('N9', () => {
    it('60 days for monthly, 28 for weekly (ending the day before rent day)', () => {
        expect(n9({ sent: '2027-04-10', how: 'hand', period: monthly1 }).earliest).toBe('2027-06-30');
        // weekly rent due Mondays → must end on a Sunday. 2027-04-10 + 28 = 2027-05-08 (Sat) → Sun 2027-05-09
        const w = n9({ sent: '2027-04-10', how: 'hand', period: { kind: 'weekly', weekday: 1 } });
        expect(w.earliest).toBe('2027-05-09');
        expect(w.rule).toBe('n9-28');
    });
    it('February/March rule', () => {
        const jan1 = n9({ sent: '2027-01-01', how: 'hand', period: monthly1 });
        expect(jan1.earliest).toBe('2027-02-28');
        expect(jan1.febMarRule).toBe(true);
        expect(n9({ sent: '2028-01-01', how: 'hand', period: monthly1 }).earliest).toBe('2028-02-29');
        expect(n9({ sent: '2027-02-01', how: 'hand', period: monthly1 }).earliest).toBe('2027-03-31');
        expect(n9({ sent: '2027-01-02', how: 'hand', period: monthly1 }).earliest).toBe('2027-03-31');
        expect(n9({ sent: '2027-02-02', how: 'hand', period: monthly1 }).earliest).toBe('2027-04-30');
        // mailed Dec 28: deemed Jan 2 → no February rule; March rule applies
        expect(n9({ sent: '2026-12-28', how: 'mail', period: monthly1 }).earliest).toBe('2027-03-31');
        // rent on the 15th: rule does not apply (Feb 28 is not a period end)
        expect(n9({ sent: '2027-01-01', how: 'hand', period: { kind: 'monthly', day: 15 } }).febMarRule).toBe(false);
    });
    it('10 days after an N12 or N13, any day', () => {
        expect(n9({ sent: '2027-04-10', how: 'hand', period: monthly1, case: 'after-n12-n13' }).earliest).toBe('2027-04-20');
    });
});

describe('periods and holidays', () => {
    it('clamps rent day 31 in short months', () => {
        const p = { kind: 'monthly' as const, day: 31 };
        expect(isPeriodEnd('2027-02-27', p)).toBe(true); // next period starts Feb 28
        expect(periodEndOnOrAfter('2027-03-01', p)).toBe('2027-03-30');
    });
    it('builds rent periods for the N4 table', () => {
        expect(periodsFrom('2027-03-01', monthly1, 2)).toEqual([{ from: '2027-03-01', to: '2027-03-31' }, { from: '2027-04-01', to: '2027-04-30' }]);
        expect(periodsFrom('2027-03-20', { kind: 'monthly', day: 15 }, 1)).toEqual([{ from: '2027-03-15', to: '2027-04-14' }]);
    });
    it('knows the Ontario holidays', () => {
        const h = ltbHolidays(2027);
        for (const d of ['2027-01-01', '2027-02-15', '2027-03-26', '2027-03-29', '2027-05-24', '2027-07-01', '2027-08-02', '2027-09-06', '2027-10-11', '2027-12-25', '2027-12-27', '2027-12-28']) expect(h.has(d)).toBe(true);
    });
    it('formats', () => {
        expect(toLtb('2027-03-05')).toBe('05/03/2027');
        expect(toLease('2027-03-05')).toBe('2027/03/05');
        expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
        expect(isIso('2027-02-30')).toBe(false);
        expect(cents('$1,250.5')).toBe(125050);
        expect(cents('12,50')).toBe(1250);
        expect(cents('1 250,50 $')).toBe(125050);
        expect(cents('1,250')).toBe(125000);
        expect(cents('abc')).toBeNull();
    });
});
