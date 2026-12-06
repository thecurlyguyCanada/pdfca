/**
 * Ontario LTB notice dates. Pure functions over ISO dates ("2026-03-03"), computed in UTC so time zones never shift
 * a day.
 *
 * Sources (read 2026-12-06; keep this list current when the LTB updates its forms):
 * - N4 form (2026/09) and N4 instructions (updated 2026-09-21): the termination date "must be at least 7 days after
 *   the landlord gives you the notice"; the earliest day to give it is the day after the rent was due; "do not
 *   include the date you are giving the notice"; courier: "add one business day"; mail or Xpresspost: "add five
 *   days". Worked example: handed March 3 → March 10; mailed March 3 → March 15.
 * - N12 form (2026/10) and N12 instructions (updated 2026-09-21): at least 60 days; the last day of a rental period;
 *   not before the end of a fixed term; one month's rent compensation by the termination date unless Reason 1 and
 *   at least 120 days' notice. Worked example: monthly, rent on the 1st, handed August 1 → September 30; mailed
 *   August 1 → October 31.
 * - N9 form (v. 01/04/2022): 60 days (28 for daily or weekly tenancies), last day of a rental period, not before the
 *   end of a fixed term; end of February if given by January 1, end of March if given by February 1; 10 days if
 *   the landlord gave an N12 or N13 (no end-of-period rule).
 * - LTB Rules of Procedure (updated 2026-09-21): r. 1.12–1.13 calendar days, exclude the first day and include the
 *   last; r. 1.15 a notice may take effect on a holiday; r. 3.1(8) email only with written consent; r. 3.9 deemed
 *   service (hand: that day; mail: fifth day after mailing; courier: the day after it was given to the courier, or
 *   the next day that is not a holiday; email: the day sent; fax: the date on the confirmation).
 *
 * Where a source is silent (mailbox or mail slot; email sent late in the evening) we pick the later date. A
 * termination date later than the minimum is always valid; an early one makes the notice void.
 */

export type Iso = string; // YYYY-MM-DD

const DAY = 86_400_000;
const parse = (d: Iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
    if (!m) throw new Error(`bad date ${d}`);
    return Date.UTC(+m[1], +m[2] - 1, +m[3]);
};
const fmt = (t: number): Iso => new Date(t).toISOString().slice(0, 10);

export const isIso = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && fmt(parse(d)) === d;
export const addDays = (d: Iso, n: number): Iso => fmt(parse(d) + n * DAY);
export const daysBetween = (a: Iso, b: Iso) => Math.round((parse(b) - parse(a)) / DAY);
export const weekday = (d: Iso) => new Date(parse(d)).getUTCDay(); // 0 Sunday … 6 Saturday
export const maxIso = (a: Iso, b: Iso) => (a > b ? a : b);
const ymd = (d: Iso) => d.split('-').map(Number) as [number, number, number];
const make = (y: number, m: number, day: number): Iso => fmt(Date.UTC(y, m - 1, day));
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const lastDayOfMonth = (d: Iso) => { const [y, m] = ymd(d); return make(y, m, daysInMonth(y, m)); };

/** dd/mm/yyyy, the format printed on LTB forms. */
export const toLtb = (d: Iso) => { const [y, m, day] = ymd(d); return `${String(day).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`; };
/** yyyy/mm/dd, the format printed on the Ontario standard lease. */
export const toLease = (d: Iso) => d.replace(/-/g, '/');

// ---------- Holidays ----------

function easter(y: number): Iso { // Anonymous Gregorian algorithm
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return make(y, month, day);
}
const nthWeekday = (y: number, m: number, wd: number, n: number) => {
    const first = weekday(make(y, m, 1));
    return make(y, m, 1 + ((wd - first + 7) % 7) + (n - 1) * 7);
};
const mondayBefore = (y: number, m: number, day: number) => { // Victoria Day: the Monday before May 25
    const d = make(y, m, day);
    return addDays(d, -(((weekday(d) - 1 + 7) % 7) || 7));
};

/**
 * Days the LTB's offices may be closed in year y, besides weekends (r. 1.1: "holiday" means a Saturday, Sunday or
 * other day the LTB's offices are closed). Ontario's public holidays plus Easter Monday, Civic Holiday and
 * September 30, which some provincial offices close for. When a fixed holiday falls on a weekend the next Monday
 * (and Tuesday, for Christmas and Boxing Day) is added. Extra days can only make a courier date later, which is
 * the safe direction.
 */
export function ltbHolidays(y: number): Set<Iso> {
    const out = new Set<Iso>();
    const fixed = (m: number, day: number) => {
        const d = make(y, m, day);
        out.add(d);
        const wd = weekday(d);
        if (wd === 6) out.add(addDays(d, 2));
        if (wd === 0) out.add(addDays(d, 1));
    };
    fixed(1, 1); fixed(7, 1); fixed(9, 30); fixed(12, 25); fixed(12, 26);
    const xmas = weekday(make(y, 12, 25));
    if (xmas === 5 || xmas === 6) { out.add(make(y, 12, 28)); }
    if (xmas === 6 || xmas === 0) { out.add(make(y, 12, 27)); out.add(make(y, 12, 28)); }
    const e = easter(y);
    out.add(addDays(e, -2)); out.add(addDays(e, 1));
    out.add(nthWeekday(y, 2, 1, 3)); // Family Day
    out.add(mondayBefore(y, 5, 25)); // Victoria Day
    out.add(nthWeekday(y, 8, 1, 1)); // Civic Holiday
    out.add(nthWeekday(y, 9, 1, 1)); // Labour Day
    out.add(nthWeekday(y, 10, 1, 2)); // Thanksgiving
    return out;
}
export const isLtbHoliday = (d: Iso) => { const wd = weekday(d); return wd === 0 || wd === 6 || ltbHolidays(ymd(d)[0]).has(d); };
export const nextNonHoliday = (d: Iso) => { let x = d; while (isLtbHoliday(x)) x = addDays(x, 1); return x; };

// ---------- Service ----------

export type Service = 'hand' | 'mailbox' | 'mail' | 'courier' | 'email' | 'fax';
export const SERVICES: Service[] = ['hand', 'mailbox', 'mail', 'courier', 'email', 'fax'];

export interface Deemed { date: Iso; note: 'same-day' | 'mail-5' | 'courier-next' | 'email-late' | 'fax-receipt' }

/**
 * The day the notice counts as given. `late` = sent by email after 5 p.m.: the rules say the day it was sent; we
 * count the next day to be safe.
 */
export function deemedGiven(sent: Iso, how: Service, late = false): Deemed {
    switch (how) {
        case 'mail': return { date: addDays(sent, 5), note: 'mail-5' };
        case 'courier': return { date: nextNonHoliday(addDays(sent, 1)), note: 'courier-next' };
        case 'email': return late ? { date: addDays(sent, 1), note: 'email-late' } : { date: sent, note: 'same-day' };
        case 'fax': return { date: sent, note: 'fax-receipt' };
        default: return { date: sent, note: 'same-day' };
    }
}

// ---------- Rental periods ----------

export type Period =
    | { kind: 'monthly'; day: number } // rent due on this day of the month (1–31; clamped in short months)
    | { kind: 'weekly'; weekday: number } // rent due on this weekday (0 Sunday … 6 Saturday)
    | { kind: 'daily' };

const monthStart = (y: number, m: number, day: number) => make(y, m, Math.min(day, daysInMonth(y, m)));

/** True when d is the last day of a rental period (the day before rent is next due). */
export function isPeriodEnd(d: Iso, p: Period): boolean {
    const next = addDays(d, 1);
    if (p.kind === 'daily') return true;
    if (p.kind === 'weekly') return weekday(next) === p.weekday;
    const [y, m] = ymd(next);
    return monthStart(y, m, p.day) === next;
}

/** The first period end on or after d. */
export function periodEndOnOrAfter(d: Iso, p: Period): Iso {
    let x = d;
    for (let i = 0; i < 40; i++) { if (isPeriodEnd(x, p)) return x; x = addDays(x, 1); }
    throw new Error('no period end found');
}

/** Rent periods starting from the period containing `from`, for the rent table on the N4. */
export function periodsFrom(from: Iso, p: Period, count: number): { from: Iso; to: Iso }[] {
    const out: { from: Iso; to: Iso }[] = [];
    let start = from;
    if (p.kind !== 'daily') { while (!isPeriodEnd(addDays(start, -1), p)) start = addDays(start, -1); }
    for (let i = 0; i < count; i++) {
        const end = periodEndOnOrAfter(start, p);
        out.push({ from: start, to: end });
        start = addDays(end, 1);
    }
    return out;
}

// ---------- Notices ----------

export interface NoticeResult {
    /** The day the notice counts as given. */
    given: Iso;
    /** Earliest valid termination date. */
    earliest: Iso;
    /** Minimum days counted (after the given date). */
    days: number;
    rule: string;
    errors: string[];
}

/** N4: rent due on `due`, notice sent on `sent`. */
export function n4(opts: { due: Iso; sent: Iso; how: Service; late?: boolean }): NoticeResult & { earliestSend: Iso } {
    const errors: string[] = [];
    const earliestSend = addDays(opts.due, 1);
    if (opts.sent < earliestSend) errors.push('n4-too-early');
    const g = deemedGiven(opts.sent, opts.how, opts.late);
    return { given: g.date, earliest: addDays(g.date, 7), days: 7, rule: 'n4-7', errors, earliestSend };
}

/** End-of-period notices (N12, N9): at least `days` after given, on a period end, not before a fixed term ends. */
function endOfPeriod(given: Iso, days: number, p: Period, fixedEnd?: Iso): Iso {
    const min = addDays(given, days);
    if (fixedEnd && min <= fixedEnd) return fixedEnd;
    return periodEndOnOrAfter(min, p);
}

export interface N12Result extends NoticeResult {
    /** Date the one-month compensation must be paid by (the termination date), or null when not owed. */
    compensationBy: Iso | null;
    /** Earliest termination date that avoids compensation for Reason 1 (120 days), on a period end. */
    noCompensationFrom: Iso | null;
}

export function n12(opts: { sent: Iso; how: Service; late?: boolean; period: Period; fixedEnd?: Iso; reason: 1 | 2; chosen?: Iso }): N12Result {
    const errors: string[] = [];
    const g = deemedGiven(opts.sent, opts.how, opts.late);
    const earliest = endOfPeriod(g.date, 60, opts.period, opts.fixedEnd);
    const termination = opts.chosen ?? earliest;
    if (opts.chosen) {
        if (opts.chosen < earliest) errors.push('too-soon');
        else if (!isPeriodEnd(opts.chosen, opts.period) && opts.chosen !== opts.fixedEnd) errors.push('not-period-end');
        if (opts.fixedEnd && opts.chosen < opts.fixedEnd) errors.push('before-fixed-end');
    }
    const noCompensationFrom = opts.reason === 1 ? endOfPeriod(g.date, 120, opts.period, opts.fixedEnd) : null;
    const exempt = opts.reason === 1 && daysBetween(g.date, termination) >= 120;
    return { given: g.date, earliest, days: 60, rule: 'n12-60', errors, compensationBy: exempt ? null : termination, noCompensationFrom };
}

export type N9Case = 'standard' | 'after-n12-n13';

export function n9(opts: { sent: Iso; how: Service; late?: boolean; period: Period; fixedEnd?: Iso; case?: N9Case; chosen?: Iso }): NoticeResult & { febMarRule: boolean } {
    const errors: string[] = [];
    const g = deemedGiven(opts.sent, opts.how, opts.late);
    if (opts.case === 'after-n12-n13') {
        const earliest = addDays(g.date, 10);
        if (opts.chosen && opts.chosen < earliest) errors.push('too-soon');
        return { given: g.date, earliest, days: 10, rule: 'n9-10', errors, febMarRule: false };
    }
    const short = opts.period.kind !== 'monthly';
    const days = short ? 28 : 60;
    let earliest = endOfPeriod(g.date, days, opts.period, opts.fixedEnd);
    let febMarRule = false;
    // Special rule for 60-day tenancies: end of February if given by January 1; end of March if given by February 1.
    if (!short && (!opts.fixedEnd || opts.fixedEnd < g.date)) {
        const [y, m, d] = ymd(g.date);
        const year = m === 12 ? y + 1 : y;
        const cands: Iso[] = [];
        if ((m === 12) || (m === 1 && d === 1)) cands.push(lastDayOfMonth(make(year, 2, 1)));
        if ((m === 12) || m === 1 || (m === 2 && d === 1)) cands.push(make(year, 3, 31));
        for (const c of cands) {
            if (c < earliest && c > g.date && isPeriodEnd(c, opts.period)) { earliest = c; febMarRule = true; break; }
        }
    }
    if (opts.chosen) {
        if (opts.chosen < earliest) errors.push('too-soon');
        else if (!isPeriodEnd(opts.chosen, opts.period) && opts.chosen !== opts.fixedEnd) errors.push('not-period-end');
    }
    return { given: g.date, earliest, days, rule: short ? 'n9-28' : 'n9-60', errors, febMarRule };
}

// ---------- Money ----------

/** "$1,250.50", "1 250,50" or "1250" → cents; null when it is not an amount. A lone comma before 1–2 final
 *  digits is a decimal comma (French style); otherwise commas are thousands separators. */
export const cents = (s: string): number | null => {
    let t = s.replace(/[\s\u00a0\u202f$]/g, '');
    if (!t.includes('.') && /,\d{1,2}$/.test(t)) t = t.replace(/,(\d{1,2})$/, '.$1');
    t = t.replace(/,/g, '');
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
    return Math.round(parseFloat(t) * 100);
};
export const money = (c: number) => (c / 100).toFixed(2);
