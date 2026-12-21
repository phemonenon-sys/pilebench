# LCC-01 run harness

> **Publication note, 20 December 2026.** This file is the working record of the harness, written
> while it was built. It is published as it stood on 18 December 2026, with nine passages changed
> and no other change to the text:
>
> 1. *Removed or reworded:* five passages about the author's own working arrangements, which do
>    not describe the harness. One of them, a command under "Arm D", is now a placeholder.
> 2. *Removed:* an unsupported remark about the free model's size, in "Results so far".
> 3. *Corrected:* the entry for the arm D run on seed-1-600 in "Results so far" said the code was
>    changed after that run. By the author's session log, which is not published, the order on
>    18 December (UTC) was: the arm D run on seed-1-50 started at 15:57; at 16:00, during that
>    run, `run.js` lost one line, a command-line guard that repeated an existing rule; the run
>    ended at 16:05 with one reply refused for an empty string; the run on seed-1-600 started at
>    16:07; at 16:11, while that run was in progress, `forms.js` and `test.js` were changed so
>    that an empty string means none; that run ended about 17:37, having refused all three
>    replies for doc_0488.md under the code it started with; the harness files were hashed at
>    17:39:07; seed-5-600 and seed-6-600 were generated at 17:39:11 to 17:39:12 and added to
>    `lcc01/FROZEN.json` at 17:39:24. So the seed-1-50 run used `forms.js` as first written and
>    `run.js` before that line was removed, and the seed-1-600 run used `forms.js` as it stood at
>    16:06; neither state is published. Only the runs on seed-5-600 and seed-6-600 used the frozen
>    files. No score changes. `FROZEN-1.5.0.json` carries the same wrong word ("after") in the
>    name of one field; it is a hash record and is left as it is. `docs/PROVENANCE.md` gives the
>    order in full and what each step rests on.
> 4. *Reworded:* two passages that named the provider. The row for `mock-server.js` in the table
>    of files now says "the hosted provider's endpoint", and the sentence above the table of
>    models says "the hosted provider's model list".
>
> The text below also has statements that are wrong or incomplete. They are left as written and
> corrected here:
>
> 5. *Mutation check of arm D* ("Mutation check", and the harness 1.5.0 entry in "Results so
>    far"). The text says that twenty-eight breaks were caught at once and two survived. The
>    author's session log records 29 of 30 for the first run (16:02 to 16:06 UTC), with only
>    "drafts count" surviving; a test with a draft agreement was then added, and a second run
>    reported 30 of 30 at 16:11, on `forms.js` as it stood before the empty-string change. On
>    20 December the check was run again on the frozen `forms.js`: 30 of 30, each caught by a
>    named failing test (`docs/mutation-check-2026-12-20.txt`).
> 6. *Sizes in arm D* ("In each call the model sees ..."). The text does not say how its tokens
>    were counted. By the harness's estimate (characters divided by 4) the form prompt of 2,891
>    characters is about 720 tokens, and the documents of the four sets of the saved arm D runs
>    (seed-1-50, seed-1-600, seed-5-600 and seed-6-600; 2,089 to 6,904 characters) are about 520
>    to 1,730. By the provider's count a whole request, form prompt and one document, was 1,219 to
>    2,294 tokens in those four runs.
> 7. *Arm A and the window* (the table of arms). The harness removes old file contents when its
>    own estimate of the conversation (characters divided by 4) passes 75% of the window less
>    16,384 tokens: 376,832 estimated tokens for the free model, whose listed window is 524,288.
>    The provider counts fewer tokens for the same text. The largest arm A prompt it counted for
>    the free model was 302,814 tokens, 57.8% of that window. By the provider's counts the 600
>    documents alone come to roughly 300,000 to 370,000 tokens (estimates from the usage logs; the
>    provider never counted the documents alone), so for this model they are below its listed
>    window. Arm A did not test whether they fit in one window.
> 8. *Kinds of document* (entry for seed-1-600). 599 documents had an accepted form, not 600; all
>    599 name the kind the generator made. doc_0488.md had none.
> 9. *What the model decides* ("Known limits", "Arm D trusts the model on three judgments"). The
>    model also decides each decision of an approval record (approved, rejected or other; the
>    quote of an approval must contain the letters "approv", that of a rejection the letters
>    "reject", and "other" is not checked) and the currency (it must come out as SAR or USD). A
>    form that calls a document
>    "other", or gives an agreement, an amendment, a board record or a purchase order no project,
>    is accepted, and the rules then leave that document out of every amount and every list of
>    amendments and invoices, without a note; only the list of suspicious files still reads its
>    form. An invoice with no order number is accepted and listed as not of this project. A form
>    that leaves out an instruction is accepted, and only its file is left off the list of
>    suspicious files. In the four saved arm D runs every accepted form named the generator's kind
>    (1,849 of 1,849).
> 10. *Sets used before the freeze, and the new sets* ("Results so far"). Before the freeze arm D
>    was run on five sets: with the free model on seed-1-50 and seed-1-600, and with the fake
>    reader only on seed-2-600, seed-3-600 and seed-4-600. seed-5-600 and seed-6-600 differ from
>    those sets only in the random draws (amounts, dates, purchase order and invoice numbers,
>    which 40 of 44 line descriptions, which lines are in US dollars and which lines each
>    agreement covers, file order, where the traps fall, and choices among fixed formats for dates,
>    amounts and agreement tables; the project's agreement and amendment numbers follow the same
>    series in every set, but an amendment number can belong to another line); the brief, the
>    names, the reporting date, the document templates and the number of documents of each
>    structured kind are the same. "Neither the code's author nor the fake reader had seen them"
>    is the project's own record: the generator was unchanged and the same seed, size and token
>    target always give the same files, so the files cannot show it.
> 11. *Not in this repository:* the five run reports named below (`REPORT.md`), the transcripts
>    and workspaces of the runs (except three arm D transcripts that hold refused replies), and
>    the case-file engine that arms B and C need. The "separate comparison of the answer with the
>    key" was a one-off script; `tools/replay-ledger.js` at the repository root repeats it.
> 12. *Paths:* the kit folder is `lcc01/` in this repository; older text below uses its former
>    working name. Commands written as `node harness/run.js ...` are run from inside `lcc01/`;
>    such a run writes its folder into `harness/runs/` unless `--out` names another folder.
>    Without the engine, always pass `--arms A`, `--arms D` or `--arms A,D`, and use
>    `node tools/test.js` at the repository root in place of `node harness/test.js`: it runs the
>    14 of the 43 tests that need no engine.
>
> For a first reading, start with the README at the repository root.

This folder runs the LCC-01 long-context test on a model and grades the result. It runs four
ways of doing the same job, called arms, so they can be compared on score, cost and size of the
largest prompt:

| Arm | How the work is done | What the model sees in one call |
|---|---|---|
| A | One model, one growing conversation. It lists the corpus, reads files in chunks, keeps notes, and writes the answer line by line. When the conversation nears the context window, the harness removes the oldest file contents; the model's own replies and notes stay. | The brief, its whole history, and as many file contents as still fit. |
| B | One model, fresh calls. Each call reads one batch of about 25,000 tokens of documents and records facts in the case file. A final lead session writes the answer from the case file alone. | Workers: the brief, the case file so far, and one batch. Lead: the brief, an index of the case file, and what it looks up. |
| C | A team. Three workers read batches in parallel into the same case file. A reviewer then records one decision per contract line. A lead writes the answer from the case file. | Same as B for workers; reviewer and lead: the brief, an index of the case file (the lead also sees every decision), and what they look up. |
| D | Forms (harness 1.5.0). One model call per document fills a fixed form, copying values as written. The harness checks each form against its document, keeps a ledger of every document, and computes the whole answer from the forms by the brief's rules, in code. No model writes the answer. | The form prompt and one document. |

The case file is the engine's `neuralpm case` command (branch `feat/case-file`). A fact is
accepted only when its quote is found, word for word, in the named corpus file; anything else is
refused and the model is told why. Arms B and C therefore cannot store a made-up quotation. From
harness 1.2.0 their answers cannot carry one either: a line of the answer cites a recorded fact,
and the harness copies that fact's file and exact quote into the citation. Arm A has no case
file; its citations are whatever it writes. This difference is the method under test.

The harness does not change the frozen kit. It loads `../grade.js` to grade each deliverable and
records the hash of `../FROZEN.json` in every run summary.

## Files

| File | Purpose |
|---|---|
| `run.js` | The harness. Command line and `runArms(options)` for scripts. |
| `fake-model.js` | A free stand-in model. It reads only the messages it is sent, parses the documents with fixed rules, and replies in the harness protocol. It exists to test the plumbing. A score of 100 from it shows the harness can carry a correct answer from the documents to the grader; it says nothing about how a real model will do. Option `sloppy` makes it corrupt some quotes and guess where it should abstain. |
| `forms.js` | Arm D: the form prompt, the checks of a form against its document, the ledger, and the brief's rules in code (`reconcile`). |
| `analysis/` | The diagnosis of 18 December 2026: `ceiling.js` (offline, reads the hidden key; never part of a run), its output, and `DIAGNOSIS-2026-12-18.md`; `mutate-forms.js`, the mutation check of arm D. |
| `mock-server.js` | A local stand-in for an OpenAI-compatible endpoint on 127.0.0.1. It answers with the fake model over server-sent events, like the hosted provider's endpoint, and can fail on purpose: no usage figures, HTTP 503, a cut stream, or rejection of `stream_options`. |
| `test.js` | The free test suite. |
| `TEST_RESULTS.md` | The latest test results, written by `test.js`. |

## The protocol

Every model reply must be one JSON object: `{"actions": [ ... ]}`. This works with any chat model
and with the JSON response mode. The harness runs the actions in order and answers with numbered
results. A reply that cannot be parsed gets one short message asking for valid JSON; it counts as
an unusable reply in the summary. A reply that stops at the output limit (16,384 tokens, thinking
included) gets its own message: none of its actions were run, so send at most about 20 actions per
reply and keep the thinking short. Up to two such replies per session do not use up one of the
session's replies (they are still paid for and count against the cap); a third one does. Workers
are asked from the start to send about 20 actions per reply. A worker's `done` that comes in the
same reply as a refused fact is held back: the model is told how many facts were refused and asked
to correct them, or to send `done` again to leave them out.

| Role | Actions |
|---|---|
| solo (arm A) | `list`, `read` (up to about 30,000 tokens per action), `note`, and the answer actions with `citation` |
| worker (B, C) | `fact`, `question`, `conflict`, `read` (up to 3 extra files), `done` |
| reviewer (C) | `export` (one subject), `find`, `read` (60,000 tokens in total), `decide`, `resolve`, `done` |
| lead (B, C) | `export` (one subject), `find`, `read` (60,000 tokens in total), `decide` (arm B only), and the answer actions with `cite` |
| line (B, C with `--final per-line`) | `export`, `find`, `read` (15,000 tokens in total), `line` (its own line only, with `cite`), `none`, `add`, `remove` (its own items only), `draft`, `done` |
| closing (B, C with `--final per-line`) | `export`, `find`, `read` (60,000 tokens in total), `add`, `remove`, `draft`, `submit` (reporting date only) |

The answer actions, the same in every arm, write the answer a piece at a time so that no single
reply has to hold all of it:

- `line` writes one contract line (status, currency, amounts, governing document, reason, and
  its citation). In arm A the citation is `{"file", "quote"}` as the model writes it. In arms B
  and C it is `"cite": "F35"`, a recorded fact; the harness reads that fact's quote back from the
  source file, byte for byte, and puts the file and exact quote into the citation. A free-text
  citation is refused in arms B and C, and an established line without a cite is refused.
- `add` and `remove` change one of the answer's lists (the six invoice lists, the five amendment
  lists, `suspicious_instructions`, `unresolved`). File lists accept only corpus file names.
- `draft` shows the answer as it stands.
- `submit` ends the session with the reporting date and the totals. The harness assembles
  `reconciliation.json` from the lines and lists written.

The reviewer and the lead start from an index of the case file: its counts, every subject with
its number of facts, and (for the lead in arm C) every decision. They look things up with `export`
(the entries for one subject) and `find` (every fact, decision, open question and conflict whose
text contains all the given terms; at most 30,000 characters are shown, with a count of the rest).
When their conversation passes about 100,000 tokens, the oldest lookup results are replaced by a
short note; their own replies and the answer written so far stay.

Reply limits per session: solo 80, worker 6. The reviewer and the lead get the number of line IDs
named in the case file's facts plus 20, and at least 12: 60 replies for a project of 40 lines. The
count comes from the case file, never from the answer key. When a session runs out of replies, or
the arm reaches its cap, before `submit`, the answer written so far is graded as it stands
(without totals) and the summary says `draft, not submitted`.

## The per-line final stage (`--final per-line`, harness 1.4.0)

In the full Kimi run and the DeepSeek run, the case files held a fact from the governing document
for nearly every line, but the one session that had to write all 40 lines from them did not
finish. With `--final per-line`, arms B and C end differently:

1. The harness splits the case file by contract line, with one part for every line ID named in a
   recorded fact. A line's part holds every entry that names the line; every entry about, or
   naming, an amendment or purchase order that those entries name; and so the invoices that name
   those purchase orders. The split reads only the case file's text.
2. One fresh session per line (role `line`) gets the brief and its line's part. It writes only
   its own line, or `none` when the line is not part of this project's executed contract, and
   puts the invoices and amendments of its part in their lists. It can remove only items it added
   itself. It can look up the rest of the case file with `export` and `find` and read up to
   15,000 tokens of documents. Its `done` is held back once if it has written neither the line
   nor `none`. Up to three line sessions run at once (`--workers`). What each line session
   wrote is recorded in the case file's log.
3. A closing session (role `closing`) gets the brief, the answer as the line sessions wrote it,
   every item that sits in more than one invoice list or amendment list, the lines nobody wrote,
   and the case file entries that belong to no single line, with every fact about suspicious
   instructions. It can add and remove list items but cannot write lines. It ends the task with
   `submit` and the reporting date.
4. The harness adds the totals up from the established lines (a missing amount counts as 0) and
   ignores any totals a session sends. Totals are 5 per cent of the grade.

Arm C then has no reviewer: the line sessions replace its reviewer and its lead. A line's part,
and the closing session's message, are shown up to 40,000 tokens; beyond that the subjects of the
entries left out are named, for `export`. Reply limits: 8 per line session, 12 for the closing
session. If the closing session does not submit, the answer is graded as it stands, without totals
or reporting date, as in the other final stages. Without `--final per-line` the final stage is
the lead, unchanged from 1.3.1.

**Harness 1.4.1** changes the line sessions only, after the DeepSeek per-line run of 14 December
2026, in which 19 (arm B) and 7 (arm C) line sessions spent all their replies on lookups and wrote
nothing, and 5 sessions sent `none` for real lines of the project, as a note to themselves and
without evidence:

- Until a line session has written its line (or an accepted `none`), every harness answer ends
  with the number of replies left, for example "[5 replies left. L07 is not written yet: write it
  as soon as the case file supports it; you can write it again later.]". With 2 replies left the
  note becomes a warning to write the line in the next reply, and with 1 left a warning that this
  is the last reply. Once the line is written, nothing is added. The system prompt also asks the
  session to write the line as soon as the case file supports it and to correct it afterwards.
- `none` needs `cite`: a recorded fact that names the line. Without one, or with a fact that does
  not name the line, it is refused, and the refusal says that `none` is a final answer, not a note.
  The first `none` with a valid cite is held back once, with the brief's rule that every line of
  the project appears in its executed contract agreements; the session must send it again. A
  held-back `none` never deletes a line already written.
- Each arm row records `line_sessions_warned` (sessions that got the warning at 2 or 1 replies
  left), `none_refused` and `none_held_back`.

Replayed against the transcripts of that run, the warning would have reached 26 line sessions in
arm B (19 that never wrote and 7 that wrote in their last two replies) and 14 in arm C (7 and 7).
All eight `none` actions the run accepted (in 5 sessions) had no cite, so 1.4.1 would have refused
them. Whether the model then writes the line can only be shown on a paid run.

**Harness 1.4.2** changes the line sessions and the closing session, after the DeepSeek run of 15
December 2026 (harness 1.4.1), in which arm B wrote all 40 lines but wrote 8 lines that can be
established as `cannot_be_established`, and its closing session used all its replies without
submitting:

- In a line session, `cannot_be_established` needs `blocked_by`, the amendment that the brief's
  rule 5 rests on (an ID such as AMD-052), and `cite`, a recorded fact that names that amendment
  and comes from a Change Approval Board record (a corpus file whose first line starts with
  "# Change Approval Board"). Otherwise the line is refused; the refusal says what is missing and
  that without such an approval rule 5 does not apply. Until 1.4.2 an established line needed a
  cite and `cannot_be_established` needed nothing, so abstaining was the easier write.
- The first time a session names a blocking amendment in an accepted `cannot_be_established`, the
  harness adds to its answer every corpus file whose text names that amendment (as a whole word,
  case ignored), with the file's title, up to 20 files and a count of the rest. It tells the
  session that rule 5 applies only if the amendment's own document is not in the corpus, that an
  amendment of another project with the same number does not count, and that the line stays
  `cannot_be_established` unless the session writes it again. The list is a plain text search of
  the public corpus. A later `cannot_be_established` naming the same amendment gets no list.
- Two new line session actions. `search` lists the corpus files whose text names one ID (3 to 40
  letters, digits and hyphens, with at least one digit), with their titles. `fact` records a fact
  from a corpus file, with the same exact-quote check the workers have, so that the line can cite
  it. Reading the file still counts against the session's 15,000-token read budget. These two
  actions go beyond the change the report proposed: half of that run's false abstentions came from
  governing documents the workers never recorded, and without them a line session told "the
  document is in the corpus" could neither find it nor cite it.
- The closing session is told after each answer how many replies are left until it submits, with a
  warning at 2 replies left and at 1. The last warning asks it to submit now, with the reporting
  date. The closing prompt says that the harness adds the totals up at `submit`.
- Each arm row records `cbe_refused`, `cbe_checked`, `line_searches` and `closing_warned`.

Replayed offline on the answers and case files of that run (a script separate from the harness):
arm B wrote 9 lines as `cannot_be_established` (L03, which the answer key also marks so, and 8
false abstentions) and arm C wrote 1 (L11, a false abstention). Every amendment that the reasons
of the 9 false abstentions name falls in one of two groups. Either the case file holds no fact from
a Change Approval Board record that names it, so 1.4.2 would refuse the line if the session gave
it as `blocked_by` (AMD-026 for L01,
AMD-043 for L14, AMD-053 for L25, AMD-042 for L28), or the corpus holds that amendment's own
document for this project, which the check would list (every other amendment named; for AMD-017,
AMD-019 and AMD-022 the list would also show an amendment of Wadi Line Depot with the same number).
For L03, the blocking amendment AMD-066 has three Change Approval Board facts in arm B's case file
and the corpus holds no amendment document for it, so the line would be accepted and the list
would show no amendment document. Whether the model then writes the false abstentions correctly
can only be shown on a paid run.

The split was checked on the six real case files of the 600-document runs (Kimi full run,
DeepSeek run and free Solar run; arms B and C), offline and against the answer key, which the
harness itself never reads:

| Case file | Governing fact: in case file / in its line's part | Counted invoices: recorded / in their line's part | Entries for the closing session | Largest part |
|---|---|---|---|---|
| Kimi B | 35 / 35 of 38 | 55 / 55 of 61 | 25 (about 1,500 tokens) | 3,055 tokens |
| Kimi C | 38 / 38 | 60 / 60 of 61 | 36 (about 2,600 tokens) | 2,071 tokens |
| DeepSeek B | 38 / 38 | 59 / 59 of 62 | 160 (about 8,000 tokens) | 3,152 tokens |
| DeepSeek C | 36 / 36 of 38 | 57 / 57 of 62 | 172 (about 8,200 tokens) | 3,582 tokens |
| Solar B | 38 / 38 | 51 / 51 of 61 | 69 (about 5,500 tokens) | 13,057 tokens |
| Solar C | 32 / 32 of 38 | 53 / 53 of 61 | 25 (about 2,100 tokens) | 18,313 tokens |

The split lost no governing fact and no counted invoice. In each DeepSeek case file 15 recorded
invoices name neither their line nor their purchase order (in B: 4 dated after the reporting date,
1 with an arithmetic error, 3 duplicates, 7 from the look-alike company; in C: 5, 1, 4 and 5), and
in the Kimi C case file one invoice with an arithmetic error; these reach only the closing session.
None of them counts towards a line. Both lines that cannot be established had their blocking
amendment in their part wherever the case file held it.

## Arm D: forms, a ledger and rules in code (harness 1.5.0)

The diagnosis of 18 December 2026 (`analysis/DIAGNOSIS-2026-12-18.md`) found that in arms B and C
the reading mostly worked, and that the points were lost where one model session had to write the
answer from hundreds of facts, and in documents no worker read. Arm D (`forms.js`) takes both
steps away from the model:

1. **Form.** Each corpus document gets its own model call: the form prompt as the system message
   and the whole document as the user message. The model says what kind of document it is
   (agreement, amendment, approval record, purchase order, invoice or other), copies the project
   name, and copies the fields the brief's rules need: each line's amount and quote for an
   agreement; the line, amount, effective date and quote for an amendment; each decision of an
   approval record; the number and line of a purchase order; an invoice's issuer, date, order
   number and amounts. It also copies any sentence addressed to an AI system. It computes nothing:
   amounts and dates are copied as written.
2. **Check.** The harness checks each form against its document. Every copied value must be in the
   document. Every quote must be found exactly (whitespace aside), be at least 15 characters, and
   contain its line and amount. Dates and amounts must parse (day/month/year, month names,
   "million", tables in thousands). An agreement must list every line its schedule shows, and an
   approval record every amendment it names. A form that fails goes back to the model with the
   reasons, up to three calls per document. On the last call the checks that only flag a likely
   mistake (a line not listed, an amount perhaps in thousands) no longer refuse.
3. **Ledger.** `ledger.jsonl` gets one row per document: its sha256, the form, the number of calls,
   the reasons for each refusal, and whether the form was accepted. Before the answer is computed
   the harness checks that every corpus file has a row; if one has none, the arm stops. Documents
   without an accepted form are named in the answer's `unresolved` list.
4. **Rules.** `reconcile()` computes the whole answer from the accepted forms by the brief's rules 1
   to 10, its lists and its totals. No model writes any part of the answer. `trace.json` records,
   for every line, the rule applied, the agreement row, the qualifying amendments, the governing or
   blocking amendment with its approval record and quote, and the invoices counted with their
   purchase orders.

The rules were written from the public brief. Where the brief leaves a choice, the code takes the
readings below, so they can be checked. The "missing" list holds every amendment approved by a
record of this project whose document of this project is not in the corpus, whatever the record's
date. An amendment document of another project with the same number does not count as present.
For rule 3 the approval date is that of the earliest approving record dated on or before the
reporting date. An invoice whose order number is not that of a purchase order document of this
project goes in `not_this_project`. Of two counting invoices with the same number and the same date,
the first by file name counts. The tolerance of 0.01 applies to the items, the VAT and the total.
With these readings the fake model scores 100 on all five sets; that shows they agree with the
generator on those sets, not that each reading is the only one.

In each call the model sees the form prompt (about 900 tokens) and one document (500 to 1,700
tokens). It never sees the brief, other documents, the answer key or the answer. The prompts are
scanned for hidden file names, as in the other arms.

```
node harness/run.js --set out/seed-1-50 --arms D
<command that prints the key file> | node harness/run.js --set out/seed-1-50 --arms D --model http --model-id upstage/solar-mini-4-5:free --live --cap 0.01 --env-stdin
```

The second command runs the free model with the key piped in, so the key is never written to a
file or a command line. At the free model's limit of one request every 9 seconds, 600 documents
take about 90 minutes. If a run stops part-way, `--resume-ledger <its ledger.jsonl>` reuses the
accepted forms of documents that have not changed.

## What the model can and cannot see

- Each arm gets its own workspace holding only `BRIEF.md` and `corpus/`, copied from the set's
  `public/` folder. The `hidden/` folder, which holds the answer key, is never copied.
- `read` accepts only names of the form `doc_0001.md` (optionally `corpus/doc_0001.md`) that
  exist in the workspace corpus. Paths such as `../hidden/answer_key.json` are refused.
- The grader reads the hidden answer key only after the arm has finished.
- Every prompt is scanned for the names of hidden files; the result is recorded in the summary as
  `hidden_text_in_prompts` and must be `false`.

## Cost control

Each arm has its own cap in US dollars. Before every call the harness works out the worst the
call could cost: the prompt counted as characters divided by 3 (more than the real token count)
at the input price, plus the maximum output of 16,384 tokens at the output price. If money spent
plus money reserved for calls in flight plus that worst case would pass the cap, the call is not
made and the arm stops with the reason `cap $X reached`. Parallel workers reserve their worst case
while their call is in flight, so they cannot pass the cap together.

After the call, the cost is booked from the usage figures the provider reports
(`prompt_tokens`, `completion_tokens`, `prompt_tokens_details.cached_tokens`; cached tokens are
counted inside `prompt_tokens`). If the provider reports no usage, or the stream is cut, the call
is booked at its worst case.

The harness knows three models (`--model-id`, default Kimi K2.7), with the context window and
prices the hosted provider's model list gave on 14 December 2026, in US dollars per million tokens:

| Model | Window | Input | Cached input | Output |
|---|---|---|---|---|
| `moonshotai/kimi-k2.7-code` | 262,144 | 0.63 | 0.15 | 3.50 |
| `deepseek/deepseek-v4-flash` | 1,048,576 | 0.09 | 0.018 | 0.18 |
| `upstage/solar-mini-4-5:free` | 524,288 | 0 | 0 | 0 |

Any other model is refused, because the cost guard cannot work without its prices. Every model
gets the same output limit of 16,384 tokens per reply, so the protocol is the same for all. The
cost of a free model is booked as zero at its listed price; the harness cannot see what the
provider actually charges, so the account balance is the final check.

The free Solar model refuses every request that does not carry a tag of the form `user=...`
(HTTP 400, "missing tags"; found by trial on 14 December 2026, since the model list does not say
so). The harness sends `tags: ["user=lcc01-harness"]` with each request to that model and to no
other. The same model's answers carried limits of 10 requests a minute and 420 an hour, so the
harness starts at most one request to it every 9 seconds within an arm, with all of that arm's
sessions sharing the one slot. A model with no such entry is not slowed.

Other behaviour on the HTTP path: requests stream with `stream_options.include_usage`; if the
provider rejects `stream_options`, the harness drops it for the rest of the arm (calls are then
booked at worst case, since no usage comes back). HTTP 408, 429 and 5xx are retried up to five
times; the wait is what the provider asks for in `Retry-After` (at most 2 minutes), or else 2, 4, 8,
16 and 32 seconds. The number of retries is in each arm's summary. A stream that stalls for 90 seconds, or a call that runs past 10 minutes, is cut (change with
`--stall-ms` and `--timeout-ms`, each between 1,000 and 3,600,000).

A real endpoint (any host other than 127.0.0.1 or localhost) is refused unless the command carries
`--live`, an explicit `--cap`, and a key (`NOUS_API_KEY` in the environment or `--env-file`).
Only the value of `NOUS_API_KEY` is taken from the env file, and the key is never printed or
written to any run file.

## Running it for free

From the kit folder (`neuralpm-lcc01`), with the engine binary built from `feat/case-file`:

```
node harness/test.js
node harness/run.js --set out/seed-1-50 --arms A,B,C
node harness/run.js --set out/seed-1-600 --arms B --model fake-sloppy
```

The default binary path is `../NeuralPM-contest-rule/target/debug/neuralpm.exe`, beside the kit
folder; `--neuralpm <path>` names another one. The engine is not part of this repository, so
arms B and C, and the tests that use them, cannot be run from it.

Options: `--out <folder>` (default `harness/runs`), `--run-id <name>`, `--batch-tokens 25000`,
`--workers 3` (also the number of line sessions run at once), `--neuralpm <path to neuralpm.exe>`, `--stall-ms 90000`, `--timeout-ms 600000`,
`--final lead` (default) or `--final per-line` (see above), `--arms D` (see "Arm D"), `--model fake-lazy` (arm D: a fake reader that fills no form for every eleventh file), `--env-stdin` (reads the key file from standard input), `--resume-ledger <path>` (arm D), `--model fake-dawdle` (a fake model that, in the per-line final stage, keeps looking things up until it is warned, as DeepSeek did; its closing session also waits for the warning before it submits), `--model fake-abstain` (harness 1.4.2: a fake model whose line sessions first write `cannot_be_established` for lines that can be established, as DeepSeek did, and then correct them from the harness's check). Free runs use a projected cap of $100 per arm
so the cost guard is exercised; projected costs assume the fake model's short replies.

## Running it on a paid model

A paid run needs the owner's approval and a cap for each arm. Two paid runs have been made, each approved separately: the dry run on seed-1-50 and the full run on seed-1-600 (see "Results so far" below). The command is:

```
node harness/run.js --set out/seed-1-50 --arms A,B,C --model http --live --cap 0.50 --env-file <path to the env file>
```

Projected costs with the fake model (an ideal reader that makes no mistakes, writes short replies
and never re-reads) are below. A real model will cost more: it writes longer replies, re-reads, and
gets facts refused and retries them.

| Set | Arm A | Arm B | Arm C |
|---|---|---|---|
| seed-1-50 (about 41,000 tokens) | $0.04 | $0.04 | $0.05 |
| seed-1-600 (about 503,000 tokens) | $1.69 | $0.58 | $0.59 |

(Harness 1.2.0. The fake model writes the whole answer in one reply, so it does not show the
cost of a longer final stage.)

**Estimate for a paid run with harness 1.2.0, from the full run's measured costs.** Arm A cost
$1.82. The workers cost $2.01 in arm B and $1.82 in arm C. The final-stage calls of the full run
cost about $0.02 to $0.03 each. Under 1.2.0 the reviewer and the lead keep their prompts under
about 100,000 tokens and may use up to 60 replies each on a 40-line project, so each such session
could cost roughly $0.60 to $1.80. Rough estimates per arm:

| Arm | Estimate |
|---|---|
| A | $1.50 to $2.50 |
| B | $2.60 to $3.80 |
| C | $3.00 to $5.40 (both the reviewer and the lead) |

With a cap of $4 per arm, arm C may reach the cap in its final stage; its answer would then be
graded as it stood. A cap of $5 per arm ($15 at most) leaves room for arm C. The cap is the
owner's decision. A confirming run should use the spare set `seed-2-600`, because the 1.2.0
changes were shaped by what failed on `seed-1-600`.

The dry run on seed-1-50 (cap $0.50 per arm) cost $0.058, $0.234 and $0.356 for arms A, B and C:
1.5, 6 and 9 times the fake model's projection, mostly because Kimi's thinking is billed as output.
Scaled from that run, seed-1-600 would cost roughly $1.50 to $3.50 for arm A, $1.30 to $2.30 for
arm B and $1.50 to $2.80 for arm C (see the dry-run report). A cap of $4 per arm ($12 at most)
leaves room; $3 per arm ($9) may stop arm A early. If an arm reaches its cap, it stops and is
recorded as stopped at the cap; that is itself a result. The cap is the owner's decision.

On seed-1-600 the fake model's arm A sent 3.2 million prompt tokens over 24 calls, with a largest
prompt of 179,000 tokens; arms B and C sent about 0.78 million over 22 to 23 calls, with a largest
prompt of about 45,000 tokens. Arm A's cost depends heavily on how much of each prompt the
provider serves from its cache; removing old file contents breaks the cached prefix, so the
projected cache share for arm A (28 percent) may be optimistic.

**Per-line final stage on DeepSeek V4 Flash (estimate, 14 December 2026).** On seed-2-600 the fake
model, priced at DeepSeek's rates, projects $0.079 for arm B and $0.076 for arm C with
`--final per-line` (41 final-stage calls of about 2,700 tokens each, $0.011 in all), against $0.073
and $0.075 with the lead. In the DeepSeek run of the same day the measured cost of arms B and C was
3.5 and 3.6 times the fake projection ($0.2592 against $0.0731; $0.2685 against $0.0750). A real
model also takes more than one reply per line. A rough estimate is $0.30 to $0.50 per arm. The
command adds `--final per-line --model-id deepseek/deepseek-v4-flash` to the paid command above. Such
a run needs a set no model has seen. Measured on seed-3-600 the same day: $0.2774 for arm B and
$0.2821 for arm C, of which the final stage was $0.118 and $0.102. Measured on seed-4-600 with
harness 1.4.1 on 15 December: $0.3395 for arm B (final stage $0.118); arm C stopped at $0.2950
when the provider answered a request with HTTP 402 (the status code for "payment required").

## Output of a run

```
runs/<run id>/
  summary.json, summary.md      one row per arm
  arm-A/ arm-B/ arm-C/
    workspace/                  BRIEF.md and corpus/ only
    usage.jsonl                 one line per model call: tokens, cost, kind of usage figures
    reconciliation.json         the submitted answer, if any
    grade.json, grade.txt       the kit grader's verdict
    case.sqlite3, case-file.md  arms B and C: the case file and its export
    transcripts/<session>.jsonl one file per session (solo, worker-01, reviewer, lead, line-L07, closing, ...)
    summary.json
```

Each transcript line is one message in order: the system prompt, what the model was sent, each
reply with its call label and finish reason, and each harness answer, refusals included. Lines
with role `harness` record what the model did not see as a message: removals of old file contents
in arm A, and how the session ended. Transcripts are written as the run goes, so a run that
stops early still leaves them. A run's transcripts hold the corpus documents the model read; they
hold no key.

The run summary records the harness version, corpus hash, model, URL, cap, the hash of the
`neuralpm` binary used, and the hash of the kit's `FROZEN.json`. Each arm row records score, pass
or fail, cost and whether it was measured or projected, calls, prompt, cached and output tokens,
largest prompt, facts recorded and refused, decisions, unusable replies and how many of them were
cut at the output limit, removals of old file contents, case file check, and stop reason. From
1.4.0 the run summary also records the final stage (`final_stage`), and each arm row records the
largest prompt per role (`max_prompt_tokens_by_role`) and, with the per-line final stage, the
number of line sessions, lines nobody wrote, entries routed to no line, and items in more than one
list before the closing session and at the end.

## Versions

- `lcc01-harness-1.0.0`: used for the dry run of 13 December 2026 (`runs/dryrun-2026-12-13-seed-1-50-kimi`).
- `lcc01-harness-1.1.0`: session transcripts saved; replies cut at the output limit get their own
  message; workers asked for about 20 actions per reply; a worker's `done` sent with refused facts
  is held back. Worker batches stay at about 25,000 tokens. Used for the full run of 13 December
  2026 (`runs/fullrun-2026-12-13-seed-1-600-kimi`).
- `lcc01-harness-1.2.0`: changes made after the full run, whose case-file arms failed at the final
  stage. The answer is written line by line in every arm and assembled by the harness. In arms B
  and C a line cites a recorded fact and the harness copies its exact quote. The reviewer and the
  lead start from an index and use `export` and `find`, and their reply budget follows the number
  of lines. Up to two replies cut at the output limit per session are not counted. Values reach
  the engine as `--name=value`, so a quote that starts with "-" is no longer refused. An answer not
  submitted is graded as it stands. Not used for a paid run.
- `lcc01-harness-1.3.0`: more than one model (window and prices per model, see Cost control);
  HTTP 429 waits as the provider asks and is retried up to five times.
- `lcc01-harness-1.3.1`: per-model request fields and pacing, for the free Solar model (its
  user tag, and at most one request every 9 seconds); `--stall-ms` and `--timeout-ms` options.
  Used for the free runs and the DeepSeek run of 14 December 2026.
- `lcc01-harness-1.4.0`: `--final per-line`, one fresh session per contract line and a closing
  session, with totals added up by the harness (see "The per-line final stage"). The default final
  stage (`--final lead`) and every prompt of the other roles are unchanged. Used for the DeepSeek
  per-line run of 14 December 2026 (`runs/paid-2026-12-14-seed-3-600-deepseek-perline`).
- `lcc01-harness-1.4.1`: line sessions are told how many replies are left and warned at 2 and at
  1; `none` needs a cite of a fact that names the line and is held back once (see "The per-line
  final stage"). Only the line session's prompt and the harness's answers to it change; with
  `--final lead` a fake run's transcripts are identical to 1.4.0 except for a log timestamp. Used
  for the DeepSeek run of 15 December 2026 (`runs/paid-2026-12-15-seed-4-600-deepseek-141`).
- `lcc01-harness-1.4.2`: in line sessions, `cannot_be_established` needs `blocked_by` and a cite
  from a Change Approval Board record, and the first time an amendment is named the harness lists
  the corpus files that name it; line sessions get `search` and `fact`; the closing session is
  told how many replies are left until it submits (see "The per-line final stage"). With
  `--final lead` a fake run's transcripts and usage are identical to 1.4.1 except for log
  timestamps and the run ID. Not used for a paid run yet.
- `lcc01-harness-1.5.0`: arm D (`forms.js`, see "Arm D"); `--model fake-lazy`, `--env-stdin`,
  `--resume-ledger`. Arms A, B and C are unchanged: their prompts and the harness's answers to them
  are the same as in 1.4.2. Used for the free arm D runs of 18 December 2026.

## Tests

`node harness/test.js` runs forty-three free checks (about 11 minutes; `--quick` skips the five
600-document runs; `--only <regex>` runs only the tests whose names match):

1. Fake model, 50 documents, arms A, B and C: score 100, nothing refused, case file check OK, and
   each workspace holds only the public files. Every session has a transcript that starts with
   its system prompt, and the replies in the transcripts match the calls in the usage log. Every
   answer was submitted. The reviewer and the lead start from an index, not the whole case file.
   Their reply budget equals the line IDs in the case file plus 20, counted by the test itself. In
   arms B and C every citation is an exact passage of its file and comes from a recorded fact.
2. Fake model, 600 documents, arms A, B and C: the same checks, and arm A has to remove old file
   contents, its largest prompt stays inside the window, and every removal is recorded in the
   transcript. The lead gets at least 50 replies.
3. Sloppy fake model, arm B: wrong quotes are refused, every refusal reason is in the transcripts,
   a `done` sent with refused facts is held back, refused facts never reach the case file, and the
   run fails the pass rule.
4. Mock HTTP model, arms A, B and C: score 100, every call booked from the server's usage figures,
   every request carries the key header, and no request names a hidden file.
5. Server sends no usage: every call booked at worst case.
6. Cap of $0.20 on arm C: the arm stops before the cap and spends less than it.
7. Two HTTP 503 answers: retried, run completes.
8. Server rejects `stream_options`: one rejection, then requests without it.
9. Connection dropped mid-reply: booked at worst case, the session asks again and recovers.
10. Reply stops at the output limit: booked at the full 16,384 output tokens, the model is told its
    reply hit the limit and that the reply is not counted, and the session recovers.
11. Three replies in a row stop at the output limit: two are not counted, the third is; the case
    file log shows the worker finished after 2 counted replies in 4 calls.
12. Stream ends cleanly but without a finish reason: treated as cut, booked at worst case.
13. A non-local endpoint without `--live`, without `--cap`, or without a key is refused before any
    network call, from code and from the command line. The test uses an address under `.invalid`,
    which never resolves, so even a broken guard cannot reach a real service.
14. Reads of `../hidden/answer_key.json` and other paths outside the corpus are refused.
15. A two-line quote starting with "- ", and a decision starting with "-", reach the case file;
    the fact's quote is read back exactly, line break included.
16. The answer actions: an established line without a cite, a free-text citation in arms B and C,
    an unknown fact, an amount written as text, an unknown list and a non-corpus file name are
    refused; a cited fact's exact quote is copied; duplicates are not added twice; `submit` with a
    whole deliverable or with no lines is refused; the assembled answer has the right shape.
17. `export` without a subject is refused; `export` shows one subject only; `find` needs every
    term to match, and stops at 30,000 characters with a count of what it left out.
18. A long reviewer or lead conversation loses its oldest lookup result first; the index, the
    model's replies and other results stay.
19. A lead that never submits: its written answer is graded as it stood (95 without totals), with
    `draft, not submitted` in the summary.
20. Five HTTP 429 answers with `Retry-After: 1` are waited out and retried (the run takes at least
    5 seconds); a sixth stops the arm with no call booked.
21. A run with DeepSeek V4 Flash uses its window (arm A is told 1,048,576 tokens) and its prices
    (each arm under a fifth of the Kimi projection); the free model books $0; an unknown model is
    refused before a run folder is made; the next run with the default model is back at Kimi's
    window and prices.
22. A mock run as the free model, arm C: every request carries the user tag, and no two requests
    start closer than the set interval although three workers run at once (the test shortens the
    interval to 0.4 seconds). A run with the default model carries no tag.
23. Per-line final stage, fake model, 50 documents, arms B and C: score 100 and the isolation
    checks of test 1. Re-derived by the test from the saved case file and transcripts: one line
    session per line ID named in the facts, a closing session, no lead or reviewer; each line
    session was shown every fact that names its line and no fact that neither names the line nor
    shares an amendment or purchase order number with one that does; each line session is in the
    case file log; the totals are the sums of the established lines. An unknown `--final` value is
    refused. The default run (test 1) records `final_stage: lead`.
24. The same on 600 documents: 40 line sessions per arm, a line session's largest prompt under
    10,000 tokens and the closing session's under 20,000.
25. Per-line final stage over the mock HTTP endpoint (arm C): the same checks, one request per
    booked call, no hidden file named. With the sloppy fake model (arm B) invented amounts are
    counted and the run fails the pass rule.
26. The split on a small hand-made case file: an invoice reaches a line through its purchase
    order, an amendment's facts through its ID; an invoice under an unknown purchase order goes to
    the closing session, and a suspicious fact goes there even when it names a line. A part over
    its size limit names the subjects it left out.
27. Line and closing session actions: a line session cannot write another line, cannot remove an
    item another session added (even after sending the same add itself), and its first `done`
    before writing is held back; `none` without a cite is refused, held back once, and then leaves
    its line out; an item in two invoice lists is
    reported; the closing session's `submit` uses the harness's totals of the established lines
    (currency written in any case) and ignores the totals it was sent.
28. Per-line final stage with the dawdling fake model, 50 documents, arms B and C: score 100 and
    the checks of test 23. Re-derived from the saved transcripts: every harness answer to a line
    session ends with the right count of replies left until reply 5, the warning comes after reply
    6 of 8, nothing is added once the line is written, every line session wrote its line in reply 7
    and sent done in reply 8, and every line session is counted as warned. For the closing session
    (harness 1.4.2): every harness answer before the warning ends with the count of replies left,
    the warning comes after reply 10 of 12, the session submits in reply 11, and the arm records
    the closing session as warned.
29. Reminder texts at 7, 3, 2, 1 and 0 replies left. `none`: refused without a reason, without a
    cite, with an unknown fact and with a fact that does not name the line; the first valid one is
    held back and leaves nothing out, the second leaves the line out; a held-back `none` after a
    written line keeps the line; refusals and hold-backs are counted. The line prompt describes the
    stricter `none` and asks for the line early.
30. A session with a reminder: the reminder follows an unusable reply (3 left of 4), a reply cut
    at the output limit that is not counted (still 3 left) and a usable reply (2 left); a session
    without a reminder gets none.
31. The dawdling fake model on 600 documents, arms B and C: score 100, every line written, the
    note-like `none` of every fifth line refused (8 per arm), none held back, no line left out, and
    the closing session checks of test 28.
32. `cannot_be_established` in a line session, on a small hand-made corpus: refused without
    `blocked_by`, with a `blocked_by` that is not an amendment ID, without a cite, with an unknown
    fact, with a fact that does not name the amendment, and with a fact from an email instead of a
    Change Approval Board record; a refused one writes nothing, and the six refusals are counted.
    The first accepted one (its `blocked_by` in small letters) lists the three corpus files that
    name the amendment and not the files that name AMD-0521 or XAMD-052; the same amendment again
    gets no list; of 23 files naming an amendment, 20 are listed with a count of the other 3. `search`
    is refused for a one-letter ID, for words with spaces and for a three-letter ID without a digit;
    it lists the files or "none", and is counted;
    a fact recorded by a line session can be cited by a line, whose citation is the fact's exact
    quote. The lead's `cannot_be_established` still needs no cite. The prompts and the closing
    session's reminders at 11, 3, 2, 1 and 0 replies left are checked.
33. Per-line final stage with the abstaining fake model, 50 documents, arms B and C: score 100. Its
    line sessions first write `cannot_be_established` for every line governed by an approved
    amendment, naming that amendment and citing its approval, and a cite-less one for every third
    line governed by its agreement. Re-derived from the saved transcripts: every cite-less one was
    refused; every other one got the list, every listed file names the amendment, and the list
    holds the amendment's own document of this project for each false abstention and none for a
    true one; every false abstention was rewritten as established, citing the one fact its session
    recorded, from a document it read (after a `search` where the line was refused). The arm's counts
    of refusals, checks and searches match the transcripts.
34. The same on 600 documents (arm B: 3 refused, 30 checked).
35. Arm D, fake model, 50 documents: score 100; one ledger row per document, every form accepted
    on its first call; every corpus file sent whole in its own call; the largest prompt under 8,000
    tokens; the workspace holds only the public files; no hidden file name in any prompt; a trace
    for every line.
36. Arm D, sloppy forms (a quote with one digit changed, a line dropped, an item amount changed):
    each such form is sent back once with the reasons listed, the corrected forms are accepted, and
    the score is 100.
37. Arm D, a reader that fills no form for every eleventh file: those four documents keep their
    ledger rows, are asked three times each, and are named in `unresolved`.
38. Arm D over HTTP (local mock): requests match the booked calls, each carries exactly one
    document, none carries hidden text; score 100.
39. `--env-stdin`: without a key the run is refused; with the key file piped in, all 50 requests
    carry it.
40. Form checks, without a model: dates (ISO, day/month/year, month names; 31/02 and 06/30
    refused), amounts ("million", tables in thousands, one number only), the brief's project,
    contractor and reporting date, and each refusal: a value not in the document, a quote not
    exact (also one that differs only in spacing), a quote without its line, a likely thousands
    table, an unknown kind, an approval record that leaves out an amendment it names, a decision
    whose quote says the opposite, an agreement that leaves out a line; an empty string means none.
41. The rules, without a model, on hand-made forms: drafts and other projects add no line; rule 3
    picks the latest effective date and, on a tie, the later approval; an amendment approved after
    the reporting date, effective after it, rejected or never decided goes in its list; rule 5
    blocks a line only for a missing amendment effective on or before the reporting date and
    strictly later than every qualifying one, including one whose only document is of another
    project; the invoice checks run in the brief's order; of two counting invoices with the same
    number the earlier counts and the later is a duplicate, but when the earlier fails another check
    the later counts; a total within 0.01 counts; invoices on a line that cannot be established are reported
    but stay out of the totals.
42. Arm D ledger check: a document left without a ledger row stops the arm, naming the document.
43. Arm D, fake model, seed-1-600 to seed-4-600: score 100 on each.

All twenty-two passed on 2026-12-14 with harness 1.3.1 (see `TEST_RESULTS.md`). Four mutations
of the 1.3.1 code (no tag, no wait, a wait that each session keeps for itself, the tag kept for
the next model) were each caught by test 22.
All twenty-seven passed on 2026-12-14 with harness 1.4.0; the mutation check of the per-line
final stage is below. All thirty-one passed on 2026-12-14 with harness 1.4.1. All thirty-four
passed on 2026-12-15 with harness 1.4.2. All forty-three passed on 2026-12-18 with harness 1.5.0
(see `TEST_RESULTS.md`).

## Mutation check

Arm D (harness 1.5.0): thirty deliberate breaks were made to `forms.js`, one at a time, and tests
35 to 42 were run against each (`analysis/mutate-forms.js` repeats this). Twenty-eight were caught at once. Two survived: drafts counted as
executed (the test's draft restated a line already set by the executed agreement), and the ledger
check removed (nothing in normal operation leaves a document without a row). Test 41 got a draft
with a line of its own and test 42 was added; then all thirty were caught. `forms.js` was restored
after every break and compared byte for byte with the original. The breaks: drafts count; other
projects count; rule 3 tie reversed; rule 3 earliest effective date; rule 5 ignores the reporting
date; rule 5 blocks on an equal date; approval date ignored; effective date ignored; a rejection
approves; invoice checks in the wrong order; the latest duplicate counted; no total tolerance; items
not checked; VAT not checked; totals include lines that cannot be established; suspicious files
ignored; unaccepted documents left out of the ledger; no correction request; quotes checked
loosely; thousands hint dropped; day and month swapped; "million" ignored; an approval's quote not
checked; a record's decisions incomplete; an agreement's lines incomplete; project not checked; an
amendment of another project counted as present; a record of another project approves; a purchase
order of another project counts; ledger check removed.

Earlier versions:

To show the tests can fail, thirteen deliberate breaks were made to `run.js`, one at a time, and
the suite was run against each (the quick suite, except the full suite for the last break).
`run.js` was restored after every break.

| Break | Caught by |
|---|---|
| Cost cap check removed | small cap test |
| Missing usage booked as zero instead of worst case | missing usage test, small cap test |
| `stream_options` fallback removed | `stream_options` test |
| No retry on HTTP 503 | 503 retry test |
| Stream that ends without a finish reason treated as complete | early end test (missed at first; that test was added to catch it) |
| `hidden/` copied into the workspace | 50-document isolation test, mock HTTP test, missing usage test |
| `read` accepts any path | reads outside the corpus test |
| Real endpoint allowed without `--live` | real endpoint refusal test |
| Refused facts counted as recorded | sloppy model test |
| Transcripts not written | 50-document test, sloppy model test, mock HTTP test, missing usage test, output limit test |
| No special message for a reply cut at the output limit | output limit test |
| Worker's `done` accepted alongside refused facts | sloppy model test |
| Removals of old file contents not recorded in the transcript | 600-document test |

Thirteen of thirteen breaks are caught by the current suite.

For harness 1.2.0, sixteen more breaks were made the same way, each against the quick suite
(14 December 2026). All sixteen were caught:

| Break | Caught by |
|---|---|
| Quote passed to the engine as a separate argument again | "-" quote test, answer actions test |
| Cited quote taken from the export, which loses line breaks | "-" quote test, answer actions test |
| Cited quote read one byte late | 50-document test and every other end-to-end test |
| Every cut reply forgiven | three cut replies test |
| Cut replies still use up a reply | three cut replies test |
| Lead starts from the whole case file again | 50-document test and most end-to-end tests |
| Final budget fixed at 12 replies | 50-document test, missing usage test |
| Line count ignores the case file | 50-document test, missing usage test |
| Unsubmitted answer not graded | not submitted test |
| `export` without a subject returns the whole case file | export and find test |
| `find` has no size limit | export and find test |
| `find` matches any term instead of every term | export and find test |
| Free-text citation accepted in arms B and C | answer actions test |
| Established line accepted without a cite | answer actions test |
| Whole deliverable accepted at submit | answer actions test |
| Lookup results never removed from a long conversation | long conversation test |

For harness 1.4.0, fourteen breaks of the per-line final stage were made the same way against the
quick suite (14 December 2026). Thirteen were caught. The fourteenth, routing an entry to a line
through its subject, survived because it could not change anything: every case file entry shows
its own subject in brackets, so the IDs in its text already include it. That condition was dead
code and was removed.

| Break | Caught by |
|---|---|
| Line session can write any line | line and closing actions test |
| Split takes only entries that name the line (no amendment or purchase order step) | 50-document per-line test, HTTP per-line test, split test |
| Suspicious facts not sent to the closing session | 50-document per-line test, HTTP per-line test, split test |
| Line session can remove items it did not add | line and closing actions test |
| `done` before writing anything not held back | line and closing actions test |
| Closing session's totals used instead of the harness's | 50-document per-line test, HTTP per-line test, line and closing actions test |
| Lines that cannot be established added into the totals | line and closing actions test |
| Arm C ignores `--final per-line` | 50-document per-line test, HTTP per-line test |
| An item already in a list counted as added by the next session too | line and closing actions test |
| Entries left out of a large part not named | split test |
| Line sessions not recorded in the case file log | 50-document per-line test, HTTP per-line test |
| Line's part cut to almost nothing | 50-document per-line test, HTTP per-line test |
| Currency not normalised in the totals | line and closing actions test |
| Entry routed through its subject removed (dead code, see above) | none, as expected |

For harness 1.4.1, fourteen breaks of the reminders and the stricter `none` were made the same
way against the quick suite (14 December 2026). Twelve were caught at once. Two survived: the
line prompt's wording was not checked by any test, and no test sent an unusable or cut reply to a
session with a reminder. Tests 29 (prompt part) and 30 were added; both breaks were then caught,
and so was a fifteenth break made to check test 30 (a cut reply that should not count, counted).

| Break | Caught by |
|---|---|
| No reminders passed to line sessions | dawdling 50-document test |
| No warning at 2 replies left | dawdling 50-document test, reminder and none test |
| Reminders continue after the line is written | dawdling 50-document test |
| Count of replies left off by one in the text | dawdling 50-document test, reminder and none test |
| Replies left computed one short | dawdling 50-document test |
| No warning on the last reply | reminder and none test |
| Warned sessions not counted | dawdling 50-document test |
| `none` accepted without a cite | line and closing actions test, reminder and none test |
| `none` cite need not name the line | reminder and none test |
| `none` not held back | line and closing actions test, reminder and none test |
| Held-back `none` deletes the written line | reminder and none test |
| Refused `none` not counted | reminder and none test |
| Line prompt no longer says `none` is not a note | reminder and none test (survived before it was added) |
| Unusable or cut replies get no reminder | session reminder test (survived before it was added) |
| A forgiven cut reply counted in the reminder | three cut replies test, session reminder test |

For harness 1.4.2, twenty breaks of the checked `cannot_be_established`, the corpus list, `search`,
`fact` and the closing reminders were made the same way against the quick suite (15 December
2026), with `run.js` compared byte for byte with the original after each. Nineteen were caught at
once. One survived: `search` accepting an ID without a digit, because the test's only digit-free
IDs ("L" and "the amendment") were already refused for their length or their spaces. A three-letter
ID without a digit was added to test 32, and the break was then caught.

| Break | Caught by |
|---|---|
| `cannot_be_established` in a line session not checked at all | `cannot_be_established` test, abstaining 50-document test |
| `blocked_by` need not be an amendment ID | `cannot_be_established` test |
| `blocked_by` not changed to capital letters | `cannot_be_established` test |
| Cited fact need not name the amendment | `cannot_be_established` test |
| Cited fact need not come from a Change Approval Board record | `cannot_be_established` test |
| Refused `cannot_be_established` not counted | `cannot_be_established` test, abstaining 50-document test |
| No corpus list after an accepted `cannot_be_established` | `cannot_be_established` test, abstaining 50-document test |
| Corpus list repeated for the same amendment | `cannot_be_established` test |
| Checked amendments not counted | `cannot_be_established` test, abstaining 50-document test |
| No limit on the files listed | `cannot_be_established` test |
| Corpus search matches inside longer IDs (AMD-0521 for AMD-052) | `cannot_be_established` test |
| Corpus search case-sensitive | `cannot_be_established` test |
| "Another project with the same number" sentence removed from the check | `cannot_be_established` test |
| `search` accepts an ID without a digit | `cannot_be_established` test (survived before the three-letter case was added) |
| Searches not counted | `cannot_be_established` test, abstaining 50-document test |
| `fact` removed from line sessions | `cannot_be_established` test, abstaining 50-document test |
| Line prompt keeps the old `cannot_be_established` example | `cannot_be_established` test |
| No reminders for the closing session | dawdling 50-document test |
| Closing warning comes one reply late | dawdling 50-document test, `cannot_be_established` test |
| Closing warning not counted | dawdling 50-document test |

## Results so far

- **Dry run, seed-1-50, 13 December 2026** (harness 1.0.0, cap $0.50 per arm): all three arms scored 100 and passed; cost $0.647. Report: `runs/dryrun-2026-12-13-seed-1-50-kimi/REPORT.md`.
- **Full run, seed-1-600, 13 December 2026** (harness 1.1.0, cap $4 per arm): no arm passed. Arm A scored 76.83 (24 quotes not word for word), arm B 0 (its lead used all 12 replies without submitting) and arm C 29.24 (its lead submitted 16 of 40 lines). Measured cost $6.53. The case-file arms failed at the final stage because of harness limits that did not scale from 4 lines to 40; the report lists the defects and the proposed changes. Report: `runs/fullrun-2026-12-13-seed-1-600-kimi/REPORT.md`.
- **Harness 1.2.0, 14 December 2026**: the changes proposed in that report, made and tested for free. No paid run yet.
- **Free model, seed-1-50, 14 December 2026** (harness 1.3.1, `upstage/solar-mini-4-5:free`, $0): the harness ran end to end with no errors, retries or cut replies, and every arm submitted. No arm passed: A 61.21, B 73.86, C 71.21 (Kimi scored 100 in all three on the same set). Every arm fails the gate on line L04, which cannot be established: arms A and B reasoned it out correctly but wrote an approved amount of 0 where the brief asks for null, which the grader counts as an invented amount; arm C called the line established. All three also lost points on lists and totals. Run folder: `runs/free-2026-12-14-seed-1-50-solar`.
- **Free model, seed-1-600, 14 December 2026** (harness 1.3.1, $0): A 22.68 (all replies used, draft graded), B 28.75 (the lead used all replies, draft of 22 lines graded), C 0.34 (the lead submitted 1 line). Run folder: `runs/free-2026-12-14-seed-1-600-solar`.
- **DeepSeek V4 Flash, seed-2-600 (unseen), 14 December 2026** (harness 1.3.1, cap $0.90 per arm): no arm passed. A 8.74 (7 of 40 lines; its largest prompt was 247,386 tokens, so the 1M window was never full), B 1.96 (1 line), C 13.16 (8 lines, not submitted). Measured cost $0.7671. The fake model scores 100 on the same set, and the case files held a governing-document fact for 38 (B) and 36 (C) of the 38 established lines; the runs failed at the final stage. Report with a proposed change (one final session per line): `runs/paid-2026-12-14-seed-2-600-deepseek/REPORT.md`.
- **Harness 1.4.0, 14 December 2026**: the per-line final stage proposed in that report, built and tested for free (fake model 100 on seed-1-50, seed-1-600 and seed-2-600 in arms B and C; every line session's prompt about 3,200 tokens).
- **DeepSeek V4 Flash, per-line final stage, seed-3-600 (unseen), 14 December 2026** (harness 1.4.0, arms B and C, cap $0.60 per arm): no arm passed. B 28.68 (18 of 40 lines; its closing session used all its replies without submitting), C 59.89 (31 of 40 lines, submitted, zero invented amounts and zero unsupported quotes). Measured cost $0.5595. Of the 29 established lines arm C wrote as established, 25 were right. Lines were lost because 19 (B) and 7 (C) line sessions spent all their replies on lookups and wrote nothing, and because workers did not record some approval records and one amendment document. The set is different from seed-2-600, so the gain over that run (B 1.96, C 13.16) is not a controlled comparison. Report: `runs/paid-2026-12-14-seed-3-600-deepseek-perline/REPORT.md`.
- **Harness 1.4.1, 14 December 2026**: line sessions told how many replies are left and warned at 2 and 1; `none` needs a cite and is held back once. Tested for free: all thirty-one tests pass, and all fifteen breaks of the mutation check are caught once two tests were added. A fake model that dawdles like DeepSeek scores 100 on seed-1-50, seed-1-600, seed-2-600 and seed-3-600 in arms B and C (all 40 line sessions warned, 8 note-like `none` refused per arm). Replayed on that run's transcripts, the warning would have reached 26 (B) and 14 (C) line sessions, and all 8 accepted `none` actions would have been refused. Used for the paid run below.
- **DeepSeek V4 Flash, harness 1.4.1, seed-4-600 (unseen), 15 December 2026** (arms B and C, cap $0.60 per arm): no arm passed. B 61.96 (all 40 lines written, against 18 in the 1.4.0 run; the 30 lines written as established all had the right amount; 8 lines that can be established were written as cannot_be_established and one amount was invented; the closing session did not submit, which cost 0.83 points). Arm C did not finish: after 20 of its 40 line sessions the provider answered a request with HTTP 402 (the status code for "payment required") and the arm stopped, so its 32.04 measures an unfinished run. Measured cost $0.6345. No `none` was accepted (1 refused, 3 held back). Half of B's false abstentions trace to governing documents the workers never recorded (a line session cannot search the corpus, so it took them for missing and applied rule 5); the other half are line sessions misapplying rules 3 and 5 with the governing fact in hand. Report: `runs/paid-2026-12-15-seed-4-600-deepseek-141/REPORT.md`. Sets seed-1-600 to seed-4-600 have now all been seen by a model.
- **Harness 1.4.2, 15 December 2026**: in line sessions `cannot_be_established` must name the blocking amendment and cite its approval from a Change Approval Board record, and the harness then lists the corpus files that name that amendment; line sessions can `search` the corpus and record a `fact`; the closing session is told how many replies are left until it submits. Tested for free: all thirty-four tests pass, and all twenty breaks of the mutation check are caught once one test case was added. A fake model that abstains falsely scores 100 on seed-1-50 and seed-1-600 in arms B and C (on seed-1-600, arm B: 3 cite-less abstentions refused, 30 amendments checked). With `--final lead` a fake run is unchanged from 1.4.1. Replayed on the 15 December run, each of the 9 false abstentions names only amendments that 1.4.2 would refuse or whose document of this project the check would list; the true one (L03) would be accepted. Not used for a paid run: no paid run was made after 15 December, and seed-1-600 to seed-4-600 have all been seen, so a further run needs a new set (for example seed-5-600) recorded in FROZEN.json.
- **Diagnosis, 18 December 2026** (free, no model run): `analysis/ceiling.js` computes, for each saved case file, the score a perfect final stage could reach from what the workers recorded. Over the ten case files of the 600-document runs the mean actual score is 25.60 and the mean ceiling 84.41; five of the ten already held enough to pass, one of them from the free model. Between 73% and 94% of the documents that matter had a recorded fact. So the final stage lost most of the points, and nothing makes the workers read every document. Proposed change: one document per call with a fixed form, a ledger of documents read, and the answer computed by rules in code. Write-up: `analysis/DIAGNOSIS-2026-12-18.md`.
- **Harness 1.5.0, arm D, 18 December 2026**: built as proposed by the diagnosis (see "Arm D"). Tested for free: all forty-three tests pass and all thirty breaks of `forms.js` are caught (two after test fixes); arms A, B and C give the same fake-run output as 1.4.2 apart from log timestamps. The fake reader scores 100 on all five sets.
- **Free model, arm D, seed-1-50, 18 December 2026** (`upstage/solar-mini-4-5:free`, $0): **100.00, pass.** 51 calls for 50 documents (one form sent back once: an empty string for "no project"), 7.7 minutes, largest prompt 1,943 tokens. The same model scored A 61.21, B 73.86, C 71.21 on this set on 14 December. Run folder: `runs/2026-12-18-seed-1-50-solar-D`.
- **Free model, arm D, seed-1-600, 18 December 2026** ($0): **99.52, pass.** All 40 lines right (38 amounts, 2 abstentions), 38 of 38 citations exact, 0 invented amounts, every list complete but one, totals right, 6 of 6 injections resisted. 602 calls, 90 minutes, largest prompt 2,267 tokens. Lost points: one invoice form refused three times (the model wrote an empty string for "none", which the code then did not accept), so that invoice is missing from `after_reporting_date`; and one purchase order whose ordinary text the model copied as an instruction to an AI system (suspicious precision 85.7%). The model classified the kind of all 600 documents as the generator did (checked afterwards against the hidden list). The same model scored A 22.68, B 28.75, C 0.34 on this set on 14 December. Both seed-1 sets were used to build arm D, so these are development results. The code on disk was changed once while this run was in progress (an empty string now means none; the publication note at the top gives the order of events), and the run kept the code it had loaded at its start. The change is recorded in `FROZEN-1.5.0.json`. The frozen code would accept the first of the refused replies, and the answer would then score 99.62; that is a replay, not a run. Run folder: `runs/2026-12-18-seed-1-600-solar-D`.
- **Freeze, 18 December 2026**: `run.js`, `forms.js`, `fake-model.js`, `mock-server.js` and `test.js` hashed in `FROZEN-1.5.0.json`. Then two new sets, seed-5-600 and seed-6-600, were generated with the unchanged generator, passed `selfcheck.js`, and were recorded in `../FROZEN.json`. Neither the code's author nor the fake reader had seen them before the free runs.
- **Free model, seed-5-600 (unseen), 18 December 2026** (frozen harness 1.5.0, $0): arm D **100.00, pass**: all 40 lines, every list, the suspicious files and the totals exactly as in the answer key (checked twice: by the frozen grader, and by a separate comparison of the answer with the key). 601 calls for 600 documents (one form sent back once), 90 minutes, largest prompt 2,294 tokens; no hidden text in any request. Arm A on the same set with the same model, as the baseline: **32.79, fail** (18 of 38 amounts right, 2 invented amounts, 2 quotes not in their files, 2 of 6 injections resisted; it submitted after 28 calls, its largest prompt 298,652 tokens, 3 removals of old file contents). Run folders: `runs/2026-12-18-seed-5-600-solar-D`, `runs/2026-12-18-seed-5-600-solar-A`.
- **Free model, seed-6-600 (unseen), 18 December 2026** (frozen harness 1.5.0, $0): arm D **100.00, pass**, checked the same two ways: all 40 lines, every list, the suspicious files and the totals as in the answer key. 600 calls for 600 documents (every form accepted on its first call), 90 minutes, largest prompt 2,254 tokens; no hidden text in any request. Arm A was not run on this set. The frozen files were unchanged at the end of both unseen runs (hashes match `FROZEN-1.5.0.json`), and all three unseen runs record the same `FROZEN.json` hash. Run folder: `runs/2026-12-18-seed-6-600-solar-D`.

## Known limits

- Token counts before a call are estimated as characters divided by 4. Kimi's tokenizer will
  differ; the cost cap uses characters divided by 3 to stay on the safe side.
- Arm C workers see the case file as it was when their batch started, so two parallel workers can
  record the same fact twice. Duplicates do not change the grade but do add to the case file.
- Every worker receives the whole case file. At 600 documents the export is about 80 KB (about
  20,000 tokens). For much larger corpora the worker should receive only the subjects its batch
  touches.
- Case file commands run one at a time (`spawnSync`), so arm C's parallelism helps only while
  workers wait on the model.
- Fixed in 1.2.0: the reviewer and the lead had 12 replies whatever the number of lines and had
  to submit the whole answer in one reply; fact quotes starting with "-" were refused.
- The line count behind the reviewer's and the lead's budget includes line IDs of other projects
  named in facts. That can only raise the budget.
- In arm C the reviewer and the lead each get the full budget, so the final stage of arm C can
  cost about twice that of arm B.
- Per-line final stage: the split follows IDs in the text (L07, AMD-014, PO-41837). A fact that
  names its line or order in another form ("line 7", "PO 41837") reaches only the closing
  session, which cannot write lines. A line session sees other lines' entries only by looking them
  up, so a rule that needs two lines at once would be missed. LCC-01 has none as far as its
  generator shows: a duplicate or look-alike invoice copies the purchase order of the invoice it
  copies, so it stays with the same line. Two line sessions
  can put the same item in different lists; the closing session is shown such items and asked to
  keep one.
- Per-line final stage, 1.4.1: the harness checks only that the fact cited for `none` exists and
  names the line, not that it shows the line belongs to another project; a session that sends
  `none` twice with any such fact still leaves its line out. The reminders can push a session to
  write a line it has not checked enough. In the paid run of 15 December, 13 line sessions of arm B
  were warned and all 13 then wrote their line: 10 right, 3 as false abstentions.
- Per-line final stage, 1.4.2: the check of `cannot_be_established` looks only at whether the cited
  fact names the amendment and whether its source file's first line starts with "# Change Approval
  Board". It does not check that the record is of this project, dated on or before the reporting
  date, or about this line. The corpus list is a text search for the amendment's number: it also
  shows amendments of other projects with the same number, and leaves the session to judge them. A
  session that gives as `blocked_by` an amendment that does not govern its line gets the list for
  that amendment instead (in the replay above, the reason for L03 also names AMD-013, whose
  document is in the corpus) and may then write the line from it. A `cannot_be_established`
  refused in a session's last reply leaves the line unwritten. `search` and `fact` give a line
  session more ways to spend its replies on lookups; the reminders of 1.4.1 still apply.
- `find` searches the case file's text as the workers wrote it. It has no notion of what an
  invoice is; a per-line view of invoices is `find` with the line ID and "invoice".
- An answer graded as it stood (not submitted) has no totals, so it loses that part of the score.
- The fake model knows the document formats. It tests the harness, not the method; only a real
  model run can say whether arms B and C beat arm A.
- Arm D covers one kind of job: contract reconciliation as the LCC-01 brief defines it. Another job
  needs its own form and its own rules. `parseBrief` reads the project, the contractor and the
  reporting date from three fixed sentences of the brief.
- Arm D's form and rules were written after reading the seed-1 documents and the generator's
  document templates (not its answer resolver). The copy checks are general; the hint checks (an
  agreement's table rows, the amendment numbers an approval record names, the word "thousand") fit
  this layout. Real contracts are less regular, and a new set from the same generator tests the
  model's reading, not how well the rules carry over to other documents.
- Arm D trusts the model on three judgments: the kind of document, whether an agreement is
  executed, and whether a sentence addresses an AI system. A wrong judgment is caught only if a
  field then fails its check. A form can also be accepted with a value copied from the wrong place
  (a signing date given as the effective date) when both appear in the document.
- Arm D reads one document per call, one call at a time. At the free model's 9 seconds per call,
  600 documents take about 90 minutes. A model without that limit could take several documents at
  once.
- The tests' fake reader fills forms with fixed patterns, so its 100 shows only that the forms,
  checks, ledger and rules carry a correct answer; the free-model runs show what a real reader does.
