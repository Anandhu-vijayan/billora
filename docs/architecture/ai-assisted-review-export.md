# AI-assisted extraction and review-export architecture

Status: proposed implementation plan for `feat/ai-assisted-review-export`.
Base: `master`.

## Goal

Generate a useful workbook for every completed batch that has at least one
reliably dated invoice, even when some invoices remain uncertain. Do not force
the owner to correct every uncertain invoice in WhatsApp before receiving a
workbook. Preserve the Tally import contract and never represent an uncertain
amount as verified.

## Pipeline

1. **Ingest and protect** — validate media, store encrypted source, retain
   tenant-scoped ownership and audit metadata.
2. **Local OCR** — extract PDF text layers or run local OCR on images/scanned
   pages. Parse a local candidate with field-level provenance/confidence.
3. **Local validation and matching** — normalize dates, GSTIN, amounts and tax
   heads; run arithmetic, GST structure, buyer/supplier and duplicate checks.
4. **Targeted Gemini fallback** — only when a required field is absent, invalid,
   below the configured confidence threshold, or validation fails. Send the
   original document (or a bounded targeted crop for a specific re-read), not
   merely the local OCR text. Keep AI consent, provider quota and app-plan
   entitlements as separate gates.
5. **Merge and revalidate** — prefer independently valid local values; use AI to
   fill missing/invalid values. If both sources provide credible but conflicting
   critical values, retain the conflict and route that invoice to review. Never
   resolve a conflict by blindly trusting either source.
6. **Classify invoice outcome**:
   - `approved`: complete, internally consistent, validated row.
   - `needs_review`: useful candidate exists, but one or more fields or
     accounting checks remain uncertain.
   - `blocked`: unreadable, unsupported, corrupt, or no safe candidate.
7. **Build workbook without waiting for manual review** — publish a workbook
   once extraction for the batch is settled:
   - Existing category register sheets contain **approved rows only**.
   - Add a clearly labelled **Needs Review** sheet containing review-needed
     candidates, their extracted values, missing/uncertain fields, reason codes,
     and a review status. Do not include these rows in the Tally Purchase Import
     sheet.
   - Blocked/unreadable invoices appear in a separate review manifest/list with
     invoice identifier and reason; do not invent missing financial values.
   - Add counts for approved, needs-review and blocked items in workbook
     metadata or a summary sheet.
8. **Human correction and rebuild** — reviewer edits/approves a candidate through
   the existing review workflow. Rebuild the workbook idempotently; the row moves
   from Needs Review into the appropriate approved register/import sheet.
9. **Delivery** — deliver the first workbook when the batch has no outstanding
   extraction jobs. Later approvals produce a new version; preserve current
   encrypted storage, provenance, stale-version and outbox guarantees.

## Critical implementation constraints

- The Tally `Purchase Import` sheet remains an approved-only import surface.
  Never mix review-needed rows into it.
- A review-needed row may be shown in a separate sheet for visibility, but its
  values must be labelled **unverified — do not import**.
- Do not convert null/unknown GST heads to zero unless the invoice's GST
  structure proves that the head is genuinely not applicable.
- Do not auto-approve on AI confidence alone. Re-run deterministic validation
  after every AI merge.
- Do not let an AI/local disagreement disappear during merge. Keep field-level
  conflict evidence and a review reason.
- Keep AI workspace consent, Billora plan entitlement, operator feature switch,
  API key availability and Google's API quota/billing distinct.
- Keep original invoice encryption, tenant scoping, idempotency, duplicate
  detection, source revision checks and workbook encryption intact.
- Do not claim 99.9% accuracy until measured on a labelled, representative
  invoice corpus. Track field-level exact match, invoice-level exact match,
  false-auto-approval rate, review rate and extraction cost/latency.

## Required test coverage

- Local complete and valid: Gemini is not called; approved register row is
  exported.
- Local field missing/invalid/low-confidence: Gemini is called once; merged row
  is revalidated.
- Gemini repairs a local miss: row becomes approved only if every deterministic
  gate passes.
- Local/AI critical-field disagreement: row remains review-needed and conflict
  details appear on Needs Review.
- AI unavailable/transient: retry behaviour remains bounded and safe.
- Mixed GST, IGST, CGST+SGST, exempt/zero-rated and round-off cases.
- A batch with only review-needed rows still publishes a workbook with a
  populated Needs Review sheet.
- Mixed approved/review batch: approved rows appear in Tally import; review rows
  appear only in Needs Review.
- Re-review/approval rebuild moves rows correctly and does not duplicate or
  stale-deliver workbooks.
- Tenant isolation, encrypted storage, workbook validation and delivery tests
  remain green.
