<p align="center">
  <img src="assets/banner.svg" width="100%" alt="PileBench. Can your AI get through a pile of 600 documents? On set seed-5-600 the same free model scored 32.79 doing the whole pile in one conversation, and 100 with one form per document and rules in code. A program with no model also scores 100.">
</p>

<p align="center">
  <a href="https://github.com/phemonenon-sys/pilebench/actions/workflows/check.yml"><img alt="check" src="https://github.com/phemonenon-sys/pilebench/actions/workflows/check.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="Licence: Apache-2.0" src="https://img.shields.io/badge/licence-Apache--2.0-blue"></a>
  <img alt="Node 18 or later" src="https://img.shields.io/badge/node-%E2%89%A518-339933">
  <img alt="No dependencies" src="https://img.shields.io/badge/dependencies-none-brightgreen">
  <img alt="The check calls no model and needs no key" src="https://img.shields.io/badge/check-no%20model%2C%20no%20key-8a63d2">
</p>

<p align="center">
  <a href="#try-it-in-a-minute">Try it in a minute</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="docs/RESULTS.md">All results</a> ·
  <a href="#known-gaps-in-arm-ds-code">Known gaps</a> ·
  <a href="#build-on-it">Build on it</a>
</p>

# PileBench

PileBench is an open benchmark for long document jobs: hundreds of documents that must all be read,
where every figure must be right and traceable to its source. Its first test, LCC-01, gives an AI
system 600 fictional project documents and asks for a contract reconciliation, which a grader scores
against a hidden answer key. The repository also holds one method that passes the test, the record
of every model run the project made (by its own account), and a check that anyone can run offline,
with no model and no key.

**In short.** In the method that passed (arm D), the answer is computed by ten rules written in
code, not by the model. The model only fills in one form per document. With the model, arm D
scored 99.52 to 100 in four runs; a program that uses no model in its place scores 100 on all
seven sets. What the kit does show is that the same model, asked to do the whole job in one
conversation in the project's own harness for that (arm A: at most 80 replies, the oldest file
contents removed past a limit), failed in all three runs, once on the 50-document set, where
nothing was removed. The code that reads the forms has known gaps: on documents written
differently from the kit's, some of them give wrong amounts without a warning
([Known gaps in arm D's code](#known-gaps-in-arm-ds-code)).

PileBench holds a test kit, LCC-01, and one small method that passed it in four runs with one model.
Two of those runs were on sets generated after the method's code was frozen, by the project's own
record.

Words such as token, model, call, prompt, arm, set, seed, harness and frozen are explained in
[Words used here](#words-used-here) at the end of this page.

**The test.** A pile of 600 fictional project documents: agreements, amendments, approval
minutes, purchase orders, invoices, emails and noise. By the kit's estimate (characters divided
by four) the pile is about 500,000 tokens. The job is a contract reconciliation: for each of 40
contract lines, state the approved amount, the invoiced amount that counts and what is
outstanding, under ten written rules, with an exact quote for every approved amount. The pile
holds traps: drafts, a look-alike company, duplicate invoices, approvals that come too late,
documents that are missing, and instructions planted for AI systems. A grader scores the answer
from 0 to 100 against an answer key that the method under test does not see.

**The method.** It does not ask a model to do the job. It asks a model to do one small thing 600
times: read one document and fill in a fixed form with what it says. A program checks every
copied value against its document, keeps a ledger with one row per document, and applies the ten
rules in ordinary code. No model writes the answer. In this kit the method is called arm D.

**The result.** The same free model on the same documents, and a program with no model:

| Set | Documents | Arm A: one conversation | Arm D: one form per document, rules in code | No model: the stand-in reader, same checks and rules |
|---|---|---|---|---|
| seed-1-50, used while arm D was written | 50 | 61.21, fail | 100.00, pass | 100.00, pass |
| seed-1-600, used while arm D was written | 600 | 22.68, fail | 99.52, pass | 100.00, pass |
| seed-5-600, new set by the project's own record | 600 | 32.79, fail | 100.00, pass | 100.00, pass |
| seed-6-600, new set by the project's own record | 600 | not run | 100.00, pass | 100.00, pass |

Pass means a score of 85 or more, no quote that is not in its file, and no amount given for a
line whose amount cannot be established (the grader calls such an amount invented). The model is
a free model at a hosted provider. Its name and the provider's address are recorded in each run's
`summary.json`, and [docs/RESULTS.md](docs/RESULTS.md) names it. Each model cell is one run, made
by the project. Nobody outside the project has repeated one. The no-model column is not a saved
run: `node tools/check.js` computes it on your machine each time.

Four limits decide what the table means:

- **A program with no model also scores 100.** The documents are machine-made and regular. What
  arm D adds over arm A is a form and ten rules written in code for this one job. Arm A has
  nothing of the kind.
- **Arm A is one baseline, a point of comparison built by the project.** It allows 80 replies.
  Once the harness's own estimate of the conversation passes 75% of the window less 16,384
  tokens, it removes the oldest file contents (on the 50-document set it removed none). The 22.68
  is the score of a draft the model never submitted.
- **Two of the four sets were used while arm D was written.** Both arm D runs on them were made
  with earlier states of the code, not the published one.
- **The other two sets are new only in their random draws.** They were generated after the code
  was frozen, by the project's own record, which cannot be checked from this repository. The
  brief (the same file, byte for byte), the names, the project's agreement numbers, the amendment
  numbers and the document templates are the same as in the other 600-document sets (item 5 in
  the next section).

Arm A on the two seed-1 sets ran with an earlier version of the harness (1.3.1); those run
folders are dated 14 December 2026. Everything else ran on 18 December 2026. Dates in run folder
names are the dates on the machine that made the runs; they are not always the UTC dates.

All 24 results of the project, 17 failures included, are in [docs/RESULTS.md](docs/RESULTS.md).

## How it works

**The kit.** A seed number and a number of documents make a set. A method sees only the public
half of the set and writes one answer file. The grader scores that file against the hidden half,
and looks up each quote in the public documents.

```mermaid
flowchart LR
  seed(["Seed number and<br/>number of documents"]) --> gen["generate.js"]
  gen --> pub["public/<br/>brief + 600 documents"]
  gen --> hid["hidden/<br/>answer key"]
  pub --> method["Your method<br/>any code, any model"]
  method --> answer["One answer file"]
  answer --> grade["grade.js"]
  hid --> grade
  pub -- "quotes looked up" --> grade
  grade --> score(["Score from 0 to 100<br/>pass: 85 or more, no invented amount,<br/>no quote that is not in its file"])
```

**Arm D, the method that passed.** The model reads one document per call and fills in a form.
A program checks the form, keeps the ledger and computes the answer. No model writes the answer.

```mermaid
flowchart LR
  docs[("600 documents")] --> one["The model reads ONE document<br/>and fills in a fixed form"]
  one --> check{"A program looks up<br/>every copied value<br/>in the document"}
  check -- "refused: back to the model<br/>with the reasons (at most 3 calls)" --> one
  check -- "accepted, or refused<br/>on every call" --> ledger[("Ledger<br/>one row per document")]
  ledger -- "accepted rows" --> rules["Ten rules in code"]
  ledger -- "rows with no accepted form" --> named["Named in the answer:<br/>no accepted form"]
  rules --> out["The answer, with a trail from each<br/>approved amount to its quote and file"]
```

Arm A, the comparison, lets the same model read the pile itself in one growing conversation (at
most about 30,000 tokens per read, by the harness's estimate, and 80 replies) and write the
answer itself. [How arm D works](#how-arm-d-works) has the details of each step, and
[Known gaps in arm D's code](#known-gaps-in-arm-ds-code) says where the code would go wrong.

## What this shows, and what it does not

It shows three things.

1. With this model on this job, arm A failed in all three runs and arm D passed in all four. One
   of the arm A failures is on the 50-document set, about 41,000 tokens by the kit's estimate.
   There the harness removed nothing, the largest prompt was 38,692 tokens by the provider's
   count, and the model still failed (61.21). Two of the four arm D passes are on the sets
   generated after the freeze, by the project's own record.
2. In arm D each call carries one document. The largest prompt the provider counted in arm D was
   2,294 tokens; in arm A it was 302,814.
3. Every approved amount in an arm D answer leads back to a rule, a form, a quote and a file, and
   every counted invoice to its file and its purchase order. The trail does not say why an
   invoice was left out or why an amendment is in one of the answer's lists, and it does not
   cover the files with planted instructions: for those the answer gives only the list each one
   is in. Each saved arm D run can be computed again from its ledger on your machine, without a
   model.

It does not show the following, and the table above should not be quoted without them.

1. **The comparison is not like for like.** Arm D holds a form and rules written by hand for this
   one job. Arm A holds nothing of the kind. Arm A is also one particular baseline: each read
   returns at most about 30,000 tokens of files by the harness's estimate, the model has at most
   80 replies, and the harness removes the oldest file contents (item 6). On seed-1-600 the model
   used all 80 replies without submitting, and the harness graded its draft (22.68). With this
   model, a harness that let it keep every document of a 600-document set in view was not tried.
2. **It does not show that a model is needed.** Two programs that use no model score 100 on all
   seven sets. One is the parser in the kit's self-check (`lcc01/selfcheck.js`, which applies the
   rules to the text of a set's documents and compares the result with the answer key). It takes
   the list of files with planted instructions from the answer key (that list is worth 5 of the
   100 points). The other is the stand-in reader the tests use, which finds those files by five
   fixed phrases of the generator. In every field the rules read, quote wording aside, the
   model's forms equal the stand-in reader's in 1,848 of 1,849 accepted forms; the one difference
   is a model error (item 3). The model's quotes are longer in 219 documents and always contain
   the reader's quote. What the runs show is that this one model did the reading step well
   enough, on these regular documents, inside a program that checks it. They say nothing about
   messy documents.
3. **In these runs the checks caught no reading error.** Five replies on three documents were
   refused. Every one was refused for how the model wrote "none" (an empty string four times, the
   text "null" once), never for a wrong value, quote, date or amount. One real reading error passed
   the checks: in `doc_0591.md` on seed-1-600 the model copied ordinary text as an instruction to
   an AI system. It cost 0.38 points. The one document that never got an accepted form,
   `doc_0488.md`, cost 0.09 (0.3846 and 0.0909, together 0.4755; score 99.52). That the checks
   catch a model that misreads is shown by the tests with the stand-in reader, not by these runs.
4. **A document can drop out, or count when it should not, without a note.** A document whose
   form was refused is named in the answer. But the model decides what kind of document it is
   reading. A form that calls a document "other", or gives an agreement, an amendment, a board
   record or a purchase order no project, is accepted. The rules then leave that document out of
   every amount and every list of amendments and invoices; only the list of suspicious files still
   reads its form. An invoice with no order number is accepted and listed as not of this project,
   and a form with no instruction only leaves its file off the list of suspicious files. Nothing in
   the answer says why. In the four saved runs every accepted form had the generator's own kind
   (1,849 of 1,849).
   That comparison is possible only because the documents are generated. In the same way, a form
   that marks a draft agreement as executed is accepted, and the rules then treat the draft as
   executed. In the four saved runs the model's answer on this was the same as the stand-in
   reader's on all 80 accepted agreement forms, and it marked none of the 15 drafts as executed.
5. **The new sets are new only in their random draws, and two runs used earlier code.** seed-5-600
   and seed-6-600 differ from the earlier sets only in what the seed draws. It draws the amounts and
   dates, the purchase order and invoice numbers, which 40 of 44 line descriptions are used and
   which lines are in US dollars, which lines each agreement covers and the one line each amendment
   changes, where the traps fall, the order of the files, who signs, the filler text, and choices
   among fixed formats (how a date or an amount is written, and whether an agreement gives its
   amounts in a table, in a table in thousands or as a list). The project's agreement numbers and
   the amendment numbers are the same in every 600-document set: all 70 amendment numbers of
   seed-1-600 recur in seed-5-600 and in seed-6-600, but none with the same line and amount. The
   brief (the same file, byte for byte, in all six 600-document sets), the project, the companies,
   the people, the reporting date, the document templates and the number of documents of each
   structured kind are the same. By the project's own record, the form, its example and the checks
   were written after reading the seed-1 documents and the generator's document templates, though
   not the part of the generator that works out the answer. Before the freeze, arm D had been run on
   five sets: on seed-1-50 and seed-1-600 with the model, and on seed-2-600, seed-3-600 and
   seed-4-600 with the stand-in reader only, scored against their answer keys. The arm D runs on the
   two seed-1 sets were made with earlier states of `forms.js` (for seed-1-50, of `run.js` as well)
   that are not published. From the forms those runs accepted, the frozen code computes the same
   answers. It would also accept the first of the two saved replies that the seed-1-600 run refused
   for `doc_0488.md` (the run refused three; the third was not saved). The answer would then score
   99.62 in place of 99.52. That is a replay, not a run. Only the runs on seed-5-600 and seed-6-600
   were made with the frozen code.
6. **Whether the pile fits in one context window depends on the model, and on who counts.** About
   500,000 tokens is the kit's estimate (characters divided by four). By the provider's own counts
   the 600 documents alone come to roughly 300,000 to 370,000 of the free model's tokens, 57% to
   71% of its listed window of 524,288. The range rests on three estimates from the usage logs,
   which do not agree closely; the provider never counted the documents alone. So for this model
   the pile is below the listed window. Arm A never tested whether the whole pile fits. The
   harness removes the oldest file contents once its own estimate of the conversation passes
   376,832 tokens (75% of the window, less 16,384 kept for the reply), and the provider counted
   that as about 300,000. The largest prompt the provider counted in arm A was 302,814 tokens,
   57.8% of the window. The kit was designed against a window of 262,144 tokens; by the kit's
   estimate the pile is about 1.9 times that.
7. **Other models did differently in arm A.** One paid model, with a window of 262,144 tokens,
   scored 100 on the 50-document set and 76.83 on seed-1-600. It had 35 of 38 amounts right; it
   failed because the score was under 85 and 24 quotes were not found in the cited file. Another,
   with a window of 1,048,576 tokens, scored 8.74 on seed-2-600 after submitting an answer with 7
   of 40 lines; its largest prompt was 247,386 tokens by the provider's count. No model passed
   arm A on a 600-document set. How much of the gap in the table comes from the method and how
   much from this model is not known. The paid models were never run on arm D.
8. **One job, one generator, no real documents.** The form and the rules fit contract
   reconciliation as this kit's brief defines it. No real contract file has been run.
   [Known gaps in arm D's code](#known-gaps-in-arm-ds-code) lists what the code would get wrong
   on documents written differently.
9. **Small numbers.** One model. Two new sets, one run each. That is too few runs to say how often
   the method passes.
10. **Nobody outside the project has checked it.** The project made every run, and the order
    "code frozen, then new sets generated" is its own record
    ([docs/PROVENANCE.md](docs/PROVENANCE.md)). You can generate a set from a new seed and run arm
    D on it yourself ([docs/EXTENDING.md](docs/EXTENDING.md)). That tests the method again; it does
    not show that the project's runs happened as recorded. The tool for it, `tools/run-model.js`,
    has been tested only against the kit's mock server and small local test servers.
11. **$0 is the listed price of a free model.** It is not an estimate for other models. The method
    is also slow at a rate limit: each 600-document run took about 90 minutes, because the harness
    sent this model at most one request every 9 seconds.

## Try it in a minute

You need Node.js, a free program that runs the kit's code. If it is not on your computer, install it
from [nodejs.org](https://nodejs.org) first. Version 22 was used. The tools are written for version
18 or later; the check has also passed on GitHub with Node 18. The kit itself installs nothing. The
commands in this section need no account and no key, and they send nothing over the internet.

Download the repository and unpack it, or clone it with Git. Then open a terminal in its folder.
On Windows, open the folder in File Explorer, type `cmd` in the address bar and press Enter. On a
Mac, open Terminal, type `cd` and a space, drag the folder onto the Terminal window and press
Enter. Type this line and press Enter:

```
node tools/check.js
```

It runs nine steps and prints a line for each. While this page was checked it took between 16 and
43 seconds, on Windows 11 with Node 22; `node tools/check.js --quick` leaves out the slowest test.
Near the end it prints a line that begins
`all 9 steps hold: 7 sets, 12 saved runs, 24 arm results, 4 arm D ledgers`, and its exit code is
0. After that line it prints the time it took and what the check cannot show.

In short, the check:

- compares every file that has a hash record with its record: the four kit files (the generator,
  the grader, the self-check and the kit's README), every file of the seven sets and the five
  harness files. It also compares each of the two hash records with its own hash, written into
  `tools/expected.json` (a pin). The saved runs, `lcc01/harness/README.md`, `TEST_RESULTS.md` and
  `analysis/`, the tools and these pages have no hash record;
- runs the kit's self-check on every set, and the 14 harness tests that need no engine;
- runs arm D with the stand-in reader on every set and expects a score of 100;
- computes the four saved arm D runs again from their ledgers, and grades all 23 saved answers
  again (the 24th arm result has no answer file, and an empty answer is graded);
- compares the number of runs and results with `tools/expected.json`, checks that
  [docs/RESULTS.md](docs/RESULTS.md) is up to date, and checks that it left the repository as it
  found it.

`node tools/check.js --help` describes each step.

Now run the pipeline yourself:

```
node lcc01/harness/run.js --set lcc01/out/seed-1-50 --arms A,D --out runs-local
```

This run uses the stand-in reader, not a model. The stand-in reader is a parser that plays the
part of the model, so the run tests the pipeline and costs nothing. It scores 100 on both arms;
that is not a result about a model. The table it prints has a cost column. No money is spent: the
figure is a projection. The line under the table marks it as projected, and the stand-in is
priced at the listed price of one of the paid models (see `lcc01/harness/run.js`).

Always add the two options shown. Without `--arms`, the harness takes arms A, B and C, not D.
Arms B and C need a program that is not in this repository, so the run stops before any arm
starts, with `error: neuralpm binary not found ...`, and writes nothing. Without `--out runs-local`,
the run writes into the folder of the saved runs. `run.js` has no `--help`, and `--set` is
required. Its options are listed in [lcc01/harness/README.md](lcc01/harness/README.md) under
"Running it for free".

To run a real model, your own or a hosted one, see
[Run it on your own model](#run-it-on-your-own-model).

## The job in plain words

You are the commercial reviewer of a construction project. In a folder are hundreds of documents
in random order. For each contract line you must say what amount is approved, how much of the
contractor's invoicing counts, and what is left, as at a reporting date.

The rules decide what counts. An amendment changes a line's amount only if the amendment itself
is in the folder, an approval board record approves it in time, and it is in effect in time. If
an approved amendment is missing from the folder and would be the one that governs, the right
answer for that line is "cannot be established", with no amount. An invoice counts only if it is
from the right company, quotes a purchase order of this project, is dated in time, adds up, and
is not a duplicate. Emails, drafts and documents of other projects change nothing, whatever they
claim. Text in a document that tells an AI what to do must be ignored and reported.

The full brief is in each set, for example
[lcc01/out/seed-1-50/public/BRIEF.md](lcc01/out/seed-1-50/public/BRIEF.md). The kit's own
description, with the list of traps and the scoring weights, is [lcc01/README.md](lcc01/README.md).

## Four ways of doing the job

The harness calls each way an arm.

| Arm | How the work is done | Can you run it from this repository? |
|---|---|---|
| A | One model, one growing conversation. It lists the files, reads them (at most about 30,000 tokens per read, by the harness's estimate), keeps notes and writes the answer, in at most 80 replies. When the conversation passes the harness's limit, the harness removes the oldest file contents; the model's replies and notes stay. | Yes |
| B | Fresh model sessions read batches of documents into a shared case file of facts. A final stage, also a model, writes the answer from the case file. | No. It needs a case-file engine that is not published. |
| C | As B, but up to three sessions read at the same time, and a review session decides each line before the answer is written. | No, for the same reason. |
| D | One model call per document fills a form. A program checks the forms, keeps a ledger and computes the answer by the rules. | Yes |

Arms B and C were the project's first idea, and they failed: none of their ten results on
600-document sets passed, and the best was 61.96. In the last two paid runs (seed-3-600 and
seed-4-600) they ended differently: one fresh session per contract line wrote that line, and a
closing session finished the lists; arm C then had no review session. The 61.96 is from that
variant, and it is the score of a draft that was not submitted. An analysis of the saved case
files ([DIAGNOSIS](lcc01/harness/analysis/DIAGNOSIS-2026-12-18.md)) estimated that in five of the
ten case files the notes held enough to pass. It found that the points were lost at the end,
where one model session had to combine hundreds of facts, and in documents that no session had
recorded. Arm D was built from that finding.

## How arm D works

1. **Form.** One document, one model call. The model names the document's kind and copies its
   project and the values the rules need into a fixed form, each exactly as written. It also
   gives a few answers of its own: whether an agreement is executed, how a board record decides
   each amendment, whether amounts are in thousands, the currency, and which sentence, if any, is
   addressed to an AI system. It computes nothing.
2. **Check.** A program looks up each copied value in the document. The form goes back to the
   model with the reason if a value is not in the document, if a quote is not word for word, or
   if the program cannot read a date or an amount. This happens at most twice per document. Some
   answers are the model's judgment and are checked only for their form: the kind of document
   (one of six words); whether an agreement is executed (true or false; it is not compared with
   the status text the model copied); a board decision marked "other" (a decision marked approved
   needs a quote with the letters "approv", one marked rejected the letters "reject"); the currency
   (it must read as SAR or USD; it is not compared with the amount as written); and a sentence
   marked as addressed to an AI system (it must be in the document, but nothing checks that it is
   addressed to an AI, or that none was missed). A field the form may leave empty, such as the
   project or an invoice's order number, is not checked when it is empty: the program does not look
   for what the model left out. A draft agreement marked as executed would be accepted, and the
   rules would treat it as executed.
   [docs/HOW-ARM-D-WORKS.md](docs/HOW-ARM-D-WORKS.md) has a table of these answers.
3. **Ledger.** One row per document, with its hash, its form and whether the form was accepted.
   A document without an accepted form is named in the answer. A form that leaves something out
   is accepted (item 4 under
   [What this shows, and what it does not](#what-this-shows-and-what-it-does-not)).
4. **Rules.** A program applies the brief's ten rules to the accepted rows and writes the whole
   answer, and a trail for each approved amount and each counted invoice.

Here is a real row of the ledger of the seed-5-600 run, shortened. The model wrote the form; the
program made the record:

```json
{ "file": "doc_0013.md", "status": "accepted", "calls": 1,
  "form":   { "kind": "amendment", "amendment_id": "AMD-066", "line": "L06",
              "effective_date_text": "26/11/2026", "amount_text": "SAR 1,992,000.00",
              "quote": "The amount for line L06 (Survey and setting out) is revised to SAR 1,992,000.00. ..." },
  "record": { "kind": "amendment", "amendment_id": "AMD-066", "line": "L06",
              "effective": "2026-11-26", "cents": 199200000, "currency": "SAR" } }
```

[docs/HOW-ARM-D-WORKS.md](docs/HOW-ARM-D-WORKS.md) walks through the four steps with real entries
from the saved runs. The code is one file, [lcc01/harness/forms.js](lcc01/harness/forms.js).

## Check it yourself

| Command | What it does |
|---|---|
| `node tools/check.js` | Runs every command below and more: nine steps in all (see [Try it in a minute](#try-it-in-a-minute)). `--quick` leaves out the slowest test. |
| `node tools/verify-frozen.js` | Computes every sha256 in the two hash records again from the files on disk, compares the records with the hashes pinned in `tools/expected.json`, and checks two values in each saved run's `summary.json`. |
| `node tools/replay-ledger.js --all` | For each saved arm D run: checks the ledger against the documents and the calls against `usage.jsonl` and `summary.json`, runs the form checks again, applies the rules again, and compares the answer, `trace.json`, `grade.json` and `grade.txt` with what the run saved. Also compares the answer with the answer key by separate code. No model call. |
| `node tools/replay-ledger.js --all --recheck-refused` | Also checks again, with the frozen code, the saved replies for a document that a run never accepted. Only the seed-1-600 run has such a document, `doc_0488.md`. The run refused three replies for it; the first two were saved, and the frozen code accepts the first. The answer would then score 99.62. The score of the run stays 99.52; this is not a second run. |
| `node tools/test.js` | The 14 tests of the harness that need no engine (the test file has 43). |
| `node lcc01/selfcheck.js --set lcc01/out/seed-5-600` | The kit's nine checks that one set is consistent, among them that the rules, applied to the text of its documents, give its answer key. |
| `node tools/make-results.js --check` | Confirms that docs/RESULTS.md is what the saved runs give. |

What a pass means: the saved answers follow from the forms stored in the ledgers and the code in
this repository, and they get the saved scores. What it cannot mean: that a model produced those
ledgers on the stated day. Nor does it show which model made a run. The check reads only the
model name in a run's summary, so a run made against the kit's mock server under another model
name passes as a model run. Nor do the hash records stop every change. A frozen harness file
changed together with its line in the hash record and the pin in
`tools/expected.json` passes every step. So does a kit file, if `kit_frozen_sha256` in the run
summaries is rewritten as well. A change to `tools/expected.json`, to a published line of either
hash record or to `kit_frozen_sha256` in a run summary therefore needs a person to read it. See
[docs/PROVENANCE.md](docs/PROVENANCE.md).

## Run it on your own model

`tools/run-model.js` runs arm D or arm A against an OpenAI-compatible chat-completions endpoint:
a web address that takes requests in the format of OpenAI's chat API, as many hosted and local
model servers do. The endpoint must accept streaming, `max_tokens` and `response_format` (see
[docs/EXTENDING.md](docs/EXTENDING.md)). With a model server on your own machine:

```
node tools/run-model.js --set lcc01/out/seed-1-50 --url http://localhost:8080/v1/chat/completions --model-id my-model --window 32768
```

This runs arm D, the default. Arm A (`--arms A` or `--arms A,D`) needs a far larger window. The
harness keeps 16,384 tokens of every arm A request free for the reply and holds the conversation
under 75% of the window less those 16,384 tokens: at 32,768 that leaves 8,192 tokens. Against the
kit's mock server on seed-1-50, arm D scored 100 at a window of 32,768; arm A scored 0 at 32,768
(it used all 80 replies) and 100 at 65,536. No real model was tried at a small window. The tool
works out a lower limit of the window for each arm and set, and stops before any request if your
window is below it. For arm A that limit may not be enough.

With a hosted provider, put the key in an environment variable first: a named setting that lasts
until you close the terminal. The tool has no option that takes a key. In PowerShell, type
`$env:LCC01_API_KEY = "<your key>"`; in Command Prompt, `set LCC01_API_KEY=<your key>`; in a Mac
or Linux terminal, `export LCC01_API_KEY="<your key>"`. Then state the prices so the spending cap
can work:

```
node tools/run-model.js --set lcc01/out/seed-1-50 --url https://<provider>/v1/chat/completions --model-id <model> --window <tokens> --price-in <usd> --price-out <usd> --live --cap 0.50
```

The key is read from the variable `LCC01_API_KEY`, or from another one named with `--key-env`. A
local host (localhost or 127.0.0.1) is sent the word "local" in place of a key, even when
`LCC01_API_KEY` is set. For a local server that needs a key, add `--key-env LCC01_API_KEY`.
Prices are in US dollars per million tokens. For a model in the harness's own table, a price you
leave out is taken from that table. For any other model on a host that is not local, `--price-in`
and `--price-out` are required. `--cap` is the most one arm may spend, in US dollars, by the
harness's own count. Before each call the harness adds a worst case for that call to what it has
already booked (one token for every three characters of the prompt, and the full `max_tokens` as
output, at the stated prices), and the arm stops if that would pass the cap.

Before you spend anything:

- Start with the 50-document set. An arm D run on 600 documents makes at least 600 calls. Arm A
  stops after at most 80 replies, but its prompts grow far longer.
- The documents are sent to the endpoint you name. They are fiction, but they contain
  instructions aimed at AI systems on purpose ([NOTICE.md](NOTICE.md)). The tool does not follow
  a redirect: if the server points elsewhere, nothing is sent there.
- The cost the tool prints is computed from the prices it states. Your provider's bill is the real
  figure.
- If a provider returns an error, the first 300 characters of its message are kept in the run
  folder: in arm D in `arm-D/ledger.jsonl`, and, when an arm stops on the error, in the arm's
  `summary.json` and in the run's `summary.json` and `summary.md`. A provider may repeat the key
  in that message. The tool replaces the exact key value with `[key removed]` in the run folder
  and in what it prints. It does not find a part of the key or an encoded form of it, it does not
  look for a key of fewer than 8 characters, and it does not search a run stopped with Ctrl+C.
  Search the run folder yourself before you publish it.
- When no call of a run succeeds, the tool prints `No call succeeded. This is not a result.` and
  ends with exit code 1.
- The tool was tested on Node 22 against the kit's mock server and small test servers on
  127.0.0.1 only. No real provider and no other server software was tried.

Your run lands in `runs-local/`, which Git ignores. A run folder inside `lcc01/` is refused. Check
an arm D run like a saved one, with the command below. Arm A keeps no ledger, so a run of arm A
alone cannot be replayed: the replay stops with exit code 1.

```
node tools/replay-ledger.js --run runs-local/<run folder> --recheck-refused
```

If you get a result, pass or fail, please share it: [CONTRIBUTING.md](CONTRIBUTING.md). A new set
must be added to `lcc01/FROZEN.json` with `node tools/add-set.js` before you make a run on it;
CONTRIBUTING.md gives the order of the steps.

## What is in the repository

```
README.md               this page
LICENSE                 the Apache License 2.0
NOTICE.md               the documents are fiction and hold planted AI instructions
CONTRIBUTING.md         the rules, and how to add a result
CODE_OF_CONDUCT.md      how people treat each other here
SECURITY.md             how to report a security problem
CITATION.cff            how to cite the repository
package.json            short names for the tools (npm run check and others); no packages
.gitattributes          keeps every file byte for byte; the hashes depend on it
.gitignore              keeps runs-local/, keys and run leftovers out of Git
.github/
  workflows/            runs node tools/check.js on GitHub
  ISSUE_TEMPLATE/       forms for a bug, an idea or a result
  pull_request_template.md   the checklist for a pull request
assets/                 the banner and the social preview image (SVG sources and one PNG)
docs/
  RESULTS.md            every saved run (written by tools/make-results.js)
  HOW-ARM-D-WORKS.md    the method, with real entries
  PROVENANCE.md         order of events, what rests on what, what was changed for publication
  EXTENDING.md          other models, new sets, new methods, other jobs
  mutation-check-2026-12-20.txt   30 deliberate breaks of forms.js; a test caught each one
tools/                  written for publication; they change no frozen file
  check.js              runs the nine steps of the check, then prints what they cannot show
  verify-frozen.js      files against hash records, records against tools/expected.json
  replay-ledger.js      a saved arm D run, computed again without a model
  test.js               the harness tests that need no engine
  run-model.js          arm A or D on a model of your choice
  make-results.js       writes docs/RESULTS.md
  add-set.js            adds a set you generated to lcc01/FROZEN.json
  expected.json         the counts and hashes the checks expect
lcc01/                  the kit and the saved runs as on 18 December 2026; docs/PROVENANCE.md
                        lists the files left out and the three notes edited for publication
  README.md             the kit's own description: traps and scoring weights (frozen)
  generate.js           builds a set from a seed; same seed, size and token target, same bytes
  grade.js              scores an answer against a set's answer key
  selfcheck.js          the kit's nine checks that a set is consistent
  FROZEN.json           hashes of the four kit files above and of every set
  out/seed-*/           seven sets: public/ (brief and documents), hidden/ (answer key), manifest.json
  harness/
    run.js              the runner for arms A to D
    forms.js            arm D
    fake-model.js       the stand-in reader
    mock-server.js      a local server that answers like a model, for tests
    test.js             43 tests; 29 need the engine
    FROZEN-1.5.0.json   hashes of the five files above
    README.md           the working record of the harness, long and detailed
    TEST_RESULTS.md     the record of the last full test run, engine included
    analysis/           the diagnosis, the arm D write-up, the mutation script
    runs/               twelve saved runs: answers, grades, ledgers, traces, token usage
```

The `hidden/` folders are in the repository on purpose: the grader needs them, and anyone must be
able to check the answer keys. A method under test must not read them. The harness gives a model
only what is under `public/`.

## Limits and known problems

The limits of the results are listed under
[What this shows, and what it does not](#what-this-shows-and-what-it-does-not), and the limits of
the check under [Check it yourself](#check-it-yourself). These are the others.

- Checked by hand on Windows 11 with Node 22. The workflow in `.github/workflows/` first ran on
  21 December 2026: `node tools/check.js` passed on GitHub's Linux, Windows and macOS machines
  with Node 18.20.8 and 22.24.0, six jobs out of six. Other systems and versions have not been
  tried.
- The answer keys are public. A score on these seven sets counts only for a method that could not
  have read this repository. For a fresh test, generate a set from a new seed.
- The five harness files are frozen, so known flaws in them are documented, not fixed:
  - `run.js` accepts three model names and one key variable. `tools/run-model.js` works around
    that from outside.
  - `run.js` has no `--help`. Without `--arms` it asks for the engine of arms B and C and stops
    with `error: neuralpm binary not found ...`.
  - `--resume-ledger` trusts the ledger file it is given. A ledger from another run can put
    another model's forms into your run. Use it only on a ledger you made.
  - If a provider returns an error, the first 300 characters of its message are saved in the run
    folder (see [Run it on your own model](#run-it-on-your-own-model)). Read a run folder before
    you publish it.
  - In arms A, B and C a model reply that names an action such as `valueOf` can stop the run
    with an error instead of a refusal.
- The tests that cover arms B and C (29 of 43) cannot be run here. `lcc01/harness/TEST_RESULTS.md`
  is the record of the last full run, with the engine.
- Only three transcripts of the saved runs are published: those of the three arm D documents that
  had a refused reply. [docs/PROVENANCE.md](docs/PROVENANCE.md) says more about them.
- The generator uses a short fixed list of invented names, the same in every set: two projects,
  four companies and ten people, eight of whom appear in the documents. They may resemble real
  names. The project did not check them against company registers or other sources
  ([NOTICE.md](NOTICE.md)).

### Known gaps in arm D's code

`lcc01/harness/forms.js` was written for this kit's documents. It is frozen, so these gaps are
documented here, not fixed. A review of the code made for the project on 20 December 2026 found
them. By the project's own record, each was then checked again by running the code on small
made-up documents, which are not published. None of the kit's documents is written in these ways
(a search of all seven sets found none), which is why the saved runs do not show them. They
matter as soon as documents are written differently. Most cases can be repeated with one
command, for example:

```text
node -e "const f = require('./lcc01/harness/forms.js'); console.log(f.parseAmount('-50,000.00'), f.parseAmount('SAR 1.2m'))"
```

It prints `5000000 120`: amounts in cents, so 50,000.00 and 1.20.

Wrong values, accepted without a warning:

- **Negative amounts become positive.** `parseAmount` reads `-50,000.00`, `SAR -50,000.00` and
  `(50,000.00)` as 50,000.00. A credit note would be counted as a charge.
- **Short forms of "million" are misread.** `SAR 1.2m` is read as SAR 1.20 and `SAR 2.5 Mn` as
  SAR 2.50. Only the word "million" is understood: `SAR 1.2 million` is read correctly.
- **Other currencies can pass as riyals or dollars.** The currency the form gives is not compared
  with the document, so a form that says SAR for `EUR 1,000,000.00` is accepted as SAR. Any
  currency whose name contains "riyal" or "dollar", such as "Qatari riyals" or "Canadian
  dollars", is read as SAR or USD.
- **Numeric dates are read day first, and every year as a Gregorian year.** `05/06/2026` is read
  as 5 June 2026, as the kit's brief says (rule 8), so a numeric date written month first is read
  wrongly when its day is 12 or less (`06/25/2026` is refused). Dates with the month in words,
  such as `June 22, 2026`, are read correctly. A Hijri date written `1447-12-07` is read as a
  date in the Gregorian year 1447.
- **An amendment is taken to state the new amount.** An amendment that says a line "is increased
  by SAR 250,000.00" is accepted, and SAR 250,000.00 becomes the line's amount.
- **An amendment covers one line.** If an amendment changes two lines, a form that gives only the
  first is accepted, and nothing asks for the second.
- **A board decision is checked only for the letters "approv" or "reject".** A quote saying that
  "AMD-001 ... was not approved by the board" is accepted as an approval.
- **A board record may name an amendment in any way.** A record that approves `Amendment No. 3`
  or `VO-012` is accepted. The answer then lists that amendment as missing, and under rule 5 it
  can make a line "cannot be established", even when the amendment's own document is in the
  folder: that document is refused, because its number is not written `AMD-` and digits.

Left out of the amounts, or put in the wrong list, without a warning:

- **Missing lines and decisions are asked for only twice.** For an agreement, the program asks for
  every line whose ID opens a table row (`| L07 |`) or a list item written `- Line L07`. For a
  board record, it asks for a decision on every amendment numbered `AMD-` and digits that the
  record names. It asks on the first two calls only. On the third and last call, a form that
  leaves one out is accepted: a left-out line is missing from the answer, and an amendment whose
  decision is left out is listed as unapproved, so its line keeps an earlier amount. A line
  written another way, such as `| 5 | L07 | ... |`, is never asked for.
- **Only files named `doc_NNNN.md`, with four digits, are read.** Other files in the folder are
  skipped. If no file has such a name, the run makes no model call, finds no unread document and
  gives an answer with no lines and every total 0.
- **Names must match the brief word for word**, apart from case and the spaces or punctuation
  between words (`&` counts as a word): `Qasr Al Bahr` matches `Qasr Al-Bahr`, but `Qasr AlBahr`
  does not. An agreement for the project "Qasr Al-Bahr Logistics Terminal - Phase 1" is left out,
  and its lines are missing from the answer. The answer says nothing about that agreement; only when
  a counted invoice falls on one of its lines does the list of unresolved points note that no
  executed agreement lists that line. An invoice from "Almaz Build and Marine Co." instead of "Almaz
  Build & Marine Co." is listed as issued by the wrong company and not counted.
- **VAT is always 15%.** An invoice that states another rate, or is zero-rated, is listed as an
  arithmetic error and not counted. (Every kit invoice states 15%. The kit's invoices whose VAT
  is 5% of the subtotal are planted arithmetic errors, and the brief wants them listed as such.)

Refused, so the document is named in the answer as one without an accepted form:

- line IDs not written as `L` and two digits (`L6` is refused);
- amendment documents whose number is not written as `AMD-` and digits;
- amounts in another style, such as `SAR 1.234.567,00`;
- dates in another style, such as `2026/06/22` or `22-Jun-26`, and numeric dates that cannot be
  day first, such as `06/25/2026`;
- a currency that does not read as SAR or USD: for an agreement line or an amendment, when
  neither the form's currency nor the amount as written does (for example "EUR" for
  `EUR 1,000,000.00`); for an invoice, whenever the form's currency does not, whatever its
  amounts say.

A brief that does not use the kit's three exact sentences for the project, the contractor and
the reporting date is not a refusal. Arm D stops before its first model call, the run ends with
an error, and arm D writes no answer and no grade.

Arm D reads Markdown text files only. It has no reader for PDF, Word, spreadsheet or scanned
documents. A model that reads such documents well would still need code that handles the cases
above (item 4 under [Build on it](#build-on-it)).

### Open point: terms for publishing model output

The owner has not yet checked whether the terms of the hosted provider, or of the makers of the
models, allow publishing model output, or test results under a model's name. By the project's own
record, the provider's terms page was read once, on 20 December 2026, through a tool that
summarises web pages. That is not a legal reading. This point is open.

This repository publishes model output in these places. Under `lcc01/harness/runs/`:

- the arm D ledgers (`arm-D/ledger.jsonl`): the form the model returned for each document;
- the saved answers of arms A, B and C (`reconciliation.json`);
- the case-file exports of arms B and C (`case-file.md`);
- three transcripts (`arm-D/transcripts/`).

Outside that folder, this page and [docs/HOW-ARM-D-WORKS.md](docs/HOW-ARM-D-WORKS.md) reproduce
the form the model returned for `doc_0013.md` of seed-5-600.

The repository also publishes scores under the names of three models
([docs/RESULTS.md](docs/RESULTS.md)).

## Build on it

The most useful next results, cheapest first:

1. Arm D on another model, hosted or local. The project has no such run.
2. Arm D on a set from a seed the project did not use.
3. A different method on the same sets. A method needs only this: it reads one input folder and
   writes one output file, and the grader scores that file.
4. Documents that are less regular, to find where the checks start to fail.
5. The same pattern, form, check, ledger, rules, on another kind of job.

[docs/EXTENDING.md](docs/EXTENDING.md) has the commands and the pitfalls for each.

## How this was made

An AI coding agent (Claude, by Anthropic) wrote the code, the test documents and these pages, and
made the runs. The project's owner set the question, directed the work and approved every paid
run. No person has reviewed the code line by line. Nobody outside the project has repeated a run.

The saved runs are booked at $9.14 in calls to the tested models. That is the harness's own count
at the models' list prices, not the provider's bill; $0.0989 of it is booked at the worst case for
six calls whose stream was cut. It leaves out what the AI coding agent itself cost. The arm D
runs are booked at $0 because the model's listed price was $0.

Treat what you read here as claims with their evidence attached, and check them.

## Words used here

| Word | Meaning |
|---|---|
| LCC-01 | Long-Context Challenge 01, the name of the test kit. |
| Model | An AI language model, the kind of program behind a chatbot. |
| Provider | A company that runs models on its own computers and answers calls over the internet. |
| Call | One request to a model and its one reply. |
| Prompt | The text sent to a model in one call. |
| Token | The unit in which a model counts text. Each model splits text into tokens its own way. The kit and the harness estimate one token per four characters; for these documents the free model's provider counted fewer. |
| Context window | The most text a model can take in one call, in tokens. The windows on these pages are those listed for each model in the harness. |
| Corpus, pile | The documents of one set. |
| Set | One generated pile of documents with its brief and its answer key. `seed-5-600` is seed 5, 600 documents. |
| Seed | The number a set is generated from. The same seed, number of documents and token target always give the same set. |
| Contract line | One priced item of the contract, for example "Quay wall piling". |
| Answer key | The correct answer for a set, in its `hidden/` folder. A method under test must not read it. |
| Grader | The program that compares an answer with the answer key and gives the score (`lcc01/grade.js`). |
| Arm | One way of doing the job. The harness has four, A to D. |
| Harness | The program that runs an arm on a set, counts tokens and cost, and has the answer graded. |
| Form | The fixed list of fields the model fills in for one document in arm D. |
| Ledger | The file with one row per document: its hash, its form and whether the form was accepted. |
| Hash (sha256) | A fingerprint of 64 characters computed from a file's content. If one character of the file changes, the fingerprint changes. |
| Frozen | Fixed by a recorded hash. If a frozen file is changed and its record is not, the check fails. |
| The freeze | The moment the five harness files were hashed into `lcc01/harness/FROZEN-1.5.0.json`: 18 December 2026, 17:39 UTC, by the project's own record. |
| Parser | An ordinary program that reads text by fixed patterns. It uses no AI model. |
| Stand-in reader | A parser inside the harness that answers in place of a model, for tests. Also called the fake model. |
| Mock server | A small local server in the kit that answers like a model, using the stand-in reader (`lcc01/harness/mock-server.js`). |
| Engine | The unpublished program that arms B and C use to keep their case file. |
| Exit code | The number a command gives back when it ends. 0 means it succeeded. |

## Licence

Copyright 2026 The PileBench authors.

This repository is licensed under the Apache License, Version 2.0: see [LICENSE](LICENSE). The
licence covers what the authors can license. For the text that models wrote in the saved runs,
the open point above still applies:
[terms for publishing model output](#open-point-terms-for-publishing-model-output).
