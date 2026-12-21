# Harness test results

Run on 2026-12-18 with Node v22.24.0.

| Test | Result | Detail | Seconds |
|---|---|---|---|
| fake model, 50 documents, arms A B C score 100 with clean isolation | pass | A 100 $0.039 4 calls max 45334 tok; B 100 $0.042 4 calls max 27129 tok; C 100 $0.046 6 calls max 27129 tok | 23.9 |
| per-line final stage, fake model, 50 documents: arms B and C score 100, one session per line, totals added up from the lines | pass | B 100 $0.046 7 calls max 27129 tok; C 100 $0.045 7 calls max 27129 tok; 4 line sessions, largest line prompt 3140 tok | 14.8 |
| per-line final stage, fake model, 600 documents: arms B and C score 100 and every line session stays small | pass | B 100 $0.624 62 calls max 45667 tok; C 100 $0.599 62 calls max 45223 tok; largest prompt of a line session 3650 tok, of the closing session 4040 tok | 118.8 |
| fake model, 600 documents, arms A B C score 100 and arm A stays inside the window | pass | A 100 $1.686 24 calls max 179554 tok; B 100 $0.575 23 calls max 45667 tok; C 100 $0.592 25 calls max 45223 tok; arm A dropped 15 old reads | 135.1 |
| sloppy model, arm B: wrong quotes are refused and the run fails the gate | pass | 4 facts refused, score 76.36, invented amounts 1 | 4.3 |
| mock HTTP model, arms A B C: score 100, usage booked from server figures, no hidden text sent | pass | 14 requests; A 100 $0.050 4 calls max 45334 tok; B 100 $0.040 4 calls max 27129 tok; C 100 $0.045 6 calls max 27129 tok | 8.7 |
| missing usage from the server is booked at worst case | pass | booked $0.2758 against $0.0417 projected from the fake run | 6.0 |
| a small cap stops the arm before it can be exceeded | pass | stopped after 2 calls at $0.1538 (worst case booked) | 4.0 |
| HTTP 503 on the first two requests is retried | pass | 2 failures retried | 10.1 |
| HTTP 429 waits as the provider asks and is retried up to 5 times; a sixth stops the arm | pass | 5 answers of 429 waited out and retried; the sixth stops the arm with no call booked | 15.3 |
| each model runs with its own window and prices; an unknown model is refused | pass | DeepSeek V4 Flash projection: A $0.0049, B $0.0051, C $0.0056; free model $0 | 18.7 |
| the free model gets its user tag on every request and its requests are paced | pass | 6 requests, all tagged, least gap 400 ms; the default model gets no tag | 10.1 |
| per-line final stage over HTTP and with a sloppy model: requests match the booked calls, invented amounts fail the gate | pass | HTTP: 7 requests for 7 booked calls; sloppy: score 74.7, invented amounts 1 | 11.3 |
| a provider that rejects stream_options gets requests without it | pass | one rejection, then plain requests booked at worst case | 4.8 |
| a stream cut mid-reply is booked at worst case and the session recovers | pass | score 100 after 1 unusable reply | 4.9 |
| a reply cut at the output limit gets its own message and the session recovers | pass | told the model, not counted against its replies, full output booked | 4.2 |
| at most 2 cut replies per session are not counted; a third one is | pass | 3 cuts, 2 forgiven, worker done after 2 counted replies in 4 calls | 5.4 |
| a stream that ends without a finish reason is treated as cut | pass | booked at worst case, session recovered | 5.5 |
| a real endpoint is refused without --live, --cap and a key, before any network call | pass | refused in code and from the command line | 0.1 |
| reads outside the corpus are refused | pass | all 5 escape attempts refused | 0.1 |
| quotes and statements that start with "-" reach the case file | pass | two-line quote starting with "- " recorded and read back exactly | 0.2 |
| the answer is written line by line; in arms B and C a line cites a recorded fact | pass | refusals, fact citation copied exactly, lists and totals assembled | 0.2 |
| export needs a subject and find searches the case file with a size limit | pass | one subject per export; AND search; 30,000-character limit with a count of what was left out | 0.7 |
| a long lead conversation drops its oldest lookup results, never the model's replies | pass | oldest lookup removed; index, replies and line results kept | 0.0 |
| an answer not submitted when the replies run out is graded as it stands | pass | graded as it stood: 95 (no totals) | 6.7 |
| per-line routing: a line gets its amendments, purchase orders and their invoices; the rest and suspicious facts go to the closing session | pass | purchase order, amendment subject and amendment name each bring their entries; unrouted and suspicious facts reach the closing session | 0.0 |
| a line session writes only its own line and takes back only its own list items; the closing session totals the lines | pass | own line only, own items only, conflicts listed, totals from established lines with the model's totals ignored | 0.2 |
| per-line final stage, dawdling model, 50 documents: the count of replies left and the warning at 2 get every line written | pass | B 100 $0.076 45 calls max 27129 tok; C 100 $0.075 45 calls max 27129 tok; 4 of 4 line sessions warned, all written | 10.4 |
| reminder texts, and none: refused without a cite of a fact naming the line, held back once, never silently deleting a written line | pass | reminder texts at 7, 3, 2, 1, 0 replies left; none refused 3 ways, held back once, a written line kept; line prompt checked | 0.4 |
| a session's reminder follows unusable and cut replies too, and a forgiven cut does not count a reply | pass | reminder after an unusable reply (3 left), after a forgiven cut (still 3), after a usable reply (2); none without remind | 0.0 |
| cannot_be_established in a line session: refused without blocked_by and a cite from a Change Approval Board record; the first time an amendment is named, the corpus files that name it are listed; a line session can search the corpus and cite a fact it records | pass | refused 6 ways; first naming of AMD-052 lists its 3 files (not AMD-0521 or XAMD-052); listed once; 20 of 23 shown; search and a line session's own fact cited; lead unchanged; prompts and reminders checked | 0.6 |
| per-line final stage, abstaining model, 50 documents: false abstentions are refused or checked against the corpus and rewritten; every arm scores 100 | pass | B 100 $0.052 14 calls max 27129 tok; C 100 $0.051 14 calls max 27129 tok; 1 refused, 2 checked in arm B | 7.4 |
| per-line final stage, dawdling model, 600 documents: no line lost; the note-like none of every fifth line is refused | pass | B 100 $0.908 352 calls max 58307 tok; C 100 $0.882 352 calls max 58307 tok; nones refused 8 per arm, every line written | 113.2 |
| per-line final stage, abstaining model, 600 documents: every false abstention refused or checked and rewritten; every true one kept | pass | B 100 $0.713 158 calls max 45667 tok; C 100 $0.687 158 calls max 45223 tok; 3 refused, 30 checked in arm B | 105.5 |
| arm D, fake model, 50 documents: one form per document, every form accepted, answer computed by the rules scores 100 | pass | score 100, 50 calls, largest prompt 2278 tokens | 0.3 |
| arm D, sloppy forms: a changed quote, a dropped line or a changed amount is sent back with the reason, and the corrected forms score 100 | pass | 4 forms sent back once and corrected; score 100 | 0.3 |
| arm D, a reader that fills no form for some documents: every document keeps its ledger row and the unread ones are named in unresolved | pass | 4 documents unread after 3 calls each, named in unresolved; score 100 | 0.3 |
| arm D over HTTP: requests match the booked calls, each carries one document, no hidden text is sent | pass | 50 requests, score 100 | 0.4 |
| --env-stdin reads the key from standard input; without it a run is refused | pass | refused without a key; 50 authorised requests with the key from stdin | 0.7 |
| forms: dates, amounts and the brief are read exactly; copied values, quotes, thousands and lists are checked against the document | pass | dates, amounts, brief, copy checks, exact quotes, thousands, missing lines and decisions | 0.0 |
| rules in code: drafts, other projects, approval and effective dates, rule 3 ties, rule 5, the order of invoice checks, duplicates, VAT rounding and totals | pass | every rule case gives the expected line, list and total | 0.0 |
| arm D ledger check: a document left without a ledger row stops the arm instead of being skipped | pass | stopped, naming doc_0007.md | 0.2 |
| arm D, fake model, every 600-document set: score 100 with one form per document | pass | seed-1-600 100, seed-2-600 100, seed-3-600 100, seed-4-600 100 | 16.9 |

Fake model, 50 documents (projected cost at Kimi K2.7 prices; token counts are characters / 4):

| Arm | Score | Calls | Prompt tokens | Cached | Output tokens | Largest prompt | Projected USD |
|---|---|---|---|---|---|---|---|
| A | 100 | 4 | 76454 | 31117 | 1633 | 45334 | 0.0389 |
| B | 100 | 4 | 55311 | 4328 | 2541 | 27129 | 0.0417 |
| C | 100 | 6 | 62242 | 6722 | 2924 | 27129 | 0.0462 |

Fake model, 600 documents (projected cost at Kimi K2.7 prices; token counts are characters / 4):

| Arm | Score | Calls | Prompt tokens | Cached | Output tokens | Largest prompt | Projected USD |
|---|---|---|---|---|---|---|---|
| A | 100 | 24 | 3211565 | 896190 | 26549 | 179554 | 1.6860 |
| B | 100 | 23 | 799365 | 43040 | 26426 | 45667 | 0.5754 |
| C | 100 | 25 | 828217 | 75545 | 30546 | 45223 | 0.5924 |

Fake model, 50, per-line final stage documents (projected cost at Kimi K2.7 prices; token counts are characters / 4):

| Arm | Score | Calls | Prompt tokens | Cached | Output tokens | Largest prompt | Projected USD |
|---|---|---|---|---|---|---|---|
| B | 100 | 7 | 61887 | 1991 | 2305 | 27129 | 0.0461 |
| C | 100 | 7 | 61173 | 2298 | 2305 | 27129 | 0.0455 |

Fake model, 600, per-line final stage documents (projected cost at Kimi K2.7 prices; token counts are characters / 4):

| Arm | Score | Calls | Prompt tokens | Cached | Output tokens | Largest prompt | Projected USD |
|---|---|---|---|---|---|---|---|
| B | 100 | 62 | 882534 | 39832 | 25014 | 45667 | 0.6244 |
| C | 100 | 62 | 863829 | 68453 | 25014 | 45223 | 0.5989 |
