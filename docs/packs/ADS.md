# Google Ads plan for Packs

A starting plan to test with a small budget, not a forecast. Check every keyword's volume and cost in Keyword
Planner before spending money; the lists below are hypotheses.

## Ground rules (policy and honesty)

- **No affiliation claims.** Never write "official", "government", "LTB form service", "NCSBN", "CNO approved" or
  anything suggesting we are a regulator, exam owner or government office. Say what we are: an independent tool.
- **Government documents policy.** Google's *Government documents and official services* policy covers ads that
  help people with government forms. Pack B (LTB forms) and the travel letter fall close to it. Before launch,
  read the current policy for Canada and, if it applies, say in the ad that the official forms are free from the
  government.
- **Trademarks.** NCLEX® is a trademark of NCSBN, and REx-PN and NACC are names of other organizations. Bidding on
  these keywords is generally allowed; using them in ad text can be restricted if the owner complains. Keep ad text
  generic ("RN licensing exam practice") unless Google approves the term.
- **No pass promises, no urgency.** No "guaranteed pass", "last chance", countdowns or "only today". This mirrors the
  site's own rules.
- **Landing pages** are the pack pages themselves. They're indexable, show the price before any click, carry the
  disclaimer and run no AdSense.

## Tracking

1. Create a Google Ads conversion action "Purchase" (value from the tag, counting every conversion). Put its
   `AW-…` ID in `NEXT_PUBLIC_GADS_ID` and its label in `NEXT_PUBLIC_GADS_PURCHASE_LABEL`. The success page fires it
   with the real value and transaction ID (`lib/packs/client/analytics.ts`).
2. Link GA4 (`NEXT_PUBLIC_GA4_ID`) and import `begin_checkout` as a secondary conversion, to observe only.
3. The tags load only on pack pages. The free tools stay untracked by ads.

## Campaigns

One Search campaign per pack, Canada only, with separate English and French ad groups. Start on Maximize clicks
with a max CPC cap; switch to Maximize conversion value (or tROAS) after about 30 purchases in a campaign.

| Campaign | Geo | Daily budget to start | Landing pages |
|---|---|---|---|
| Exam prep | Canada (REx-PN: Ontario, BC; NACC: Ontario) | $15 | `/en/exam-prep/<exam>` and FR equivalents |
| Landlord forms | Ontario | $10 | `/en/packs/landlord/<form>` |
| Declarations & letters | Canada | $8 | `/en/packs/letters/<doc>` |

Ad schedule: all hours. Devices: all, but watch mobile conversion rate for the form packs, because filling a PDF
is easier on a computer.

### Exam prep: keyword ideas

- EN: `rex-pn practice questions`, `rex-pn practice test`, `nclex practice questions canada`,
  `nclex-rn practice exam`, `psw exam practice test ontario`, `nacc psw exam practice`.
- FR: `examen rex-pn questions pratiques`, `préparation examen infirmière auxiliaire`,
  `examen nclex en français`, `examen pssp pratique`.
- Negatives: `free download`, `pdf free`, `dump`, `recalls`, `actual exam questions`, `answers leaked`, `jobs`,
  `salary`, `course near me`, `registration`, `pearson vue login`.
- Ad angle: a free 25-question diagnostic with a study plan, then the price shown plainly; Canadian content,
  rationales with references, English and French.

### Landlord forms: keyword ideas

- EN: `n4 form ontario how to fill`, `n4 notice termination date calculator`, `n12 form ontario`,
  `n9 tenant notice ontario`, `ontario standard lease fillable`.
- FR: `avis n4 ontario`, `formulaire n12 locateur`, `bail type ontario remplir`.
- Negatives: `ltb hearing`, `paralegal`, `lawyer`, `legal aid`, `tribunal phone number`, `rent increase guideline`,
  `eviction help free`.
- Ad angle: termination dates worked out from the LTB's printed rules; fills your own official PDF in your browser;
  free preview, then pay. Make clear the forms themselves are free from the LTB.

### Declarations & letters: keyword ideas

- EN: `statutory declaration template canada`, `statutory declaration form`, `child travel consent letter canada`,
  `consent letter for child travelling with one parent`.
- FR: `déclaration solennelle modèle`, `lettre de consentement voyage enfant`.
- Negatives: `commissioner near me`, `notary near me`, `immigration lawyer`, `imm 5409` (IRCC's own form is free).
- Ad angle: ready to sign in a few minutes, English, French or both, PDF and Word. For the travel letter, the
  government's free template exists, so the page says so; sell the convenience, never the necessity.

## Weekly checks

- Search terms report: add negatives and move good terms into exact match.
- Cost per purchase against price: the letters ($12.99) need a cost per purchase of about $6 or less; exam packs
  ($39.99 and up) can carry more.
- Refund rate by campaign: a campaign whose buyers refund more than 5% is attracting the wrong intent.
- Pause any ad Google flags under the government documents or trademark policies rather than rewording it to slip
  past review.
