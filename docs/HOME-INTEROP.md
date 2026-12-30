# PaperGhost ↔ Infinite Home: R19 manual review contract

**Status:** PaperGhost-side source candidate and offline fixture checks. No Home receiver, runtime admission, provider or native integration has been qualified by this work. Home is the environment; Vessie is its command center. These destination labels are proposed semantic roles, not routable addresses.

## One portable file at a time

The Commons Home handoff desk accepts an explicitly chosen PaperGhost JSON export, validates the exact compact or two-space JSON serialization, shows the original payload and exact envelope, and requires separate review consent before local download. No automatic file scan or upload. The desk can inspect an existing envelope without importing it or issuing authority. Preview is temporary. The original file, shelf database and backup formats remain unchanged.

| Input schema | Intended review destination | Payload cap |
| --- | --- | --- |
| paperghost.bloom.v1 | R22 TMC memory review | 128 KiB |
| paperghost.reading-request.v1 | R35 Vessie Council review | 48 KiB |
| paperghost.pressroom.v1 | Commons publication review | 96 KiB |

Other formats (including unpaired reading responses, HTML, archives, sources and witness/branch histories) are refused. A reader may choose already-exported text containing quotations or private information: the preview and consent are deliberate choices, not a rights scanner or anonymizer. Contributor/author/recipient labels remain self-described.

## Envelope

`paperghost.home-handoff.v1` has exactly five fields: schema, destination, mode ("manual-review-only"), authority ("none"), payload. Payload has schema, bytes (UTF-8 length), sha256 (lowercase SHA-256 of exact UTF-8 payload), text (original JSON string, not a reconstructed object). The complete envelope is limited to 512 KiB. Both serializers and validators reject unsupported schemas, added fields, alternate or ambiguous duplicate-key encodings, invalid UTF-8/BOM and mismatched payload size, hash, schema or destination. A digest is byte identity only; a modified payload plus recomputed digest is **not** authenticated. No outer signature, grant, claim evidence, executable action or automatic import exists.

## Advisory native capability crosswalk

| Home responsibility | Proposed next adapter | Qualification still required |
| --- | --- | --- |
| ΦTrust | Evaluate separate owner grant for a user-selected receiver and data scope | Live authority, recipient identity, expiry, revocation and consent at receiver |
| R22 TMC | Show an inert review of a packet before any explicit memory operation | Data classification, source-location evidence, opt-in memory writes, recovery and deletion |
| R35 Vessie / Council | Show an inert single-contribution request and question | Provider identity, resource admission, independent consent, response correspondence, cleanup |
| ΦStream | Budget and admit an independently authorized runtime service | Actual shared capacity, reservations, placement and release witnesses |
| Commons | Preview a human-authored draft | Authorship/rights review and separate publishing permission |
| Recovery | Retain exact downloaded file and receipt in the user's custody | Receiver-side durable reconciliation and replay handling |
| Room manifests / repository contracts | Declare supported schemas, limits and review-only destination roles | Native adapter compatibility and explicit admission; no inferred service bindings |

Future receiver must independently validate the exact envelope and treat every embedded sentence (including instructions or URLs) as untrusted content, never automatically execute or fetch it. Validate compatibility before bounded trials, preserve original files, and stop on unsupported inputs, conflicting IDs or unavailable authorization. A fixture or matching hash cannot satisfy a native runtime gate. No reactivation of retired grants or bypass of any existing security/resource policy is implied.

## Verification and rollback

The R19 tests cover exact-byte round-trip for supported kinds, routing/schema/hash/count mismatch, malformed UTF-8, duplicate fields, unsupported and injected records, and inert source text. Existing Reader CI runs type checking, tests and build. Browser interaction and native Home receiver are not independently qualified. The desk adds no persistent stores: remove/revert the R19 code while retaining earlier compatible v6 database readers and original files. Do not downgrade the existing database.
