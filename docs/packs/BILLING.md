# Packs billing and operations

How the paid layer takes money, grants access and stays honest. The free PDF tools never touch any of this.

## How it works

- **Checkout:** Stripe Checkout (hosted). `POST /api/checkout` creates the session; the user's document never leaves
  the browser, and only the product ID, language and return path are sent.
- **Access:** stateless. After payment the webhook and success page issue signed tokens (`ENTITLEMENT_JWT_SECRET`),
  kept in the buyer's browser. Stripe is the source of truth: `/api/entitlement` re-checks it, and anyone can
  restore access on a new device by email (magic link, `/en/restore`).
- **Monthly continuation:** opt-in only, through an unticked checkbox with the exact wording from the brief. The
  subscription starts with `trial_end` at the end of the paid 90 days, so nothing is charged before then. The daily
  job sends the 7-day pre-charge notice (with a one-click cancel link), the day-75/85 reminders, and the inactivity
  warning, then cancels 7 days later. "I passed" cancels the plan. Off until `PACKS_MONTHLY_ENABLED=1`.
- **Refunds:** 14 days, no questions. Refund in the Stripe Dashboard; the `charge.refunded` webhook removes access.

## Stripe (live account: FindBack.Link, `acct_1SaQdmPgKI4BZbGF`)

Created 2026-12-06. CAD, tax-exclusive. Each Product and Price has metadata
`{ src: 'pdfcanada-packs', catalog_id }`. IDs are in `lib/packs/stripe-prices.ts`.

| Catalog ID | Price | Kind |
|---|---|---|
| `exam:nacc-psw`, `exam:rex-pn`, `exam:nclex-rn` | $39.99 | one-time, 90 days |
| `exam:all` | $59.99 | one-time, 90 days |
| `ext:nacc-psw`, `ext:rex-pn`, `ext:nclex-rn` | $14.99 | one-time, +60 days |
| `landlord` | $19.99 | one-time, 90 days |
| `letters:statdec`, `letters:travel` | $12.99 | one-time, 90 days |
| `letters:both` | $19.99 | one-time, 90 days |
| `sub:exam:<exam>` (×3) | $9.99/month | after the 90 days, opt-in |
| `sub:exam:all` | $12.99/month | after the 90 days, opt-in |
| `sub:landlord` | $4.99/month | after the 90 days, opt-in |

Monthly plans show **PDFCANADA.CA** on card statements.

**To change a price:** Stripe prices can't be edited. Create a new Price on the same Product, put its ID in
`lib/packs/stripe-prices.ts`, update `priceCents` in `lib/packs/catalog.ts`, then archive the old Price. Existing
subscribers keep their old price until you migrate them.

**Test mode:** run `STRIPE_SECRET_KEY=sk_test_… npm run packs:stripe-setup -- --apply`, then paste the printed
`STRIPE_PRICE_*` lines into the Preview environment in Vercel.

### Still to do in the Stripe Dashboard

1. **Webhook:** add the endpoint `https://www.pdfcanada.ca/api/stripe/webhook` with the events
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid` and `charge.refunded`.
   Copy its signing secret into `STRIPE_WEBHOOK_SECRET`.
2. **Public details:** set the business name, support email and the statement descriptor for one-time payments to
   pdfcanada.ca. An unfamiliar name on a card statement is a leading cause of chargebacks.
3. **GST/HST:** Stripe Tax is active but has no registrations, so it charges $0 tax. If you collect GST/HST, add
   the registration (Tax → Registrations). Prices stay as they are because they exclude tax.
4. **Tax code:** products use the account default (`txcd_10103001`). Confirm with your accountant that it fits
   digital tools and practice courses; it can be changed per product without new prices.
5. **Customer portal:** enable cancellation and invoice history (Settings → Billing → Customer portal). Optionally
   set `STRIPE_PORTAL_CONFIGURATION`.
6. **Radar:** keep the default rules. Add a rule to block payments when CVC verification fails.

## Email (Resend)

Receipts, magic links, reminders and the owner's report send from `receipts@pdfcanada.ca` (`PACKS_EMAIL_FROM`).
The domain was added to Resend on 2026-12-06 (region us-east-1, open and click tracking off). It sends nothing until
these DNS records exist at the pdfcanada.ca DNS host. Add them as DNS-only records, with no proxy.

| Type | Name | Value | Priority |
|---|---|---|---|
| TXT | `resend._domainkey` | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDtckwT2fGwGfR304gd1uZc5ymKs4h+8dtkc1wpia94AQ1uyYDI+Ze4zIJuPfXyc/16AFObpsMHgMuCjZSRiz5kGvoUtGwEvoxuMFcKEWQvSpAW2cFBTqXCZd1eHHPwSYOo/07eNrWnKH+fDu8+ke9Yiyf794IWXCH23uOj9siV8wIDAQAB` | |
| MX | `send` | `feedback-smtp.us-east-1.amazonses.com` | 10 |
| TXT | `send` | `v=spf1 include:amazonses.com ~all` | |
| CNAME | `rsend` | `send.forge.rmta.net` | |

If `send` already has an SPF record, merge the `include:` into it instead of adding a second one. Then click
Verify in Resend. Adding a DMARC record (`_dmarc`, `v=DMARC1; p=none; rua=mailto:…`) is also recommended.

## Environment

Every variable is listed with its purpose in `.env.example`. Production needs at least `STRIPE_SECRET_KEY`,
`STRIPE_WEBHOOK_SECRET`, `ENTITLEMENT_JWT_SECRET`, `RESEND_API_KEY`, `CRON_SECRET` and the KV pair. Preview
deployments should use a test key and `PACKS_ALLOW_DRAFTS=1`.

## Health checks and thresholds

The daily job emails `PACKS_OWNER_EMAIL` a 30-day billing report on Mondays. Act on it if:

- **Chargebacks exceed 0.5% of payments:** check the statement descriptor, the receipt wording and the
  pre-charge reminders; consider pausing the monthly option.
- **Refunds exceed 5%:** read the refund reasons, then fix the product page or the tool rather than the policy.

## Before launch

- [ ] A lawyer has reviewed the plain-text terms, the monthly opt-in wording, the refund policy and the Pack B/C
      disclaimers, including Quebec's Consumer Protection Act rules on distance contracts and subscription renewals
      for Quebec buyers.
- [ ] A licensed RN/RPN is listed in `content/packs/reviewers.json` and has approved enough items for each exam
      (see `docs/packs/AUTHORING.md`); `npm run packs:qa` shows the exam as launch-ready.
- [ ] Webhook, Resend DNS, tax registration and statement descriptor are done (above).
- [ ] One real purchase and refund per pack in live mode, with a cheap card, checking the receipt, the restored
      access and the refund removing access.
- [ ] Turn on `PACKS_MONTHLY_ENABLED` only after one full test-mode cycle: trial end → 7-day email → cancel link.
