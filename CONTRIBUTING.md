# Contributing

This is a small research kit, not a product. The most useful contributions are results that
others can check, and findings that a statement in these pages is wrong.

## Before you open a pull request

```
node tools/check.js
```

Near the end it prints a line that begins "all 9 steps hold", and its exit code is 0. After that
line it prints the time it took and a list of what the check cannot show. It calls no model and
needs no key. It was written for Node 18 or later, with no packages. By hand it has been run on
Windows with Node 22; each of the runs made while these pages were written took under a minute.
The workflow `.github/workflows/check.yml` runs the same command on every push and pull request,
on Linux, Windows and macOS with Node 18 and 22. Its first run, on 21 December 2026, passed on
all six.

## Three rules

**1. Frozen files do not change in place.** These files are fixed by hash records, and the saved
results depend on them. A hash record lists the sha256 hash of each file: a fingerprint of its
exact bytes.

- `lcc01/generate.js`, `lcc01/grade.js`, `lcc01/selfcheck.js`, `lcc01/README.md` and every file
  of the sets listed in `lcc01/FROZEN.json` (record: `lcc01/FROZEN.json`);
- `lcc01/harness/run.js`, `forms.js`, `fake-model.js`, `mock-server.js` and `test.js`
  (record: `lcc01/harness/FROZEN-1.5.0.json`).

Step 1 of the check (`tools/verify-frozen.js`) fails when one of these files differs from its
record. It also fails when a file and its line in the record were changed together, because
`tools/expected.json` pins the sha256 of both records. It does not catch every change:

- Harness side: a frozen harness file, its line in `lcc01/harness/FROZEN-1.5.0.json` and
  `harness_record_sha256` in `tools/expected.json`, changed together, can pass all nine steps.
  That holds even for a real change in behaviour. By the project's own record, in a test while
  this repository was being prepared, a check in `forms.js` was loosened this way, and no test,
  replay or regrade noticed.
- Kit side: a kit file, its line in `lcc01/FROZEN.json` and `kit_record_first_seven_sets_sha256`
  in `tools/expected.json`, changed together, still fail, because the saved run summaries record
  states of `FROZEN.json`. The change passes only if `kit_frozen_sha256` is also rewritten in those
  summaries, which have no hash record.

So a person must read every change to `tools/expected.json`, to a published line of either
record, and to `kit_frozen_sha256` in a run summary, and ask why it was made.

A change to a harness file is a new version: a new version string in the code, a new
`lcc01/harness/FROZEN-x.y.z.json` beside the old one, its sha256 as `harness_record_sha256` in
`tools/expected.json`, and a line in the pull request that says which saved results the change
could affect. The check reads the newest harness record. Old records and old runs stay. But the
replay of the saved arm D runs uses the `forms.js` on disk. A changed `forms.js`, even one whose
only change is a new `FORMS_VERSION`, makes step 5 of the check fail for all of them
(`docs/EXTENDING.md`, section 3). A kit file cannot change without rewriting the saved run
summaries, which rule 2 forbids; open an issue first.

`lcc01/FROZEN.json` only grows: one set at a time, added at the end, with `node tools/add-set.js`.
The check rebuilds earlier states of the file in its layout (JSON with two-space indents and one
final newline), and it fails on any other layout.

**2. Saved runs are evidence; do not edit them.** Nothing under `lcc01/harness/runs/` is changed
after the run. A wrong statement about a run is corrected in a note that says what was wrong, as
`docs/PROVENANCE.md` does, not by rewriting the record. The one exception so far: before
publication, a provider's error message about the account was removed from three files of one run,
and `docs/PROVENANCE.md` records it. Check your own run folder for such text before you commit it.

**3. No keys, no real documents.** Never commit an API key, a `.env` file, or a document that is
not synthetic. The documents are fiction by design (`NOTICE.md`).

Before you publish a run folder, read it for text that the provider sent back. When a call fails,
the harness keeps the first 300 characters of the provider's error message: in arm D in
`arm-D/ledger.jsonl`, and in the run's `summary.json` and `summary.md` and in the arm's own
`summary.json` (`arm-*/summary.json`) when an arm stops on it.
`tools/run-model.js` replaces the exact value of your key with `[key removed]` in the run folder.
It does not look for a key of fewer than 8 characters, a part of the key, an encoded form of it,
or any other text, such as an account name.

## Adding a result

A run of your own is welcome, pass or fail. The order of the steps matters.

**A run on one of the seven published sets**

1. Make the run with `tools/run-model.js` (`node tools/run-model.js --help` lists the options).
   It writes the run folder under `runs-local/` at the repository root, which Git ignores.
   Arm D is the default. Arm A (`--arms A` or `--arms A,D`) needs a far larger window than arm D:
   the harness keeps 16,384 tokens of every arm A request free for the reply, and holds the arm A
   conversation under 75% of the window less those 16,384. The tool works out a lower limit of the
   window for each arm and set and refuses a smaller window; for arm A that limit is not always
   enough. Against the kit's mock server on a 50-document set, arm A scored 0 at a window of
   32,768 tokens and 100 at 65,536. No real model was tried at a small window.
2. Copy the run folder into `lcc01/harness/runs/`, without its `arm-*/workspace/` folders: they
   hold a copy of the set's public files. `arm-D/transcripts/` is optional: it holds the text of
   every document and the replies the checks refused. Keep only the files you want to publish;
   `node tools/replay-ledger.js --recheck-refused` reads those of the documents the run refused.
   A `workspace/` folder left in a saved run does not fail the check; step 7 prints a note.
3. Change `runs`, `arm_results` and `arm_d_ledgers` in `tools/expected.json` to the new numbers.
   Step 7 of the check fails until they fit.
4. `node tools/make-results.js` writes `docs/RESULTS.md` again. The page lists your run as one
   that is "not on the list of the project's own runs in `tools/make-results.js`". That is
   expected: do not add your run to that list.
5. `node tools/check.js`. Among other things it computes an arm D run again from its ledger,
   grades every saved answer again and compares the counts.

**A run on a set you generated yourself**

Such a result is worth more than one on the seven published sets, which anyone can read and a
method could have been tuned to. Add the set to `lcc01/FROZEN.json` before you make the run:

```
node lcc01/generate.js --seed <n> --docs 600
node tools/add-set.js --set lcc01/out/seed-<n>-600 --dry-run
node tools/add-set.js --set lcc01/out/seed-<n>-600
```

Then follow steps 1 to 5 above. The order matters for this reason: when a run ends, the harness
writes the sha256 of `lcc01/FROZEN.json`, as the file is at that moment, into the run's
`summary.json`, and the check refuses a run whose record does not list its own set. Do not change
`lcc01/FROZEN.json` while a run is in progress. A run that ended before its set was added has to
be made again. `tools/add-set.js` refuses a set that is not directly under `lcc01/out/`, runs the
kit's self-check on the set before it writes anything, and prints the next steps. In its example
run command, put your model's address, its name and its context window in tokens in place of
`<URL>`, `<name>` and `<tokens>`. Commit the set's folder and its entry in `lcc01/FROZEN.json`
with the run, so that others can run on it too.

By the project's own record, this order was followed end to end while this page was written, in
a scratch copy of this repository and against the kit's mock server: a set from seed 8 with 50
documents, `tools/add-set.js`, a run of arms A and D at a window of 65,536, the copy, the counts,
`node tools/make-results.js`, and then `node tools/check.js`. The check printed a line that began
"all 9 steps hold: 8 sets, 13 saved runs, 26 arm results, 5 arm D ledgers" and exited with
code 0. The run was made under the model name `my-model`, and the check took it for a model run.

**In the pull request, say**

- the model and where it ran. The check cannot show this: it judges a run's model only by the
  name in its summary, and a run made against the kit's mock server
  (`lcc01/harness/mock-server.js`) under another name passes as a model run;
- the exact command;
- how many times you ran it, and whether this is every run or a selection;
- whether the set existed before you touched the code.

A run folder holds text the model wrote: the forms in `arm-D/ledger.jsonl`, the answer of arm A,
and the transcripts if you keep them. Check that your provider's terms and the model maker's terms
let you publish it. For the project's own runs this is still an open point (`NOTICE.md`).

## Changing the method

A new arm, a different form, other rules, another job: see `docs/EXTENDING.md`. Keep arm D as it
is and add beside it, so old and new can be compared on the same sets.

## Reporting a problem

Open an issue with the command you ran, the last lines of its output, your system and your Node
version. For a hash mismatch, add the output of `node tools/verify-frozen.js` and of
`git config core.autocrlf`.

If you find that a document names a real person or company in a way that could harm them, say so
in an issue; see `NOTICE.md`.

## Licence of contributions

This repository is licensed under the Apache License, Version 2.0 ([LICENSE](LICENSE)). Under its
section 5, a contribution you send for inclusion is under the same licence, unless you say
otherwise in writing.
