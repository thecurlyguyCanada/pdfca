/**
 * Exam-agnostic quiz engine types. An exam is config (content/exams/<exam>.json) + blueprint
 * (content/blueprints/<exam>.json) + a bank folder (content/banks/<exam>/). Adding an exam (e.g. a US CNA bank) needs
 * no code change. Schema reference: docs/packs/AUTHORING.md.
 */

export type LocaleKey = 'en' | 'fr';
export type Loc = { en: string; fr?: string };

export const t = (l: Loc | undefined, lang: LocaleKey): string => (l ? (lang === 'fr' && l.fr ? l.fr : l.en) : '');
/** True when French was requested but the item only has English. */
export const missingFr = (l: Loc | undefined, lang: LocaleKey) => lang === 'fr' && !!l && !l.fr;

export interface Option { id: string; text: Loc; rationale?: Loc }
export interface Reference { title: string; publisher?: string; url: string; section?: string; accessed?: string }
export interface Review { status: 'draft' | 'approved' | 'rejected' | 'changes'; reviewerId: string | null; reviewedAt: string | null; notes: string | null }
export interface Exhibit { title: Loc; text?: Loc; table?: Loc[][] }

export type ItemType = 'mcq' | 'sata' | 'ordered' | 'matrix' | 'cloze' | 'highlight' | 'bowtie' | 'calc';
export type Ncjmm = 'recognize-cues' | 'analyze-cues' | 'prioritize-hypotheses' | 'generate-solutions' | 'take-action' | 'evaluate-outcomes';

interface Base {
    id: string;
    exam: string;
    category: string;
    difficulty: 1 | 2 | 3;
    stem: Loc;
    rationale: Loc;
    references: Reference[];
    review: Review;
    author: string;
    version: number;
    exhibit?: Exhibit;
    caseId?: string;
    ncjmm?: Ncjmm;
}

export interface McqItem extends Base { type: 'mcq'; options: Option[]; answer: string }
export interface SataItem extends Base { type: 'sata'; options: Option[]; answer: string[] }
export interface OrderedItem extends Base { type: 'ordered'; options: Option[]; answer: string[] }
export interface MatrixItem extends Base { type: 'matrix'; rows: Option[]; columns: Option[]; multi?: boolean; answer: Record<string, string | string[]> }
export interface ClozeBlank { id: string; options: Option[]; answer: string; rationale: Loc }
export interface ClozeItem extends Base { type: 'cloze'; template: Loc; blanks: ClozeBlank[] }
export interface Segment { id: string; text: Loc; selectable?: boolean; rationale?: Loc }
export interface HighlightItem extends Base { type: 'highlight'; segments: Segment[]; answer: string[] }
export interface BowtieItem extends Base {
    type: 'bowtie';
    bowtie: { conditions: Option[]; actions: Option[]; parameters: Option[] };
    answer: { condition: string; actions: string[]; parameters: string[] };
}
export interface CalcItem extends Base { type: 'calc'; answer: { value: number; tolerance: number; unit: string } }

export type Item = McqItem | SataItem | OrderedItem | MatrixItem | ClozeItem | HighlightItem | BowtieItem | CalcItem;

export interface CaseStudy { id: string; title: Loc; tabs: { id: string; label: Loc; content: Loc }[] }

/** A learner's answer, by item type. */
export type Response =
    | { type: 'mcq'; value: string | null }
    | { type: 'sata'; value: string[] }
    | { type: 'ordered'; value: string[] }
    | { type: 'matrix'; value: Record<string, string | string[]> }
    | { type: 'cloze'; value: Record<string, string> }
    | { type: 'highlight'; value: string[] }
    | { type: 'bowtie'; value: { condition: string | null; actions: string[]; parameters: string[] } }
    | { type: 'calc'; value: string };

export type ScoringRule = 'plus-minus' | 'zero-one' | 'all-or-nothing';

export interface ExamConfig {
    id: string;
    name: Loc;
    longName: Loc;
    slug: { en: string; fr: string };
    blueprint: string;
    product: string;
    itemTypes: ItemType[];
    requiredLocales: LocaleKey[];
    frStatus: 'required' | 'planned';
    scoring?: Partial<Record<ItemType, ScoringRule>>;
    mock: { items: number; minutes: number; adaptive: boolean; note: Loc };
    diagnostic: { items: number };
    launch: { targetItems: number; minApprovedItems: number };
    skillsChecklists?: boolean;
}

export interface BlueprintCategory { id: string; name: Loc; weight: number; group?: string; range?: [number, number]; vlo?: number }
export interface Blueprint {
    exam: string;
    title: string;
    publisher: string;
    effective: string;
    sources: { title: string; url: string }[];
    checked: string;
    weightSource: 'published' | 'pdfcanada';
    note: string;
    categories: BlueprintCategory[];
}

export interface Bank { items: Item[]; cases: CaseStudy[] }

/** One answered item. Kept small: thousands are stored per learner. */
export interface Attempt {
    id: string;
    /** 1 when fully correct. */
    ok: 0 | 1;
    earned: number;
    max: number;
    /** Epoch ms. */
    t: number;
    mode: 'diag' | 'practice' | 'mock' | 'review';
    cat: string;
}
