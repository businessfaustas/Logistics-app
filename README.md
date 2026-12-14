# Logisto (working name)

Prototype for small EU road carriers: capture proof of waiting at loading sites, apply each client's contract terms, build a waiting-time claim, remind about unpaid claims, and show how much waiting time turned into money.

**Status: a prototype for testing the idea with carriers. It is not ready for a company to rely on.**

## What is real and what is simulated

| Works as it would in a product | Simulated or missing |
| --- | --- |
| Waiting-time calculation with every step shown (`src/lib/calc.ts`) | No backend: data lives in the browser (`localStorage`, key `logisto.v6`) |
| Client terms, per-site overrides, presets, contract reference | Demo data is generated and fictional |
| Evidence checklist: GPS at arrival/departure, CMR photo, delivery note, receiver signature, server receipt | GPS is simulated unless the driver switches on the phone's real position |
| Claim document (print to PDF), CSV import/export | E-mails and reminders are recorded, never sent |
| Reminder schedule (ask or automatic), analytics, claim history | No sign-in: the role switcher only hides screens in the browser, it is not security |
| Driver app installable (PWA) with a cached shell and a queue that syncs when signal returns | Photos live in localStorage (small limit); no TMS connection |

Needed before a real pilot: backend with accounts and roles, real e-mail delivery, offline sync on the phone, audit-grade evidence storage, a legal check of claim wording per country.

## Features

- **Evidence**: per-stop score (strong / fair / weak) from what exists; geofence per site; optional receiver signature; delivery-note photo.
- **Contract rules**: client terms plus optional per-site overrides; presets (standard, strict, generous, no rate). No agreed rate means "No rate agreed", never an invented charge. Late beyond slot + grace means "Needs review", never auto-billed.
- **Claims**: automatic calculation, numbered `LG-YYYY-NNNN`, printable document with its basis and evidence.
- **Reminders**: default steps 3 days before, then 3, 10 and 21 days after the due date; ask-first or automatic.
- **Analytics**: waiting hours, recoverable, claimed, recovered, recovery rate; by month, client and site; CSV export.
- **Money**: recovered this month, at risk of becoming unclaimable, estimated revenue lost. One definition each (`src/lib/finance.ts`); recovery rate is always recovered ÷ claimed, shown next to recovered ÷ all recoverable.
- **Truck page**: click a plate for timeline, evidence, terms and potential claim, then create the claim in one click. Drafts for completed billable stops are prepared automatically; nothing is sent without approval.
- **Claim history**: created, sent, received, disputed, evidence submitted, approved, paid. Dispute replies get a draft assembled from the records (no AI model connected).
- **Costliest locations** ranking by recoverable money.
- **Staying simple**: Excel/TMS carriers import a planned-stops CSV; drivers only tap Arrived / Left; signature and photos are optional.

## Develop

```bash
npm install
npm run dev        # dispatcher at /, driver phone view at /#/driver
npm run build      # typecheck + production build
```

- English and Lithuanian: `src/lib/i18n.en.ts`, `i18n.more.en.ts`, `i18n.lt.ts`, `i18n.more.lt.ts` (Lithuanian is type-checked against English keys).
- Prototype controls: shift the clock, simulate no signal, reset demo data.

Path to a real backend (Supabase, row-level security, company isolation): [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

Product strategy notes (audiences, pricing hypotheses, validation plan): [docs/PRODUCT.md](docs/PRODUCT.md).
