# Why the 600-document runs fail, and what to build instead

> **Publication note, 20 December 2026.** Written on 18 December 2026; it is the analysis that
> led to arm D. A file time on the author's disk shows it last written at 13:06 UTC that day, and
> by the author's session log arm D's code was first written at 15:55; neither record is
> published. The text is published as it stood, except for two bullets under "How to test it for
> nothing": they were about the author's own working arrangements and were reworded. Two
> corrections and one note on wording:
>
> 1. `ceiling.js` reads the run summaries, the case-file exports (`arm-B/case-file.md`,
>    `arm-C/case-file.md`), the grades of arms B and C, and the hidden answer key and facts of
>    each set. All of these are in this repository, and the script writes nothing. Run from the
>    repository root as `node lcc01/harness/analysis/ceiling.js <absolute path of lcc01>`, it
>    printed `ceiling-2026-12-18.txt` again on 20 December, byte for byte; with `--json` after the
>    path it printed `ceiling-2026-12-18.json` again, byte for byte. A relative path does not
>    work: the script loads the grader from the path it is given.
> 2. "600 documents take about two hours" was an estimate made before any arm D run. Each saved
>    arm D run on 600 documents took about 90 minutes (wall times of 5,423 to 5,429 seconds).
> 3. *Wording.* "A strong model" appears twice, and nothing in the project defines it. In item 4
>    of "What it shows", read "the model of that 1.1.0 run": no later harness version was run on
>    it. In "Limit, stated plainly" under "What to build", read "a model".

18 December 2026. Free analysis of the runs already paid for. No model was called, except one
request to the free model to see whether it still answers (it does, at a cost of $0).

## The question

Seven runs, $9.14, and no arm has passed on 600 documents (pass mark: 85, with no invented amount
and no unsupported quote). Is the method wrong, or is one part of it wrong?

## The measurement

Arms B and C work in two stages. First, worker sessions read the documents and record facts in the
case file, each with an exact quote. Then a final stage, also a model, writes the answer from the
case file.

`ceiling.js` (in this folder) takes each saved case file and asks: **if the final stage were
perfect, what score could it reach from exactly what the workers recorded?** It builds the answer
from the answer key, but only for the parts whose source documents have a recorded fact in the
case file:

- an established line counts only if the case file holds a fact from its governing document that
  names the line and, where an amendment governs, a fact from the approval record that names that
  amendment;
- a line that cannot be established counts only if the approval of its missing amendment is
  recorded; otherwise the script writes an invented amount, as a rule engine without that fact would;
- an invoice counts, and a list item is listed, only if its document has a recorded fact.

The result is graded with the frozen grader. It is an upper bound: it assumes that a recorded fact
is right and that the rules are applied without error. The script reads the hidden key, so it is
analysis only and must never be part of a run.

**Check of the instrument.** Its counts of governing facts and counted invoices match the six
figures that an earlier, separate script produced for the same case files (README, "The per-line
final stage"): 35, 38, 38, 36, 38, 32 governing facts and 55, 60, 59, 57, 51, 53 invoices. Its
list of lines that cannot be derived in arm B of the last run (L01, L11, L14, L26, L34) matches the
worker gaps found by hand in that run's report.

## The result

Ten case files from the 600-document runs (`ceiling-2026-12-18.txt` and `.json` hold every figure):

| Run | Model | Arm | Harness | Actual score | Ceiling | Documents that matter, with a recorded fact (of 320) |
|---|---|---|---|---|---|---|
| seed-1-600 | Kimi K2.7 | B | 1.1.0 | 0 | 89.09, pass | 277 |
| seed-1-600 | Kimi K2.7 | C | 1.1.0 | 29.24 | 95.42, pass | 293 |
| seed-1-600 | Solar mini (free) | B | 1.3.1 | 28.75 | 87.72, pass | 275 |
| seed-1-600 | Solar mini (free) | C | 1.3.1 | 0.34 | 74.11 | 251 |
| seed-2-600 | DeepSeek V4 Flash | B | 1.3.1 | 1.96 | 96.52, pass | 300 |
| seed-2-600 | DeepSeek V4 Flash | C | 1.3.1 | 13.16 | 87.87, pass | 280 |
| seed-3-600 | DeepSeek V4 Flash | B | 1.4.0 | 28.68 | 70.84 | 235 |
| seed-3-600 | DeepSeek V4 Flash | C | 1.4.0 | 59.89 | 82.11 | 253 |
| seed-4-600 | DeepSeek V4 Flash | B | 1.4.1 | 61.96 | 75.21 | 234 |
| seed-4-600 | DeepSeek V4 Flash | C | 1.4.1 (unfinished) | 32.04 | 85.19, fails the gate (2 invented amounts) | 290 |

"Documents that matter" are the agreements, amendments, approval records, purchase orders and
invoices: 320 of the 600 in every set.

Mean actual score 25.60; mean ceiling 84.41. In five of the ten case files the workers had already
recorded enough to pass. One of the five is the free model.

## What it shows

1. **The reading mostly works. The writing lost the points.** The final stage scored between 13
   and 95 points below what its own case file supported. A model was asked to hold between 374
   and 1,264 facts and write 40 lines, their invoices, eleven lists and the totals. That is the same kind of
   job the project says one context cannot do; the method broke its own rule at the last step.
2. **The harness changes from 1.2.0 to 1.4.1 closed most of that gap, one model habit at a
   time.** In the last run arm B scored 61.96 against a ceiling of 75.21. That work was real, but
   it was tuned to one model's habits and it leaves the second problem untouched.
3. **Nothing makes the workers read every document.** A worker gets about 30 documents at once
   and records what it chooses; a skipped document leaves no trace. Between 73% and 94% of the
   documents that matter got a fact. In the two latest runs this, not the writing, set the limit
   (ceilings 70.84 and 75.21 in arm B).
4. **The money went to the wrong test.** $6.53 of the $9.14 was the Kimi run on harness 1.1.0,
   whose final stage could not finish 40 lines whatever the model did. Every run since used the
   cheapest model. The later harness versions were never run on a strong model.

What it does not show: that a real rule engine reaches the ceiling. Facts today are free text; the
ceiling assumes they are right. The oracle also assumes an invoice of another project is never
counted, which in practice needs its purchase order, and purchase orders are the least-read type
(43 to 69 of 80).

## What to build

Keep the case file and its exact-quote check. Change the two stages around it so that code, not a
model's goodwill, carries the job:

1. **One document, one form.** Each document goes to the model alone, with a fixed form: what kind
   of document, which project, which line, which amendment or purchase order, amounts, dates,
   signed or not, and the quote that shows it. A document about nothing relevant still gets a
   record saying so.
2. **A ledger.** The harness lists all 600 documents and ticks each off when its record is in. A
   document without a record is asked again. Coverage becomes a number the run reports, not a hope.
3. **Rules in code.** The answer is computed from the records by a small program written from the
   brief: latest approved amendment in force, invoices counted or excluded with the reason, lists,
   totals. No model writes the answer. Each figure carries its chain: rule, records, quotes, files.
4. **Questions, not essays.** Where the rules cannot decide, the item goes to `unresolved` with
   its records attached. A later version can put such an item to a model as one small question.

For a 600-document job this is about 600 short calls and no final model session. Estimated for
DeepSeek V4 Flash, from its prices and the corpus size: about $0.10 a run, against $0.34 measured
for arm B now. That figure is an estimate, not a measurement.

Limit, stated plainly: the form and the rules are written for one kind of job (contract
reconciliation). Another kind of job needs its own form and rules. Having a strong model draft
them from a brief is a later step.

## How to test it for nothing

- The free model (`upstage/solar-mini-4-5:free`) still answers: one request
  on 18 December 2026 returned HTTP 200 at cost 0. Its limits when last seen were 10 requests a
  minute and 420 an hour, so 600 documents take about two hours. The provider can withdraw it at
  any time.
- A mid-size open model run locally would have no request limit, and no document would leave
  the machine. None was installed or tried.
- Order: build against seed-1-50 and seed-1-600, which have been seen; freeze the code; then
  generate new sets (seed-5-600 and more), record them in FROZEN.json, and run each once. Free runs
  allow several unseen sets, which the paid runs never did.
