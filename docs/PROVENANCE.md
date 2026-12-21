# Provenance: what was recorded, in what order, and what you have to take on trust

The main result is that arm D passed on two sets that, by the project's own record, were
generated after its code was frozen. That means something only if arm D's code was finished
before anyone looked at those two sets, so the order of events matters. Even then, the two sets
are new only in their random draws: arm D's form and checks were written after reading the
documents of the seed-1 sets and the generator's document templates (`docs/EXTENDING.md`,
section 2). This page states the order of events, says what each statement rests on, and lists
what was changed for publication.

Each statement rests on one of four things:

- **a file in this repository**: you can open it and check it;
- **a file time on the author's disk**: the time at which the author's computer last wrote a file.
  Git does not keep file times, so they are not published;
- **the author's session log**: the log of the coding session in which the work was done. It is
  not published;
- **the project's word**: nothing else supports it.

The author here means the person who ran the project, working with an AI coding agent that wrote
the code and these pages.

## The short version

- You can check on your own machine that the frozen files are the ones the hash records describe,
  that the saved arm D answers follow from the saved ledgers, and that every saved answer gets its
  saved grade (`node tools/check.js`). A hash record lists the sha256 of each file, a fingerprint
  that changes if a single byte of the file changes.
- You cannot check from this repository that the runs happened as recorded, or that the two new
  sets were generated after arm D's code was frozen. That order rests on the author's session log
  and on file times on the author's disk, and neither is published. The Git history of this
  repository starts at publication and carries no earlier dates.
- To test the method without relying on that order, generate a set from a seed the project did
  not use and run arm D on it yourself (`docs/EXTENDING.md`, section 2). That tests the method
  again; it does not show that the project's runs happened as recorded.

## What is recorded where

| Record | What it fixes |
|---|---|
| `lcc01/FROZEN.json` | sha256 of the generator, the grader, the self-check and the kit README, dated 13 December 2026 (`frozen_on`); and for each set, the sha256 of its manifest, brief, answer key and corpus. Sets added later carry `added_on`, a date without a time. |
| `lcc01/out/<set>/manifest.json` | sha256 of every file of the set. |
| `lcc01/harness/FROZEN-1.5.0.json` | sha256 of the five harness files (`run.js`, `forms.js`, `fake-model.js`, `mock-server.js`, `test.js`), with the time 18 December 2026, 17:39:07 UTC (`frozen_on`). |
| `summary.json` of each run | among other things the harness version, the corpus hash of the set, and the sha256 of `lcc01/FROZEN.json` as the harness read it when the run ended (`kit_frozen_sha256`). |
| `arm-D/ledger.jsonl` of each arm D run | for every document: its sha256, the form the model returned, the record the checks made of it, the number of calls and the reasons for each refusal. |

`node tools/verify-frozen.js` recomputes the first three rows from the bytes on disk and compares
the two hash records with hashes pinned in `tools/expected.json`. Of each run's `summary.json` it
reads two values: the corpus hash and `kit_frozen_sha256`. It does not read the harness version or
the ledgers. `node tools/replay-ledger.js --all` checks that each ledger row's sha256 is that of
its document.

## Order of events

Folder dates follow the local calendar of the machine where the work was done, so a UTC stamp
inside a run can fall on the day before. Times on this page are UTC.

### 13 to 15 December: the earlier arms

| Date in the run folder name | What | Rests on |
|---|---|---|
| 13 | Kit frozen: generator, grader, self-check, kit README, and three sets (seed-1-50, seed-1-600, seed-2-600). | `FROZEN.json` (`frozen_on`; these three sets carry no `added_on`) |
| 13 | Paid runs on seed-1-50 (harness 1.0.0) and seed-1-600 (1.1.0), arms A, B and C. | run folders; the time stamps in their case-file exports |
| 14 | Free-model runs on seed-1-50 and seed-1-600 (1.3.1). Paid run on seed-2-600 (1.3.1). | run folders; the time stamps in their case-file exports |
| 14 | seed-3-600 added and run (1.4.0). | `added_on` in `FROZEN.json`; run folder; the time stamps in its case-file exports |
| 15 | seed-4-600 added and run (1.4.1). | the same |

The first row has no run folder: its date is `frozen_on` in `FROZEN.json`.

The run folders show that these runs were made. That no other run with a model was made is the
project's word.

### 18 December: arm D, the freeze, the new sets

| Time (UTC) | What | Rests on |
|---|---|---|
| 13:06 | The diagnosis of the earlier runs written (`lcc01/harness/analysis/DIAGNOSIS-2026-12-18.md`). It proposed arm D. | the file; its file time |
| 15:55 | `forms.js` first written. | session log |
| 15:56 | The stand-in reader gained its form-filling part, and `run.js` gained arm D. The stand-in reader is a program that fills the forms by fixed rules (`fake-model.js`); it is not a model. Arm D was run with it on the five sets that then existed (seed-1-50, seed-1-600, seed-2-600, seed-3-600, seed-4-600) and scored against their answer keys. | session log; file time of `fake-model.js` (15:56:12) |
| 15:57 | Arm D run on seed-1-50 with the free model starts. A first try seconds earlier stopped before any request, because no key was given; it left no run folder. | session log; file time of the run's `summary.json` less its recorded wall time |
| 16:00 | `run.js`: one line removed, while the seed-1-50 run was in progress. It was a command-line guard that repeated an existing rule: arm D on a paid model needs `--live` and `--cap`. A running program keeps the code it loaded at its start. | session log; file time of `run.js` (16:00:12) |
| 16:02 to 16:06 | First mutation run on `forms.js`: 29 of 30 breaks caught; the break "drafts count" survived (see "The mutation check" below). | session log |
| 16:05 | The seed-1-50 run ends: 100.00. It refused one reply, for `doc_0046.md`, because the model gave an empty string where the code wanted none; the second reply was accepted. | run folder (ledger, score); file time of its `summary.json` |
| 16:06 | A test with a draft agreement added to `test.js`. The error message of the ledger check in `forms.js` changed to name the documents (wording only). | session log |
| 16:07 | Second mutation run starts. It reported 30 of 30 caught at 16:11, on `forms.js` as it stood before the change below. | session log |
| 16:07 | Arm D run on seed-1-600 with the free model starts. | session log; file time of the run's `summary.json` less its recorded wall time |
| 16:11 | `forms.js`: an empty string for `project`, `ai_instruction` or `po_number` now means none (the blank-string change), with a test in `test.js`. Made while the seed-1-600 run was in progress, after the seed-1-50 run had refused one reply for that reason. No harness file was changed after this. | session log; file times of `forms.js` and `test.js` (16:11:20) |
| about 17:37 | The seed-1-600 run ends: 99.52. It refused all three replies for `doc_0488.md`, each time because of empty strings where the code wanted none. | run folder (ledger, score); file time of its `summary.json` |
| 17:39:07 | The five harness files hashed into `FROZEN-1.5.0.json`. This page calls that the freeze. | `FROZEN-1.5.0.json` (`frozen_on`) |
| 17:39:11 to 17:39:12 | seed-5-600 and seed-6-600 generated with the unchanged generator and self-checked. | session log; file times of their `manifest.json` |
| 17:39:24 | The two new sets added to `FROZEN.json`. | session log; `added_on` in `FROZEN.json` (a date only); file time of `FROZEN.json` (17:39:25) |
| from 17:39:45 | Three runs on the new sets, one after another: arm D on seed-5-600, arm A on seed-5-600, arm D on seed-6-600. | session log; run folders; file times of their `summary.json` less their recorded wall times |
| 18:00 | The mutation script saved as `lcc01/harness/analysis/mutate-forms.js`. | session log; its file time |

### 20 December

This repository was assembled. The mutation check was run again on the frozen `forms.js`: 30 of
30 caught (`docs/mutation-check-2026-12-20.txt`).

### What this means for the four arm D runs

- The seed-1-50 run used `forms.js` as first written at 15:55, and `run.js` as it was before the
  16:00 removal.
- The seed-1-600 run used `forms.js` as it stood at 16:06, and `run.js` as frozen.
- The frozen `forms.js` is the 16:11 state. Only the runs on seed-5-600 and seed-6-600 were made
  with the frozen files.
- All four arm D runs carry the same version labels (`lcc01-harness-1.5.0` in `summary.json`,
  `lcc01-forms-1.0.0` in `trace.json`). The labels do not show the difference.
- Before the freeze, arm D had been run on five sets: with the free model on two (seed-1-50,
  seed-1-600), and with the stand-in reader only on three more (seed-2-600, seed-3-600,
  seed-4-600). Models had also read those three sets before the freeze: seed-2-600 in arms A, B
  and C, and seed-3-600 and seed-4-600 in arms B and C, in the runs whose folders are dated 14 and
  15 December. `lcc01/harness/TEST_RESULTS.md` (run on 18 December) records the stand-in reader's
  score of 100 on seed-1-600 to seed-4-600.

### Clock times in the run folders

The run folders of 18 December hold no clock time. Their usage files hold durations, and their
summaries a wall time in seconds. Their times on this page come from the session log and from
file times on the author's disk.

The case-file exports of the earlier arm B and C runs (`arm-B/case-file.md` and
`arm-C/case-file.md`, section "Log") do carry UTC time stamps: 357 of them in 14 files, from 13 to
15 December.

## One thing in the repository is consistent with the order

When a run ends, the harness writes into its `summary.json` the sha256 of `lcc01/FROZEN.json` as
the file is at that moment (`kit_frozen_sha256`). Sets were only ever added at the end of the
file: by their `added_on` dates, one on 14 December, one on 15 December and two on 18 December.
If you remove the later sets from today's file, and the line break at its very end, you get the
file as it was on an earlier day. (The file gained that line break when the last two sets were
added.) The hash of each such earlier file matches the hash that runs recorded:

| Runs | Recorded `kit_frozen_sha256` begins | `FROZEN.json` then listed |
|---|---|---|
| the five runs on seed-1-50, seed-1-600 and seed-2-600 with folder dates 13 and 14 December | `3e28533249fd49c2` | its first 3 sets |
| the run on seed-3-600 | `f8cfb7196bad9fb8` | its first 4 sets |
| the run on seed-4-600, and the arm D runs on seed-1-50 and seed-1-600 | `dc60c497b5225ac5` | its first 5 sets |
| the three runs on seed-5-600 and seed-6-600 | `033db81c1f7ca41e` | all 7 sets (the file as it is now, with its final line break) |

`node tools/verify-frozen.js` tests this. `tools/expected.json` names each of the twelve runs
under `sets_listed_when_the_run_ended`, with the number of sets its record must list (3, 4, 5 or
7). The check fails if a run's recorded hash is not the hash of today's file cut back to exactly
that many sets. For a run not named there, the check fails if those sets do not include the run's
own set. Its output today includes:

```
12 of 12 record a hash of FROZEN.json that the present file gives when cut back to its first n sets: 5 runs with n = 3, 1 run with n = 4, 3 runs with n = 5, 3 runs with n = 7
```

What this is consistent with: the summaries of the two arm D runs on seed-1-50 and seed-1-600
record `FROZEN.json` as it was before seed-5-600 and seed-6-600 were added, and the summaries of
the three runs on those sets record it as it was after.

What it does not show: when those two sets were first generated or looked at. The generator has
not changed since 13 December: its sha256 is the same in every state of `FROZEN.json` that the
runs recorded. And the same seed gives the same set.
`node lcc01/generate.js --seed 5 --docs 600 --out <an empty folder>` writes seed-5-600 again, into
a folder `seed-5-600` inside the folder you name. On 20 December its 605 files came out byte for
byte the same as those in `lcc01/out/seed-5-600`. So
anyone with the generator could have produced seed-5-600 on an earlier day, looked at it, and
left exactly this record. Nor do the run summaries have a hash record of their own: see the next
section.

This is weak evidence. It is consistent with the stated order. It is not proof.

## What the hash checks cannot show

- A change to a frozen file fails the check. So does a change to a frozen file together with its
  line in the hash record, because `tools/expected.json` pins both records.
- Harness files: a frozen harness file, its line in `lcc01/harness/FROZEN-1.5.0.json` and
  `harness_record_sha256` in `tools/expected.json`, changed together, can pass all nine steps of
  `node tools/check.js`, also with a change to what the code does. In a test by the project (not
  published), a check in `forms.js` was loosened this way, and no test, replay or regrade noticed.
- Kit files: a kit file, its line in `lcc01/FROZEN.json` and the kit pin in `tools/expected.json`,
  changed together, still fail, because the twelve run summaries record states of `FROZEN.json`.
  The change passes only if `kit_frozen_sha256` is also rewritten in the run summaries, which have
  no hash record.
- So any change to `tools/expected.json`, to a published line of either hash record, or to
  `kit_frozen_sha256` in a run summary needs a person to read it.
- The check judges which model made a run only by the name in its summary. A run made against the
  kit's own mock server (`lcc01/harness/mock-server.js`) under another model name passes as a
  model run.
- No hash record covers the saved runs. `node tools/verify-frozen.js` counts the files under
  `lcc01/` that have none (176 today). The check shows that a run's files agree with each other,
  not where they came from.

## Corrections to the earlier write-ups

The write-ups of 18 December said, in three places, that the blank-string change was made after
the seed-1-600 run, in answer to that run's one loss. By the author's session log it was made
while that run was in progress, after the seed-1-50 run had refused a reply for the same reason.
The places are:

- `lcc01/harness/README.md`, "Results so far": corrected in the text, with a note at the top.
- `lcc01/harness/analysis/ARM-D-RESULTS-2026-12-18.md`: text unchanged, note at the top.
- `lcc01/harness/FROZEN-1.5.0.json`: the field name `changes_after_seed_1_600_run`. The file is
  a hash record and is left exactly as it was written.

No score depends on this. It changes how to read the figure 99.62. The run refused all three
replies for `doc_0488.md` and scored 99.52. The frozen code would accept the first of those
replies, and the answer would then score 99.62
(`node tools/replay-ledger.js --all --recheck-refused`). That is a calculation with the frozen
code, not a second run.

Two more points about the development runs:

- The arm D runs on seed-1-50 and seed-1-600 were made with earlier states of `forms.js`, and for
  seed-1-50 of `run.js`, that are not published. The replay (`node tools/replay-ledger.js --all`)
  shows that the frozen `forms.js`, given the forms those runs accepted, makes the same records,
  the same answers and the same traces, byte for byte, and the same grades. The replay repeats the
  checks and the rules of `forms.js`; it does not run the request code in `run.js`.
- The frozen kit README (`lcc01/README.md`) describes seed-2-600 as a spare set "kept unseen". It
  was used on 14 December. The same file gives the 600-document pile as about 500,000 tokens; that
  is the kit's estimate (characters divided by 4), not a count by any model's tokenizer. The file
  is hashed and cannot be edited; this note stands in for the correction.

## Calls that did not end normally

- **Arm C on seed-4-600 stopped.** The provider answered a request with HTTP 402, the status code
  for "payment required", and the arm stopped. Its score of 32.04 is the score of an unfinished
  run: the harness graded the answer as it stood, not submitted. The provider's own message was
  removed from the run's files for publication (see the last section of this page).
- **One cut reply in the seed-5-600 arm D run.** For `doc_0532.md` the reply's stream broke off or
  ended without a finish reason: in `arm-D/usage.jsonl`, line 533, the field `finish` reads
  `cut: terminated`. Arm D does not look at how a reply ended. The text that arrived parsed as one
  form and passed the checks, so the form was accepted on the first call. The token counts of that
  call are the harness's worst-case booking (1,840 prompt and 4,096 output tokens, `usage_kind`
  `worst_case`), not the provider's figures, and they are in the run's totals: of the run's 54,945
  output tokens, 4,096 are this booking, and the provider's own counts for the other 600 calls add
  up to 50,849. `node tools/replay-ledger.js --all` names this call in its "replies" line. The
  replay accepts the stored form again and gives the saved answer.
- **Nine cut replies in all.** In the saved runs, 9 calls ended with a cut stream (`finish` reads
  `cut: terminated` in `usage.jsonl`), the call above among them. Each was booked at the
  harness's worst case: one token for every three characters of the prompt, and the full
  `max_tokens` as output. Three of them were in runs of the free model, at a cost of 0. The other
  6 were in paid runs, and their worst-case booking accounts for $0.0989 of the booked cost.

## The mutation check

`lcc01/harness/analysis/mutate-forms.js` makes thirty deliberate breaks to `forms.js`, one at a
time, and runs the arm D tests against each. The script counts a break as caught when the test run
ends with a non-zero exit code; in the 20 December output each of the thirty lines names the test
that failed.

- On 18 December, by the author's session log: the first run (16:02 to 16:06) caught 29 of 30; the
  break "drafts count" survived. A test with a draft agreement was then added. The second run
  reported 30 of 30 at 16:11, on `forms.js` as it stood before the blank-string change made that
  minute.
- On 20 December the script was run again on the frozen `forms.js`, in a scratch copy of this
  repository: 30 of 30 caught, each by a named failing test. The output is
  `docs/mutation-check-2026-12-20.txt`. The same tests pass on the unbroken file
  (`node tools/test.js`).

Thirty hand-picked breaks are not every possible break. The check shows that the tests notice
these thirty. It does not show that they notice every change (see "What the hash checks cannot
show").

## What was left out, and what was changed, for publication

Left out of every run folder:

| What | How many files | Why |
|---|---|---|
| `workspace/` (each arm's copy of the set's `BRIEF.md` and corpus) | 10,574 | copies of files that are already under `lcc01/out/` |
| `transcripts/` (the messages of each model session) | 2,221 of 2,224 | size: 76 MB in all, against 5.1 MB for everything kept in the run folders |
| `case.sqlite3` (the case-file engine's database) | 14 | binary files of an engine that is not published; `case-file.md` beside each is its export |
| `REPORT.md` (the author's report on each of five early runs) | 5 | working notes of the author, not results |
| `run.log` | 3 | console output: it repeats the run's `summary.md` and names the run folder on the author's disk |

Three transcripts are kept: those of the three documents that had a refused reply.
`form-doc_0046.md.json` (seed-1-50) and `form-doc_0253.md.json` (seed-5-600) belong to documents
that were accepted on the second call. `form-doc_0488.md.json` (seed-1-600) belongs to the one
document no run accepted; `node tools/replay-ledger.js --all --recheck-refused` reads it, and
`tools/expected.json` pins its sha256.

A transcript holds every request, and every reply that the harness answered with a correction
request. In arm D the last reply for a document is never saved: an accepted reply is kept only as
the form in the ledger, and the third refused reply for `doc_0488.md` is in no file.

Leaving out the transcripts has a cost. For arms A, B and C you cannot read what the models were
sent or what they answered: only their answers, grades, token usage and case-file exports are
published. For arm D the ledger holds the accepted form for each document, which is what the
answer is computed from. The wording of the replies is not published, except in the three kept
transcripts.

Changed, each with a dated note at the top of the file:

- `lcc01/harness/README.md`: nine passages. Five are about the author's own working
  arrangements; one of them, a command under "Arm D", is now a placeholder. An unsupported remark
  about the free model's size was removed. The sentence about the order of events was corrected.
  The provider's name was replaced with "the hosted provider" in two places. The note at the top
  also lists corrections that leave the text as it was.
- `lcc01/harness/analysis/DIAGNOSIS-2026-12-18.md`: two bullets about the author's own working
  arrangements, reworded.
- `lcc01/harness/analysis/ARM-D-RESULTS-2026-12-18.md`: nothing in the text; the note at the top
  lists ten corrections and additions.

Changed without a note in the file, because the file is saved run data:

- `summary.json`, `summary.md` and `arm-C/summary.json` of the run
  `paid-2026-12-15-seed-4-600-deepseek-141`. Arm C of that run stopped when the provider answered
  HTTP 402, and each of the three files kept the provider's own error message as the reason. On
  20 December 2026, in each file, it was replaced with "HTTP 402 (provider error text removed for
  publication)". One line changed in each file. No score, count, token figure or cost changed, and
  none of the three files has a hash record. These are the only changes to saved run data.

Apart from the files left out and the six files changed above, every other file under `lcc01/`
is, by the project's word, byte for byte as it was when the runs of 18 December had ended; that
earlier copy is not published. The frozen files among them can be checked against their hash
records; the rest cannot. Everything outside `lcc01/` (this page, the README, `tools/`, the other
pages under `docs/`, and the community, citation and image files) was written on 20 and 21
December for publication.

The frozen files speak of "the owner's approval" and of planned spending caps (`lcc01/README.md`,
`lcc01/harness/run.js`). These are working notes of the time, left as written because the files
are hashed. The working name of the case-file engine appears in the frozen files `run.js` and
`test.js`, in the harness README and in a field name of every run summary; it is left there too.

## Open point: terms for publishing model output

This point is not settled. The owner has not yet checked the terms of the hosted provider whose
address is recorded in each run's `summary.json`, or the terms of the makers of the three models,
on two questions: may model output be published, and may test results be published under a
model's name. By the project's own record, the provider's terms page was read once, on
20 December 2026, through a tool that summarises web pages. That is not a legal reading, and no
conclusion is drawn from it.

The repository publishes model output in these places. Under `lcc01/harness/runs/`:

- the arm D ledgers (`arm-D/ledger.jsonl`, 4 files, 1,850 rows): the form the model returned for
  each document whose form was accepted (1,849 of the 1,850 rows);
- the saved answers of arms A, B and C (`reconciliation.json`, 19 files);
- the case-file exports (`case-file.md`, 14 files): what the models recorded in arms B and C;
- three transcripts (`arm-D/transcripts/`).

Outside that folder, the `README.md` and `docs/HOW-ARM-D-WORKS.md` reproduce the form the model
returned for `doc_0013.md` of seed-5-600.

It also publishes scores under the names of three models (`docs/RESULTS.md`).

## Who did the work

An AI coding agent (Claude, by Anthropic) wrote the code, the test documents and the pages, and
made the runs. The project's owner set the question, directed the work and approved every paid
run. No person has reviewed the code line by line. Nobody outside the project has repeated a run.
Treat the claims as claims until you have checked them.

The test documents are made by the generator (`lcc01/generate.js`). The names of the projects,
companies and people in them are fixed in the generator and are the same in every set. The
project did not check any of them against company registers or other sources.
