# Drafting brief for question-writing agents

You are drafting original practice questions for an independent Canadian exam-prep product. A licensed RN/RPN will
review every item before it is published, so write for that reviewer: accurate, current, Canadian, and
traceable to the source you cite.

## Read first

1. `docs/packs/AUTHORING.md`: the item schema and the rules. They are binding.
2. `content/exams/<exam>.json` (allowed item types, required locales) and `content/blueprints/<exam>.json`
   (category IDs and what they cover).
3. `content/banks/nacc-psw/safety-ipac-00.json`: one finished example item (shape only).

## How to work

1. **Research before writing.** For your categories, use WebSearch/WebFetch to open public, citable sources and
   note the exact URLs you actually opened. Good sources:
   - Open RN textbooks (`wtcs.pressbooks.pub/nursingfundamentals`, `/nursingskills`, `/pharmacology`,
     `/nursingmhcc`, `/nursingmpc`, `/nursingadvancedskills`, `/healthpromotion`).
   - OpenStax nursing books (`openstax.org/details/books/…`: fundamentals-nursing, clinical-nursing-skills,
     pharmacology-nurses, medical-surgical-nursing, maternal-newborn-nursing, psychiatric-mental-health,
     population-health-nurses).
   - BCcampus open textbooks (`opentextbc.ca`), including the health care assistant and nursing titles.
   - Canadian public guidance: Public Health Ontario, PHAC/Canada.ca (Canadian Immunization Guide, IPC
     guidance), Health Canada, Diabetes Canada clinical practice guidelines, Hypertension Canada, Heart & Stroke,
     ISMP Canada, RNAO best-practice guidelines, Canadian Hospice Palliative Care Association, Alzheimer Society
     of Canada, CNO and BCCNM practice standards, and Ontario laws at `ontario.ca/laws` (Health Care Consent Act,
     1996; Fixing Long-Term Care Act, 2021; Retirement Homes Act, 2010; PHIPA; Substitute Decisions Act, 1992).
   - For PSW items, also the Ontario PSW Training Standard (Jan 2022):
     https://files.ontario.ca/mcu-personal-support-worker-jan2022-41469-en-2022-03-31.pdf
   - You may read the public test plan PDFs to see which topics a category covers, but never copy their
     wording or sample items, and never cite nclex.com, rexpn.com, ncsbn.org or any question bank as a
     reference. `scripts/packs/qa.mjs` rejects those hosts.
2. **Write items** in JSON files named exactly as assigned. Write at most 25 items per file.
3. **Validate after every file:** `node scripts/packs/qa.mjs --exam <exam>`. Fix every error that mentions
   your files before moving on. Ignore errors in files you do not own, and never edit them.
4. Do not run git, do not touch any other file, and do not install anything.

## Quality bar

- **Spread across the topics.** Cover the whole category, not ten variations on one fact. Before writing, list
  12–25 subtopics for your category and spread items across them.
- **Make each item test something.** Use a short clinical scenario where it fits (who, where, what you
  observe), then ask for the best, first, priority or most appropriate action, or the expected finding.
  Mix difficulties: about 30% level 1, 45% level 2, 25% level 3.
- **Distractors** must be plausible and the same length and style as the key. Never use "all of the above" or
  "none of the above". For `mcq`, spread the correct answer evenly across a, b, c and d; do not favour one letter.
- **Rationales:** for every option, say why it is right or wrong in 1–3 sentences. The item `rationale` gives
  the teaching point: the principle, rule or guideline the learner should remember.
- **References:** every item gets at least one reference, with its title, publisher, URL (one you actually
  opened) and `"accessed": "2026-12-05"`. Add a `section` (chapter or heading) when you know it. Never invent a
  URL, chapter or guideline.
- **Canadian content:**
  - SI units: mmol/L, µmol/L, g/L, kg, cm, °C.
  - Canadian generic drug names, for example acetaminophen.
  - Canadian roles: PSW, RPN/LPN, RN, NP, substitute decision-maker (SDM), power of attorney for personal care.
  - Canadian law and organizations.
  - Use the current Ontario law: the Fixing Long-Term Care Act, 2021 replaced the Long-Term Care Homes Act, 2007.
- **Scope of practice:**
  - PSW items stay within the PSW role (report to the nurse or supervisor; follow the care plan; no
    assessment or diagnosis).
  - REx-PN items stay within RPN/LPN scope.
  - NCLEX items are at RN entry-to-practice level.
- **Inclusive and safe:** use neutral or varied client names, ages, genders and cultures, with no stereotypes.
  Show person-first language and respect for culture, Indigenous clients (cultural safety), 2SLGBTQI+ clients
  and francophone clients' language rights.
- **If you are not certain a fact is current**, still write the item, but put
  `"notes": "CHECK: <what to verify>"` in `review`, so the nurse checks it first.
- `review` is always `{ "status": "draft", "reviewerId": null, "reviewedAt": null, "notes": null-or-CHECK }`,
  `author` is `"llm-draft"`, and `version` is `1`.

## French (REx-PN only, and anywhere else `fr` is written)

- Write natural Canadian French, not a word-for-word translation.
  - Use "infirmière auxiliaire autorisée (IAA)" for the RPN/LPN, "infirmière autorisée (IA)" for the RN,
    "préposé(e) aux services de soutien à la personne (PSSP)" for the PSW, and "mandataire spécial"
    for the SDM.
  - Write "client(e)" or "personne", and SI units with a comma decimal and a space before the unit
    ("2,5 mL", "37,8 °C").
- Keep the option meaning identical across languages, and keep the option IDs and answer the same.
- The 2027 REx-PN French test plan (https://www.rexpn.com/files/2027_RExPN-TestPlan-fr-CA.pdf) shows the
  official category names. Use it for terminology only.

## Final report

When done, reply with:
- your files and how many items each holds;
- the subtopics you covered;
- the answer-letter distribution for `mcq`;
- the number of items you flagged `CHECK`;
- confirmation that `qa.mjs` shows no errors in your files.
