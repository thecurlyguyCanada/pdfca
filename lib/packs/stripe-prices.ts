/**
 * Live Stripe Price IDs for the catalog (CAD, tax-exclusive), on the account that takes pack payments.
 * Created 2026-12-06; each Product and Price carries metadata { src: 'pdfcanada-packs', catalog_id }.
 * Used only with a live secret key; env vars (see lib/packs/catalog.ts `priceEnv`) override them, which is how test
 * mode points at test prices (scripts/packs/stripe-setup.mjs creates those). Prices are immutable in Stripe: to change
 * an amount, create a new Price, put its ID here and archive the old one.
 */
import type { PlanId, ProductId } from './catalog';

export const DEFAULT_PRICE_IDS: Record<ProductId | PlanId, string> = {
    'exam:nacc-psw': 'price_1UjaujPgKI4BZbGF9DsN7IOv',
    'exam:rex-pn': 'price_1UjaurPgKI4BZbGFj88K8xra',
    'exam:nclex-rn': 'price_1UjauvPgKI4BZbGFjpL31bFv',
    'exam:all': 'price_1UjauxPgKI4BZbGFzqfovA77',
    'ext:nacc-psw': 'price_1UjauyPgKI4BZbGF24lOKCdY',
    'ext:rex-pn': 'price_1Ujav2PgKI4BZbGFBCRP5AaU',
    'ext:nclex-rn': 'price_1Ujav5PgKI4BZbGFPMguGaGd',
    landlord: 'price_1Ujav6PgKI4BZbGFiBzkHrWP',
    'letters:statdec': 'price_1Ujav7PgKI4BZbGFwg6lvNZU',
    'letters:travel': 'price_1Ujav9PgKI4BZbGFWEsn5Mmh',
    'letters:both': 'price_1UjavAPgKI4BZbGFddBRqkl3',
    'sub:exam:nacc-psw': 'price_1UjavJPgKI4BZbGFCfFBFlah',
    'sub:exam:rex-pn': 'price_1UjavMPgKI4BZbGF61qDcF2q',
    'sub:exam:nclex-rn': 'price_1UjavOPgKI4BZbGF2jtQ6Dj4',
    'sub:exam:all': 'price_1UjavPPgKI4BZbGFAY1emhGL',
    'sub:landlord': 'price_1UjavQPgKI4BZbGFpO8CNX3P',
};
