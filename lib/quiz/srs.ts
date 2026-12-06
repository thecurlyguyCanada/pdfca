/**
 * Spaced repetition (Leitner boxes), run locally. A missed item comes back after 1 day; each correct review moves it
 * up a box (3 days, then 7 days); a correct answer in the last box retires it.
 *
 *   box 0: never missed (not scheduled)   box 1: due +1 d   box 2: due +3 d   box 3: due +7 d   box 4: retired
 */
export interface SrsEntry { box: 0 | 1 | 2 | 3 | 4; due: number; u: number }
export type SrsState = Record<string, SrsEntry>;

const DAY = 86_400_000;
export const INTERVALS: Record<1 | 2 | 3, number> = { 1: 1 * DAY, 2: 3 * DAY, 3: 7 * DAY };

export function updateSrs(state: SrsState, id: string, correct: boolean, now = Date.now()): SrsState {
    const cur = state[id];
    let next: SrsEntry;
    if (!correct) {
        next = { box: 1, due: now + INTERVALS[1], u: now };
    } else if (!cur || cur.box === 0) {
        next = { box: 0, due: 0, u: now };
    } else if (cur.box === 4) {
        next = { ...cur, u: now };
    } else if (cur.due > now) {
        // Answered correctly before it was due (e.g. in practice): keep the schedule, don't promote early.
        next = { ...cur, u: now };
    } else {
        const box = (cur.box + 1) as SrsEntry['box'];
        next = box === 4 ? { box: 4, due: 0, u: now } : { box, due: now + INTERVALS[box as 2 | 3], u: now };
    }
    return { ...state, [id]: next };
}

/** Items due for review now, most overdue first. */
export function dueItems(state: SrsState, now = Date.now()): string[] {
    return Object.entries(state)
        .filter(([, e]) => e.box >= 1 && e.box <= 3 && e.due <= now)
        .sort((a, b) => a[1].due - b[1].due)
        .map(([id]) => id);
}

/** Missed items that are not retired, for "review all wrong answers". */
export const missedItems = (state: SrsState) => Object.entries(state).filter(([, e]) => e.box >= 1 && e.box <= 3).map(([id]) => id);

export const nextDue = (state: SrsState) => Math.min(Infinity, ...Object.values(state).filter((e) => e.box >= 1 && e.box <= 3).map((e) => e.due));

/** Merge two devices' states: the most recently updated entry wins per item. */
export function mergeSrs(a: SrsState, b: SrsState): SrsState {
    const out: SrsState = { ...a };
    for (const [id, e] of Object.entries(b)) if (!out[id] || e.u > out[id].u) out[id] = e;
    return out;
}
