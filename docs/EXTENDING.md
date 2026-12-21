# Building on this

What is here is one job, one generator and twelve saved runs, and every arm D run so far used one
model. This page lists ways to take it further, from the least work to the most, and the rules
that keep new results checkable. The word list in the [README](../README.md) explains the terms.

## 1. Run arm D on another model

This is the most useful next result, and nobody has it yet: every arm D run so far used the same
model, the free model of the saved runs ([RESULTS.md](RESULTS.md) gives its name).

`tools/run-model.js` takes any chat-completions endpoint that follows the OpenAI request format, a
local server included. To see it work without a model, start the kit's mock server in one window.
It answers with the harness's stand-in reader, a program, not a model. Then run the tool in a
second window. Any free port will do:

```
node lcc01/harness/mock-server.js --port 18875
node tools/run-model.js --set lcc01/out/seed-1-50 --url http://127.0.0.1:18875/v1/chat/completions --model-id my-model --window 32768
```

A run against the mock server is not a model result. The check cannot tell the two apart, because
it reads only the model name in a run's summary, so do not add such a run to the repository. For
your own model, give its address, its name and its context window in place of these.
`node tools/run-model.js --help` lists every option; the comment at the top of the file says more.
Things to know:

- **The window.** Before any request, the tool works out a lower limit of the window for each arm
  and set, from the harness's own estimate of the prompt (four characters per token), and refuses
  a smaller window. On `seed-1-50` the limit is 6,602 tokens for arm D and 26,695 for arm A. Arm A
  needs far more than its limit: against the mock server on a 50-document set it scored 0 at a
  window of 32,768 tokens and 100 at 65,536 (`CONTRIBUTING.md`, step 1).
- **What the harness sends.** Every request is streamed (`stream: true`) and carries `max_tokens`
  (4,096 in arm D, 16,384 in arm A), `response_format: {"type":"json_object"}`,
  `stream_options: {"include_usage": true}` and the header `Authorization: Bearer <key>`.
  `--body` adds fields of your own to every request.
- **A server that rejects a field.** A server that answers HTTP 400 with a message that names
  `stream_options` is sent the request again without that field, and the run goes on. A server
  that rejects streaming, `max_tokens` or `response_format` cannot be used without a change to the
  harness: each call fails, and arm D stops after five failed calls in a row. Answers with HTTP
  status 408, 429, 500, 502, 503 or 504 are tried again, up to five times.
- **A server that sends no token counts.** The harness then books a worst case for each call: one
  token for every three characters of the prompt, and the full `max_tokens` as output.
  `usage.jsonl` marks such calls `worst_case`, and the tool prints a note at the end, but the
  run's summary still says "Cost is measured". In a test against the mock server set to reject
  `stream_options`, one request was rejected, the run scored 100, and all 50 calls were booked as
  worst cases: 204,800 output tokens, which is 50 times 4,096.
- **A hosted endpoint**, meaning any host other than `localhost` or `127.0.0.1`, needs `--live`,
  `--cap <USD per arm>`, prices for a model the harness does not know, and the key in an
  environment variable (`LCC01_API_KEY`, or another one named with `--key-env`). The documents are
  sent to that endpoint. They are fiction, so nothing confidential leaves your machine, but your
  key and your money are yours to guard. The cap and the cost are the harness's own count at the
  prices you give, not your provider's bill (`NOTICE.md`). The tool does not follow a redirect.
- Try the 50-document set first. A 600-document arm D run is 600 calls or more.
- The tool was tested on Node 22 against the kit's mock server and small test servers on
  `127.0.0.1` only. No real provider and no other server software was tried.

Then check your run the way the saved runs are checked:

```
node tools/replay-ledger.js --run runs-local/<your run folder> --recheck-refused
```

`CONTRIBUTING.md` says how to add the run to the repository.

## 2. Run on a new set

The seven saved sets are public, so a model or a method could have been tuned to them. A set
from a seed the project did not use is new to the method and to this repository. The seed fixes
the output: everyone who runs the same command gets the same documents, byte for byte.

Know what a new seed changes and what it does not. It changes the random draws: the amounts, the
dates, the purchase order and invoice numbers, which 40 of the generator's 44 line descriptions
are used, the order of the files, where the traps fall and, beyond a fixed minimum, which kinds of
trap are used. It also picks among fixed choices, such as whether an agreement gives its amounts
in a table, in a table in thousands or in a list, and how a date or an amount is written. It does
not change:

- the brief, which is the same file, byte for byte, in all six 600-document sets so far;
- the projects, the companies and the people (`NOTICE.md`), and the reporting date, 30 June 2026;
- the project's agreement and amendment numbers, which come from the same series in every set
  (between `seed-1-600` and `seed-5-600`, all 20 of the project's agreement numbers and all 70
  amendment numbers recur, though an amendment number can belong to another line); the other
  project's agreement number is drawn by the seed, and so is which eight of the project's
  amendment numbers the other project's amendments reuse;
- the document templates and the kinds of trap the generator can lay;
- in a set of 600 documents, the number of documents of each of the nine main kinds:
  agreements, amendments, approval records, purchase orders, invoices, change requests,
  correspondence, reports and the one agreement of the other project. Only the split of the
  remaining 126 documents among seven filler kinds changes.

By the project's own record, the form of arm D and its rules were written after
reading the documents of the seed-1 sets and the generator's document templates, though not the
part of the generator that works out the answer. So a new set tests the method again on new draws
of the same invented world. It is not a test on a new kind of document.

To try a new set for yourself, without changing the kit:

```
node lcc01/generate.js --seed 7 --docs 600 --out runs-local/sets
node lcc01/selfcheck.js --set runs-local/sets/seed-7-600
node lcc01/harness/run.js --set runs-local/sets/seed-7-600 --arms D --out runs-local
```

The last command runs arm D with the stand-in reader, which needs no model, so it tests the
pipeline on the new set. The cost it prints is a projection, not money spent. Put
`tools/run-model.js` in its place to test a model. To replay a run on a set of your own, name the
set, because it is not under `lcc01/out/`:

```
node tools/replay-ledger.js --run runs-local/<run folder> --set runs-local/sets/seed-7-600
```

A run made this way is for your own check. It cannot be added to the repository:
`tools/add-set.js` lists only a set under `lcc01/out/`, and a set must be listed before a run on it
ends. To contribute a result on a new set, follow the order in `CONTRIBUTING.md`: generate the set
into `lcc01/out/`, add it with `node tools/add-set.js`, and only then make the run.

## 3. Change the form, the checks or the rules

`lcc01/harness/forms.js` is frozen, and the four saved arm D runs are replayed with it.
`tools/replay-ledger.js`, and step 5 of `node tools/check.js`, always load the `forms.js` on
disk. They compare the `trace.json` they rebuild, which names `FORMS_VERSION`, byte for byte with
the saved one. So raising `FORMS_VERSION`, which a new version needs, is enough to make step 5
fail for every saved arm D run, and so is any change to what the code writes into a record, an
answer or a trace. The tools have no option to replay a run with the code it was made with. Open
an issue before you change `forms.js`. If you go ahead, a change is a new version:

1. Change the code and raise `FORMS_VERSION` in `forms.js` and `HARNESS_VERSION` in `run.js`.
2. Make the tests pass (`node tools/test.js`), and add a test for what you changed. A test that
   `tools/test.js` selects changes their number: raise `tests` in `tools/expected.json` to match.
3. Run the mutation script in a copy, as described below. A break that no test notices is a hole
   in the tests.
4. Write a new `lcc01/harness/FROZEN-x.y.z.json` with the hashes of the five harness files, and put
   its sha256 in `tools/expected.json` as `harness_record_sha256`. A person has to read that change
   (`CONTRIBUTING.md`, rule 1).
5. Only then generate the sets you will report on, add them with `node tools/add-set.js`, and run
   each once.

Step 5 is the point of the whole order. A method tuned on the sets it is scored on proves little.
Say in your write-up which sets you saw while you worked.

**The mutation script**, `lcc01/harness/analysis/mutate-forms.js`, breaks `forms.js` in thirty
ways, one at a time. After each break it runs the arm D tests, notes whether they failed, and puts
the file back. Run it in a copy, never in the folder you work in: while it runs, `forms.js` holds a
break. A Git clone will do, or a folder with these files: `lcc01/grade.js`, `lcc01/FROZEN.json`,
`lcc01/out/seed-1-50/`, `lcc01/out/seed-1-600/public/BRIEF.md`, the five harness files under
`lcc01/harness/` and the script itself, `lcc01/harness/analysis/mutate-forms.js`.

First run the same tests on the unbroken file, in the copy:

```
node lcc01/harness/test.js --quick --only "arm D|forms|rules|env-stdin"
```

It must end "8 of 8 tests passed." This matters because the script counts a break as caught
whenever the tests end with an error, and it does not run this first test itself. If the tests
cannot run at all, every break looks caught. Then, in the copy:

```
node lcc01/harness/analysis/mutate-forms.js <absolute path of the copy's lcc01/harness>
```

Each line names a break and, if the tests caught it, the first test that failed. A line that ends
in "-> exit 1" in place of a test name means the tests did not run, not that they caught the
break. Without the path the script stops with a TypeError. Add the word `check` after the path to
confirm only that each break still finds its place in the code. On the frozen `forms.js`, in a full
copy of this repository on Windows with Node 22, the run took 72 seconds. It ended "30 of 30
caught", each break with a named test, line for line as in `docs/mutation-check-2026-12-20.txt`.

Questions the present code leaves open, which a changed version could answer:

- How much do the checks matter? Run with the checks off and compare.
- Do two models filling the same form, with disagreements sent back, beat one?
- Can a model write the form and the rules from the brief, so that the hand-written part shrinks?
- What happens with a model that has no JSON mode?
- How fast is it with calls sent in parallel?

## 4. Try a different method on the same job

You do not need the harness for this. The contract is small:

- your method may read `public/BRIEF.md` and `public/corpus/` of a set, and nothing else;
- it writes one `reconciliation.json` in the shape the brief gives;
- `node lcc01/grade.js --set <set folder> --deliverable <your file>` scores it.

`grade.js` and the sets are the fixed part. Whatever produces the answer is yours: another agent
design, retrieval, a model with a long context window and the whole pile in one prompt, a pipeline
in another language. Report the largest prompt and the cost beside the score, as the harness does,
and never let the method read a `hidden/` folder, the generator or an earlier answer.

How many tokens the pile is depends on the model. For a 600-document set the kit's own estimate,
characters divided by four, is about 500,000. For the free model of the saved runs, the provider's
token counts point to roughly 300,000 to 370,000 tokens for the 600 documents alone. That range
comes from three estimates that do not agree closely: the provider never counted the documents
alone. Either way it is below that model's listed window of 524,288 tokens. Arm A of the saved
runs did not test whether the whole pile fits in one prompt: the harness removes the oldest file
contents once its own estimate of the conversation passes 75% of the window less 16,384 tokens
(376,832 estimated tokens for that model). The largest prompt the provider counted in arm A was
302,814 tokens, 57.8% of the window.

Arms B and C in this kit are two such methods. Their code is in `run.js`, but they keep their
notes with a case-file engine that is not published, so they cannot be run from here. Their saved
results, and the analysis of why they failed on the 600-document sets, are in
`lcc01/harness/README.md` and `lcc01/harness/analysis/DIAGNOSIS-2026-12-18.md`.

## 5. Make the documents less regular

Every document comes from one generator with a fixed set of layouts. That is the weakest point of
the present result. The harness's stand-in reader, a program with no model, fills every form and
scores 100 on each of the seven sets (step 4 of `node tools/check.js`). It finds the planted
instructions by five fixed phrases taken from the generator's own wording. A generator that varies
the layouts, writes amounts in running text, adds scanned-looking noise or contradicting copies
would show where a model starts to matter and where the checks start to fail. This needs a new
generator version and new sets; the grader may be reusable.

## 6. Another kind of job

What carries over is the pattern, not the code:

1. Write down the rules of the job so that a program could apply them.
2. Design a form per kind of document: the facts the rules need, each copied as written.
3. Write checks that compare a form with its document.
4. Keep a ledger: one row per document, accepted or not.
5. Write the rules as code over the accepted rows, and keep the trail from each figure to its
   rule, form, quote and file.
6. Build a way to know the right answer, or you cannot tell whether any of it works.

Step 6 is the hard one for real work, and the reason this kit generates its documents.

## 7. Real documents

Nothing here has been run on a real contract file. Before trying:

- Real documents go to whatever endpoint you name. Use a local model, or an agreement that
  allows it, for anything confidential.
- PDFs and scans need text extraction first, and the checks compare with the extracted text, not
  with the page.
- The rules in `forms.js` are the rules of a made-up brief. A real reconciliation has its own
  rules, and a lawyer or an accountant, not this code, is the judge of them.
- Without an answer key you need another way to check the output: sampling by hand, or a second
  independent method.
