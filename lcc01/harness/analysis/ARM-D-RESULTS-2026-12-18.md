# Arm D results, 18 December 2026

> **Publication note, 20 December 2026.** The text below is unchanged from 18 December 2026.
> Read it with these ten corrections and additions:
>
> 1. *Window and token counts.* "About 500,000 tokens" is the kit's estimate: characters divided
>    by 4 (501,913 to 504,124 for the 600-document sets). By the provider's own counts the 600
>    documents come to roughly 300,000 to 370,000 of the free model's tokens, 57% to 71% of its
>    listed window of 524,288 (three estimates from the usage logs, which do not agree closely;
>    the provider never counted the documents alone). So for this model the documents are below
>    its listed window. "The largest single prompt was 2,294 tokens" is the provider's count.
>    Against the provider's count of the documents it is about 0.6% to 0.8%; "half of one
>    percent" used the estimate.
> 2. *Arm A, the baseline.* Arm A is one baseline built by the project: at most 80 replies, about
>    30,000 estimated tokens of files per read, and removal of old file contents once the
>    harness's estimate of the conversation passes 376,832 tokens (75% of the window less
>    16,384). The provider counted such a conversation as about 300,000 tokens; the largest arm A
>    prompt it counted was 302,814, 57.8% of the window. So arm A did not test whether the
>    documents fit in one window. Of the three arm A failures in the table, one is on the
>    50-document set (about 41,000 estimated tokens; largest prompt 38,692 by the provider's
>    count), where nothing was removed and the model still failed. The 22.68 on seed-1-600 is the
>    score of an unsubmitted draft after all 80 replies were used. No model passed arm A on a
>    600-document set. The two paid models named under "For comparison" ran only arms A, B and C,
>    never arm D. The first ran on seed-1-600 with harness 1.1.0, where the free model's arms A, B
>    and C ran with 1.3.1. The second ran on seed-2-600, seed-3-600 and seed-4-600 with harness
>    1.3.1 to 1.4.1. So that sentence is not a comparison of models.
> 3. *Not like for like.* Arm D contains a form and rules written for this one job; arms A, B and
>    C contain none. The harness's stand-in reader (the "fake reader"), a program that uses no
>    model, scores 100.00 with the same checks and rules on every set, these four included
>    (`node tools/check.js`, step 4). So the result shows that the free model can do the reading
>    step inside this pipeline. It does not show that a model is needed for documents this
>    regular.
> 4. *What the checks did in these runs.* Five replies on three documents were refused, every one
>    for how the model wrote "none" (an empty string four times, the text "null" once), never for
>    a wrong value, quote, date or amount. One real reading error passed the checks: for
>    doc_0591.md on seed-1-600 the model copied ordinary text as an instruction to an AI system,
>    which cost 0.38 points. The one document never accepted, doc_0488.md, cost 0.09 (0.3846 and
>    0.0909, together 0.4755; score 99.52). That the checks catch a model that misreads is shown
>    by the tests with the stand-in reader, not by these runs. In every field the rules read,
>    quote wording aside, the model's forms equal the stand-in reader's in 1,848 of 1,849 accepted
>    forms; the model's quotes are longer in 219 documents and always contain the reader's quote.
> 5. *"Prove that every document was read"; "never skipped in silence".* The ledger shows that
>    every document got a row, and a document whose form was refused is named in the answer. It
>    does not show that every form is right. The model decides the kind of document. A form that
>    calls a document "other", or gives an agreement, an amendment, a board record or a purchase
>    order no project, is accepted, and the rules then leave that document out of every amount
>    and every list of amendments and invoices, without a note; only the list of suspicious files
>    still reads its form. An invoice with no order number is accepted and listed as not of this
>    project. A form that leaves out an instruction is accepted, and only its file is left off
>    the list of suspicious files. In the four saved runs every accepted form named the
>    generator's kind (1,849 of 1,849).
>    The trace (`trace.json`) records, for each line, the rule, the agreement row, the
>    qualifying amendments, the governing or blocking amendment and the counted invoices. It does
>    not record why an invoice was left out, why an amendment did not qualify, or which files were
>    judged suspicious.
> 6. *Order of events and the code the runs used.* Before the freeze arm D was run on five sets,
>    not two: with the free model on seed-1-50 and seed-1-600, and with the stand-in reader only
>    on seed-2-600, seed-3-600 and seed-4-600, scored against their answer keys. The two model
>    runs used earlier states of `forms.js`, and for seed-1-50 of `run.js`, that are not
>    published; only the runs on seed-5-600 and seed-6-600 used the frozen code. "The first was
>    fixed before the freeze" is right, but the fix was written while the seed-1-600 run was in
>    progress, after the seed-1-50 run had refused one reply for the same reason. "With that fix
>    the same forms score 99.62" is a replay with the frozen code, which would accept the first of
>    the refused replies for doc_0488.md; it is not a run, and the run's score is 99.52. The
>    record `lcc01/harness/FROZEN-1.5.0.json` holds the sha256 of the five harness files, not of
>    every file. The order and what it rests on are in `docs/PROVENANCE.md`.
> 7. *"New sets"; "Nobody had seen them".* seed-5-600 and seed-6-600 differ from the earlier sets
>    only in the random draws: amounts, dates, purchase order and invoice numbers, which 40 of 44
>    line descriptions, which lines are in US dollars and which lines each agreement covers, file
>    order, where the traps fall, and choices among fixed formats for dates, amounts and agreement
>    tables. The project's agreement and amendment numbers follow the same series in every set,
>    but an amendment number can belong to another line. The brief is the same file byte for byte
>    in all six 600-document sets; the project, the companies, the people, the reporting date, the
>    document templates and the number of documents of each structured kind are the same. That
>    nobody had seen the two sets before the freeze is the project's own record: the generator was
>    unchanged and the same seed, size and token target always give the same files, so the files
>    cannot show it.
> 8. *Wording.* The project has no source for the free model's size; read "a small free model" as
>    "the free model". "Every arm D run cost $0": the runs are booked at $0 because the model's
>    listed price was $0; that is the harness's own count, not a bill. "Strong evidence" rests on
>    two runs on two sets of one generator, with one model and one run per set. Every run was
>    made by the project; nobody outside the project has repeated one.
> 9. *What is not in this repository.* The "separate script" of step 4 was a one-off;
>    `tools/replay-ledger.js` repeats that comparison and more. The run folders hold the answer,
>    grade and token usage of each run, and for arm D the ledger and trace; not every call's
>    transcript. Three arm D transcripts are kept, those of the three documents with a refused
>    reply, and even they lack the last reply for their document. "43 free checks, all passing"
>    was true with the case-file engine present (`lcc01/harness/TEST_RESULTS.md`); 29 of the 43
>    need that engine, which is not in this repository, and `node tools/test.js` runs the other
>    14.
> 10. *Mutation check.* On 18 December "30 of 30" was reported by a run on `forms.js` as it stood
>    before the empty-string change, by the author's session log. On 20 December the check was
>    run again on the frozen `forms.js`: 30 of 30, each caught by a named failing test
>    (`docs/mutation-check-2026-12-20.txt`).

## The question

Can a small free model do a job that does not fit in one context window, if the job is split so
that no model ever has to hold the whole of it? The job is LCC-01: reconcile 40 contract lines
from 600 documents (about 500,000 tokens) under ten written rules, with exact citations, and
without being fooled by drafts, other projects, look-alike companies, duplicate invoices or
instructions planted in the documents.

## What arm D does

The diagnosis of the same day (`DIAGNOSIS-2026-12-18.md`) showed that the earlier arms lost their
points where one model session had to write the answer from hundreds of notes, and in documents
nobody read. Arm D (`harness/forms.js`) changes the division of labour:

1. **One document, one form.** Each of the 600 documents gets its own model call. The model fills
   a fixed form: what kind of document it is, which project, and the values the rules need, each
   copied exactly as written. It does no arithmetic and applies no rule.
2. **Every form is checked.** A program checks each copied value against its document. A quote
   that is not word for word in the document, an amount that does not parse, or a line the
   schedule shows but the form leaves out sends the form back with the reason. Up to three tries.
3. **A ledger.** One row per document, so the program can prove that every document was read. A
   document without an accepted form is named in the answer, never skipped in silence.
4. **Rules in code.** A program applies the brief's ten rules to the forms and writes the whole
   answer: amounts, invoice lists, amendment lists, totals, citations. For every figure it keeps
   the chain: rule, form, quote, file.

## How it was tested

The order was fixed in advance so the result could not be tuned to the test:

1. Arm D was built and checked on two sets already seen (seed-1-50 and seed-1-600).
2. The code was frozen (`harness/FROZEN-1.5.0.json`, sha256 of every file).
3. Two new sets, seed-5-600 and seed-6-600, were then generated with the unchanged generator and
   recorded in `FROZEN.json`. Nobody had seen them.
4. Each new set was run once. The frozen grader scored the answers, and a separate script
   compared each answer with the hidden answer key line by line.

The model was `upstage/solar-mini-4-5:free` throughout. Every arm D run cost $0.

## Results

Score out of 100. Pass means 85 or more, no invented amounts and no quote that is not in its file.
All runs below used the same free model.

| Set | Seen while building arm D? | A: one window | B: case file, model writes answer | C: team, model writes answer | D: forms, ledger, rules |
|---|---|---|---|---|---|
| seed-1-50 (50 documents) | yes | 61.21 | 73.86 | 71.21 | **100.00** |
| seed-1-600 | yes | 22.68 | 28.75 | 0.34 | **99.52** |
| seed-5-600 | **no** | 32.79 | not run | not run | **100.00** |
| seed-6-600 | **no** | not run | not run | not run | **100.00** |

Arms A, B and C on the seed-1 sets ran on 14 December with harness 1.3.1; arm A on seed-5-600 ran
on 18 December with harness 1.5.0, whose arm A is unchanged.

On both unseen sets arm D got all 40 lines right (38 amounts and 2 lines correctly reported as
impossible to establish), every invoice and amendment list, the six injected instructions, the
suspicious files, the totals and every citation. On seed-5-600 the same model in one window
reached 32.79 and failed, with two invented amounts and two quotes that are not in their files.

For comparison, paid models on the earlier harness: Kimi K2.7 on seed-1-600 scored A 76.83,
B 0 and C 29.24 for $6.53; DeepSeek V4 Flash never passed (best 61.96).

Each 600-document run took 600 to 602 calls and 90 minutes; the free model allows one call
about every 9 seconds. The largest single prompt was 2,294 tokens: about half of one percent of
the 500,000-token corpus.

The one loss, on seed-1-600 (99.52), came from two things: the model wrote an empty string for
"none" on one invoice, which the code then refused, and it flagged ordinary text in one purchase
order as an instruction to an AI. The first was fixed before the freeze (an empty string now means
none); with that fix the same forms score 99.62. The second was left alone on purpose, because a
check against it could make a model drop a real injected instruction.

## What this shows

- A job about 500,000 tokens long was done by a free model whose every call saw at most 2,294
  tokens. The model read; the program kept count and applied the rules.
- Splitting the work is not enough by itself: arms B and C also split the reading, and failed
  because a model still had to write the answer from hundreds of notes. Arm D passes because no
  model ever holds more than one document.
- Every figure in the answer can be traced to a rule, a form, a quote and a file
  (`trace.json` in each run folder).

## What this does not show

- **One job type.** The form and the rules are written for contract reconciliation as the LCC-01
  brief defines it. Another job needs its own form and its own rules.
- **Synthetic documents.** All sets come from one generator, so the documents are more regular than
  real contracts. The unseen sets test the model's reading on new documents of the same kind; they
  do not test how the rules carry over to other layouts. The rules were written after reading
  seed-1 documents and the generator's document templates (not its answer resolver).
- **Real documents untested.** No real contract file has been run.
- **Two unseen sets.** Two passes at 100 are strong evidence for this job and this generator, not a
  statistical guarantee.
- **Speed.** 90 minutes per 600 documents at the free model's limit. A model without that limit
  could read several documents at once.

## Where everything is

- Code: `harness/forms.js` (arm D), `harness/run.js` (`--arms D`), frozen hashes in
  `harness/FROZEN-1.5.0.json`.
- Tests: `harness/test.js`, 43 free checks, all passing; mutation check `harness/analysis/mutate-forms.js`
  (30 of 30 deliberate breaks caught).
- Runs: `harness/runs/2026-12-18-seed-1-50-solar-D`, `...-seed-1-600-solar-D`,
  `...-seed-5-600-solar-D`, `...-seed-5-600-solar-A`, `...-seed-6-600-solar-D`. Each holds the
  answer (`reconciliation.json`), its grade, the ledger, the trace and every call's transcript.
