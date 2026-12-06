# Pack A question authoring guide

Every question in `content/banks/<exam>/` follows this guide. `npm run packs:qa` checks it, and the build and CI
fail on any structural error.

## Non-negotiable rules

1. **100% original.** Never copy, scrape, paraphrase or "reconstruct" live or recalled exam questions, official
   sample/practice questions (NCSBN, REx-PN, NACC), or any commercial or free question bank (UWorld, Kaplan, Archer,
   ATI, HESI, Nurseslabs, Quizlet, Course Hero, etc.). Write from the public test plan category plus clinical facts
   in a public, citable source.
2. **Every item cites at least one public source that was actually opened**, with a working `https://` URL: open
   textbooks (Open RN, OpenStax, BCcampus), public guidelines (PHAC, Public Health Ontario, Health Canada,
   Diabetes Canada, Hypertension Canada, Heart & Stroke, RNAO best-practice guidelines, ISMP Canada), regulator
   practice standards (CNO, BCCNM), and Ontario legislation (ontario.ca/laws). Do not cite exam owners' sample items
   or any question bank.
3. **Canadian context.** SI units (mmol/L, µmol/L, g/L, kg, °C), Canadian generic drug names (acetaminophen, not
   paracetamol or Tylenol), Canadian legislation and roles (RPN/LPN, RN, PSW, substitute decision-maker, Fixing
   Long-Term Care Act, 2021; Health Care Consent Act, 1996; PHIPA).
4. **No review, no publish.** Drafts are `"review": { "status": "draft" }`. Only a licensed RN/RPN listed in
   `content/packs/reviewers.json` may set `"status": "approved"`, with their `reviewerId` and `reviewedAt` date.
   Production serves only approved items.
5. **Never promise a pass.** No "guaranteed", "recalled", "actual exam question" or "real exam" wording.

## File layout

- `content/banks/<exam>/<category>-<nn>.json`: a JSON array of items, at most 30 items per file.
- `content/banks/nclex-rn/cases-<nn>.json`: case-study scenarios (see below).
- IDs: `<exam>-<category>-<nnn>` (for example `nacc-psw-safety-ipac-014`), unique within the exam.

## Item fields (all types)

| Field | Required | Notes |
|---|---|---|
| `id` | yes | see above |
| `exam` | yes | `nacc-psw`, `rex-pn` or `nclex-rn` |
| `type` | yes | one of the exam's `itemTypes` in `content/exams/<exam>.json` |
| `category` | yes | a category `id` from `content/blueprints/<exam>.json` |
| `difficulty` | yes | 1 = recall/understand, 2 = apply, 3 = analyze/prioritize (author estimate; recalibrated from learner stats) |
| `stem` | yes | localized string `{ "en": "…", "fr": "…" }` |
| `rationale` | yes | localized: the teaching point of the whole item |
| `references` | yes | `[{ "title", "publisher", "url", "section"?, "accessed": "YYYY-MM-DD" }]` |
| `review` | yes | `{ "status": "draft", "reviewerId": null, "reviewedAt": null, "notes": null }` |
| `author` | yes | `"llm-draft"` for machine drafts, or the writer's ID |
| `version` | yes | integer, bump on every content change after review |
| `exhibit` | no | `{ "title": L, "text": L }` or `{ "title": L, "table": [[L, L], …] }` (first row is the header) |
| `caseId`, `ncjmm` | NCLEX case items | `ncjmm`: `recognize-cues`, `analyze-cues`, `prioritize-hypotheses`, `generate-solutions`, `take-action`, `evaluate-outcomes` |

`L` = localized string. `en` is always required; `fr` is required for every REx-PN item.

## Type-specific fields

Options: `{ "id": "a", "text": L, "rationale": L }`. Every option has its own rationale saying why it is right or
wrong.

- **`mcq`**: 4 options; `"answer": "b"`.
- **`sata`** (select all that apply): 5–6 options; `"answer": ["a", "c", "e"]` (2+ correct, never all).
- **`ordered`**: 4–6 options; `"answer"` lists every option ID in the correct order.
- **`matrix`**: `"rows": [{ "id": "r1", "text": L, "rationale": L }]`, `"columns": [{ "id": "c1", "text": L }]`,
  `"multi": false`, `"answer": { "r1": "c2", … }` (with `"multi": true` each value is an array).
- **`cloze`** (drop-down): `"template": L` containing `[[b1]]`, `[[b2]]` placeholders;
  `"blanks": [{ "id": "b1", "options": [{ "id": "a", "text": L }], "answer": "a", "rationale": L }]`.
- **`highlight`**: `"segments": [{ "id": "s1", "text": L, "selectable": true, "rationale": L }]` (non-selectable
  segments are plain text and need no rationale); `"answer": ["s2", "s5"]`.
- **`bowtie`**: `"bowtie": { "conditions": [opt×4], "actions": [opt×5], "parameters": [opt×5] }`,
  `"answer": { "condition": "c2", "actions": ["a1", "a4"], "parameters": ["p2", "p3"] }`.
- **`calc`**: `"answer": { "value": 2.5, "tolerance": 0.05, "unit": "mL" }`; the `rationale` shows the working.

## Case studies (NCLEX-RN)

`cases-<nn>.json` is an array of `{ "id": "nclex-rn-case-001", "title": L, "tabs": [{ "id": "notes", "label": L,
"content": L }] }`. Six items share its `caseId`, one per NCJMM step in order, and may each add an `exhibit`
showing what changed.

## Review workflow (licensed RN/RPN)

First add the reviewer to `content/packs/reviewers.json`:
`[{ "id": "RN-001", "name": "…", "credential": "RN", "registration": "<regulator registration number>", "regulator": "CNO" }]`.
The export lists drafts and items marked `changes` by default (`--status all` for everything, `--category <id>` to
split the work). The import refuses an item whose `version` changed after export, needs a note for `changes` and
`reject`, and writes nothing if any row has a problem; `--dry-run` shows what it would do.

1. `npm run packs:review-export -- --exam nacc-psw` writes `review/nacc-psw.html` (readable, printable, with every
   rationale and reference) and `review/nacc-psw.csv`.
2. The reviewer marks each row `approve`, `reject` or `changes` (with a note) in the CSV.
3. `npm run packs:review-import -- --exam nacc-psw --reviewer RN-001 --file review/nacc-psw.csv` writes the
   decisions into the bank (`approved` items get `reviewerId` and `reviewedAt`).
4. `npm run packs:qa` must pass, then commit.
