# PaperGhost 👻

**Screens gave us access. Paper gave us presence. PaperGhost gives us both.**

PaperGhost is a local-first, open-source digital paper vessel for books, comics, archival scans, newspapers, magazines, zines, field notes and manuals. CodexOS is its format-aware engine, GhostShelf is the local collection, PageSkin supplies reading atmospheres, and InkLedger captures provenance receipts.

Created from the July 4, 2026 *PaperGhost / CodexOS Master Design Spec v0.1*. The original Pressroom concept now ships under **Enter the Field Pressroom**.

## Reader prototype (Rung 1)

- React + TypeScript + Vite PWA, hosted statically with no application backend.
- Imports PDF, EPUB, CBZ, MD/MDX (as safe Markdown), TXT, PNG, JPEG, WebP, GIF, and AVIF from your device.
- Keeps the original imported source Blob in local IndexedDB, together with a SHA-256 receipt.
- Provides PDF page navigation, EPUB paginated reading, CBZ comic navigation with natural image ordering, and safe text rendering.
- Stores reading position, PageSkin preference, personal reading notes and InkLedger JSON receipts locally.
- Includes Book, Newspaper, Magazine, Comic, and Archive presentation presets, plus built-in Pressroom Issue 000.
- Mobile-responsive, keyboard-friendly, reduced-motion-aware, MIT licensed.

**Important v0.1 limits:** Imported publications are stored **only in this browser's origin**; clearing site data, using private browsing, changing devices or reinstalling browsers can delete the library. IndexedDB is **not encrypted**, is not an archival backup, and browser storage limits apply. Always keep your original files. MDX is rendered as Markdown, never executed as code. PDF source pages are preserved as pages rather than reflowed. CBR, OCR, DRM circumvention, magazine authoring, actual newspaper folding and cross-device sync are not implemented.

## ΦBloom369 Source Anchors (Rung 12)

Notes may optionally attach a source SHA-256 and a location: a rendered PDF page, single CBZ page, image, or EPUB CFI; for Markdown and plain text, a selected passage that occurs once, exactly as decoded from the source, with UTF-16 offsets. Repeated or formatting-transformed selections are refused rather than guessed. A note may remain unanchored and existing notes are unchanged. Two-page comic spreads require switching to single-page mode to capture a new anchor. The capture remains visible with the note and is not a claim that its interpretation is correct. GhostShelf v1 backups preserve optional anchors, check format and source identity, and verify text offsets against source bytes on export and restore. No sharing or new database migration.

## ΦBloom369 Foundation (Rung 11)

See the [ΦBloom369 roadmap](docs/PHIBLOOM369.md). New readers can start directly with an original Field Guide. The Recovery Desk can verify a selected GhostShelf ZIP's manifest and source hashes without restoring or accessing the local database. This is not a guarantee of future restoration or storage capacity. Restores now preserve existing note and receipt IDs as well as reading state, worksheets, and learning progress in a single conflict-checking transaction. A mismatched publication ID aborts the entire merge. No additional storage migration or remote service.

## Offline Readiness & Recovery Desk (Rung 10)

A new **Offline check** link opens a plain-language diagnostics desk beneath GhostShelf. It runs entirely inside the user's browser without contacting a server, uploading library content or modifying storage just to display status.

- **Network hint:** Reports `navigator.onLine` only as a *browser hint*, never proof a remote source is reachable.
- **App shell:** Checks whether the GitHub Pages PaperGhost service worker is registered and active or currently controls the page. **A registered or controlling worker is not proof the full app is cached or will open offline.** Test by launching the app and a local guide while disconnected.
- **Storage persistence:** Shows whether the browser reports persistent or best-effort storage. A separate **Ask browser to protect storage** button requests `navigator.storage.persist()` only on explicit user action. Permission may be denied or unsupported; even granted persistence cannot protect against manual site-data deletion.
- **Approximate storage:** Shows browser-reported origin usage/quota estimates and GhostShelf source sizes separately. These are estimates, not a disk space guarantee or proof that source blobs are intact.
- **Recovery shortcuts:** Create a full GhostShelf ZIP or choose a restore ZIP from the same desk. A backup is **unencrypted** and contains personal publications, notes, journals, progress and completed worksheets, unlike the shareable starter pack.
- **Offline smoke-test instructions:** A short guided test makes no claim until the user has actually tried opening and reading offline.

No new dependencies, backend endpoints, IndexedDB version changes, private logging, PWA configuration changes or background network tests.

## Offline Human Essentials Starter Pack (Rung 9)

The Commons now offers two explicit, local-first ways to take its original materials offline:

- **Add missing guides to GhostShelf:** One click verifies the SHA-256 source bytes of all 8 bundled original Field Guides, checks which ones have already been imported, and adds **only missing original copies** through the existing GhostShelf import and InkLedger source-receipt pipeline. Same-named user documents are not mistaken for originals. Import failures are shown individually; successful imports remain available.
- **Download free starter ZIP:** Builds a portable ZIP locally, containing **8 original full Markdown guides and 8 blank Markdown worksheets**, a README, the MIT license and an integrity manifest with each file's SHA-256. This is a separate, shareable pack; it **never contains** private books, journal entries, filled-in worksheets or reading history.

The 12 external catalog entries stay as links to their publishers; PaperGhost does **not** mirror or redistribute their publications. The PWA must first be loaded/installed while online for its app shell to be cached, and browser cache or IndexedDB content can later be removed by the browser or user. Use **GhostShelf → Backup ZIP** to safeguard actual personal library data and reading progress; the starter pack is not a personal backup.

## Human Essentials Workbench (Rung 8)

Eight original MIT-licensed, editable worksheets are available directly in the Human Essentials Commons: weekly life map, money/bill planning, project starter, learning planner, claim/evidence ledger, digital safety checkup, communication practice, and household readiness.

- Select a worksheet, edit its Markdown prompts and click **Save locally**. Blank templates stay available when no personal copy exists.
- **Preview / Print** renders a safe Markdown view; **Print preview** opens the native browser print dialog. Use **Download .md** to retain a portable plain-text copy, even when changes have not been saved locally.
- Your personal worksheet drafts are stored in a dedicated IndexedDB `worksheetDrafts` store. A non-destructive **database migration v2 → v3** retains prior source blobs, notes, reading state, learning trails and journals. No accounts or new runtime dependencies.
- The existing GhostShelf ZIP **manifest version 1** remains valid. An optional `worksheetDrafts` array carries saved worksheets; old ZIPs still restore. Imported worksheets cannot silently overwrite local worksheets with the same template ID.
- **Privacy:** Drafts, exported Markdown and GhostShelf ZIP files are **not encrypted**. Avoid passwords, security answers, identity numbers, or sensitive confidential records. No uploading or analytics.

## Private Field Journals (Rung 7)

Every step of the Human Essentials learning trails now has an **optional personal reflection**. Readers may write up to 3,000 characters about what they tried, learned, or would do differently. Entries save **only when the reader explicitly selects "Save reflection"**. Writing a reflection does not automatically check off a trail activity.

- **Privacy:** text remains in the existing IndexedDB `learningProgress` record. There is no new remote service, analytics event, account, or database migration.
- **Resilience:** a ZIP backup includes optional `reflections` fields inside the current GhostShelf v1 manifest's `learningProgress` records. Old backups and records without notes remain valid. Restore validates text lengths and step IDs before storing any data. Existing local trail progress takes precedence when restoring the same trail ID.
- **Portability:** `Download my journal` creates an **unencrypted Markdown file** on the device, only by explicit action. People should not write passwords or other highly sensitive credentials in journals.
- **Accessibility:** descriptive labels, keyboard-accessible text areas and explicit save states.

## Human Essentials Learning Trails (Rung 6)

Six optional, self-paced learning paths put the existing free Commons resources to practical use. The paths cover learning, personal finance, digital safety, communication, making things, and everyday wellbeing. Each offers three real-life exercises with an explicit link to its relevant Field Guide or publisher's page.

A person can manually mark an activity as tried. This is **self-reported progress**, not a test score, a verified skill certification, a reading tracker, a streak, or a behavioral profile. Learning progress is stored exclusively in the browser's IndexedDB. The database moves from version 1 to **version 2** with a non-destructive upgrade; original GhostShelf source blobs remain untouched.

**Portable progress:** GhostShelf ZIP backups remain **manifest version 1** for backward compatibility. New exports include an optional `learningProgress` collection. Old backup files still restore; progress from the local browser wins if the same trail exists in both places. The same atomic restore transaction handles sources, notes, receipts and newly imported learning-progress records. You can export a backup even when GhostShelf has no imported books.

## Human Essentials Field Library (Rung 5)

The app now includes a curated, searchable **Human Essentials** catalog. It is separate from the user's private GhostShelf, so simply browsing the Commons does not create entries or use personal storage.

- **8 original offline Field Guides** on learning, evidence, money basics, digital security, communication, creativity, health foundations, and household preparedness. These are new MIT-licensed PaperGhost documents, not copies of third-party publications. Select "Read offline +" to explicitly import a guide into GhostShelf, then read it through the existing local reader.
- **12 curated external resources** from OpenStax, Project Gutenberg, CFPB, FTC, and NLM/MedlinePlus. Each opens the publisher's official HTTPS source page in a new tab. The app **does not scrape, republish, fetch automatically, or silently import** content from outside sources.
- Search and filter by practical category. No remote catalog API, account, tracking, or paywall.
- To read an external book offline, get the PDF/EPUB from the publisher and manually import it into PaperGhost. The original publisher's rights and the laws of your jurisdiction still apply.

**Rights:** The PaperGhost source license does not override third-party copyrights. OpenStax describes its current textbook license as CC BY-NC-SA and also restricts ingesting content into AI offerings without permission. Project Gutenberg's US copyright status does not automatically apply internationally. Health/finance links are general education, not personalized advice. Internet is needed to open outside sources.

## CodexOS Reading Desk (Rung 2c)

- Save named bookmarks in PDF, CBZ and EPUB publications. PDF/CBZ marks use 1-based page numbers; EPUB marks use the actual CFI location reported by its rendition.
- Open or remove bookmarks from the reader's Bookmarks rail. These are saved in publication metadata in GhostShelf, not in original source files.
- Use a Go-to-page input in PDF and CBZ readers. Existing page buttons and manga directional navigation remain.
- Bookmarks are included in the same GhostShelf v1 ZIP backup format (no breaking export migration). Older backup files with no bookmarks remain readable. Manifest validation rejects invalid bookmark metadata.
- Plain text/Markdown bookmarks are deferred until those formats have reliable scroll anchors, rather than pretending to save a location.

## CodexOS reading rituals (Rung 2b)

- **Newspaper Mode with PDF:** choose Whole sheet, Upper left/right, or Lower left/right. Quarter-page folding enlarges the original page image without modifying source bytes. It is a visual crop, not OCR or article recognition.
- **Comic Mode with CBZ:** toggle two-page spreads and left-to-right/right-to-left ordering. Choices persist per publication; the pair order and keyboard arrows follow reading direction. This is not yet a comic panel recognition engine.
- **EPUB keyboard navigation:** left/right arrows turn pages without needing to click next/previous.

The browser stores reading preferences locally alongside your GhostShelf collection. The original source remains unchanged.

## Portable GhostShelf backups

Use **Backup ZIP** from GhostShelf to download the full local collection: original source bytes, publication metadata, last reading position, personal notes, InkLedger receipts, and accepted Bloom layers if present. Use **Restore ZIP** to merge a backup into another browser. Backup manifests are versioned and source hashes are verified before applying any writes; existing publication IDs are not overwritten. Files stay in your browser unless you explicitly download a backup. **The ZIP is not encrypted** and may contain personal reading notes and accepted packet text: store and share it carefully. Backups are limited to 500 MB of uncompressed originals in this early release.

## Run locally

Requirements: Node.js 22+ and npm.

1. Clone this repository.
2. Run `npm install`.
3. Run `npm run dev`.
4. Open the address printed by Vite.

Quality checks: `npm run typecheck`, `npm test`, `npm run build`.

## GitHub Pages deployment

The workflow at .github/workflows/pages.yml publishes the built /PaperGhost/ app when changes reach main. In GitHub repository settings, select **Pages → Build and deployment → GitHub Actions**. Once deployed, the intended URL is https://michaelwave369.github.io/PaperGhost/ . This is a target URL, not a claim that deployment has already occurred.

## Architecture

| Component | Responsibility |
| --- | --- |
| PaperGhost | Reader surface, library entry point |
| CodexOS | Format classification, source handling, page rendering |
| GhostShelf | Browser-local IndexedDB library and source files |
| PageSkin | Selectable reading atmosphere per publication |
| InkLedger | Source hash and append-only local receipt records |
| Enter the Field Pressroom | Built-in sample issue; future creation tools |

See [docs/ROADMAP.md](docs/ROADMAP.md) for next stages.

## Values

Software first, hardware later. Source bytes remain unmodified. Personal imports are private by default; never assume a right to redistribute third-party works. Basic reading does not require accounts or subscriptions. Keep accessibility and honest receipts above spectacle.

MIT License © 2026 Michael Hughes and contributors.

### ΦBloom369 R13 — selected Bloom Packets

Open a publication's Notes panel. Save anchored notes, then select 1–12 notes, enter a contributor label, and prepare an exact preview. Source quotations are opt-in; source filenames, titles, local IDs, other notes and source files are never included automatically. JSON is the bounded portable exchange format; Markdown is a literal, human-readable rendering. A received JSON packet can be inspected against the currently open source without storing it. A hash match identifies source bytes, not truth, permission or authorship. There is no network dispatch, model call or automatic acceptance. Imported previews disappear when the notes panel is closed; original notes and v1 backups are unchanged.

### ΦBloom369 R14 — attributed marginalia

Inspect a received JSON packet against the exact open publication before choosing **Accept this packet locally**. Accepted layers live in a separate IndexedDB v4 store, never the personal-note store. Source hash, format, and text locations must match. A matching packet is not evidence of factual accuracy, authenticated authorship, a publication right or permission to execute. Page/CFI resolution is still unverified. Acceptance is idempotent for identical packets; conflicting packet or contribution identities are refused atomically. The shelf supports up to 48 accepted layers; each can be reviewed, saved locally and explicitly removed.

GhostShelf continues to read existing v1 backups. Backups containing accepted Bloom layers use v2, so older readers refuse the archive rather than quietly dropping the new layers. All source bytes and layer references are checked before one atomic restore. The database upgrade is additive, retaining the previous stores; older app builds cannot open the upgraded v4 database. Do not downgrade the database. Keep a private backup before reverting application code; use a matching v4-capable reader to recover v2 archives.


### ΦBloom369 R15 — GhostWitness

For any accepted contribution, the recipient may append a local, self-described review. Evidence category (Observed, Documented, Proposed, Simulated, Unknown) is separate from review state (Reviewed, Challenged, Needs evidence); no record means unknown/unreviewed. A rationale is required. Review history is append-only (24 records per layer); multiple people may record conflicting assessments, and the original packet never changes. Nothing establishes independent verification, identity, factual accuracy or permission to act. Evidence references are plain text, not automatically fetched.

Reviews stay local and are excluded from original packet exports. Private GhostShelf backups with witness history use v3; v1/v2 remain readable. Restore atomically adds new review IDs, retains existing records and refuses conflicting IDs or limits; identical repeat restore is idempotent. Explicit removal of a layer removes its reviews too. The additive IndexedDB v5 upgrade preserves v4 layers and all earlier stores; retain a v5-capable recovery reader and do not downgrade the database. This is a local record of human judgment, not a certification or a trusted signature.


### ΦBloom369 R16 — local Discovery Desk

Explicitly search the open publication's saved notes, accepted contributions, witness rationales and hypothesis branches. Search is literal, case-normalized, limited to 50 hits, and ephemeral; it neither reads source bytes nor sends data anywhere. No whole-shelf ingestion, inference or hidden indexing. With any accepted contribution, record two distinct concepts, their proposed relationship, a hypothesis and a disconfirming check. Explicit shared labels connect separately preserved branches across layers of this publication. These are proposed links, not verified facts, consensus or permission. Up to 12 branches per layer remain separate from the immutable packet and witness records. No automatic merge of interpretations.

Private backup v4 is used when branches exist, with historical v1/v2/v3 still readable. Restore preserves all previously recorded branches and witnesses, accepts only new IDs, and refuses conflicting IDs or excessive histories atomically. Branches are excluded from original packet exports; explicit removal of the layer removes its branches and reviews. IndexedDB v6 is additive and preserves v5 data. Retain the v6-capable recovery reader; no database downgrade.


### ΦBloom369 R17 — cooperative reading handoff

Prepare exactly one of your own anchored notes as a Bloom Packet draft, then choose a recipient label, purpose and question. Review the exact request and explicitly consent before downloading it. Any excerpt included in the original draft is visible in the request preview; omit excerpts by leaving the original quote control off. Accepted third-party packets and private witness/branch histories are not used. Recipient labels are not verified addresses or identities.

A recipient can load the request as inert local content, check its source against the open publication, write and explicitly preview/download a separate response. Import the original request and a response to check the response's request ID and SHA-256 of the exact request file bytes. This is a correspondence check, not signature, truth or authority. Requests (48 KiB) and responses (16 KiB) have strict versioned schemas. No provider calls, automated dispatch, executable instructions, background indexing or implicit persistence. Keep the downloaded files for continuity; clearing transient data or switching publications drops the in-memory session. Existing packet/backup schemas and database remain unchanged.


### ΦBloom369 R18 — Bloom Pressroom

The Commons Library includes a blank-page editor for original field guides and mini-zines. Enter a title, self-described author, introduction, 1–6 headed sections and a practical next step. Review the complete text before export. Download editable, bounded v1 JSON for local continuity; reopen explicitly rather than relying on browser persistence. The author can choose to export Markdown (user content remains literal) or an escaped, self-contained printable HTML page with black-on-white typography. Open the HTML locally and choose the browser's Print / Save as PDF; no print action or publication is automatic. Import the Markdown manually into GhostShelf if desired.

No shelf source, accepted contributions, witness history or branch history is read by the editor. The app does not grant a license or verify authorship/accuracy, and the new work remains outside the existing MIT-licensed starter-guide catalog. No network, model provider, external assets, active HTML, database or backup migration is added. Keep editable JSON before leaving the editor; switching pages may discard temporary text.


### ΦBloom369 R19 — Home handoff desk

From Commons, select one already-exported Bloom Packet, reading request or editable Pressroom draft. Review the exact selected text and proposed destination, then explicitly consent to download a bounded review-only JSON envelope. Inspect a received envelope locally without storing it. The original payload bytes, byte length and SHA-256 are retained. Other schemas, extra fields, malformed encoding and inconsistent routing or hash are refused. There is no Home connection, provider call, permission grant or memory import. See [Home interoperability contract](docs/HOME-INTEROP.md) for the precise schema, proposed adapter boundaries and unqualified gates.
