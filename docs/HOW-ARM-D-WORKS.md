# How arm D works

Arm D is the only method in this kit that passed on a 600-document set. It passed in all four of
its saved runs, all made with one free model ([RESULTS.md](RESULTS.md) names it): 100.00 on
seed-1-50, 99.52 on seed-1-600, 100.00 on seed-5-600 and 100.00 on seed-6-600 (scores out of 100,
given by the kit's grader). The other two models in this kit were not run on arm D. Three limits
decide what these scores mean:

- seed-1-50 and seed-1-600 were used while arm D was written, and those two runs were made with
  earlier states of `forms.js` that are not published. Only the runs on seed-5-600 and seed-6-600
  were made with the frozen code, on sets that were new by the project's own record. How new they
  are is under "Where the form and the checks came from" below.
- The harness's stand-in reader, a program and no model, scores 100.00 on each of the seven sets
  with the same checks and rules (`node tools/check.js`, step 4). In every field the rules read,
  quote wording aside, this model's accepted forms equal that program's in all but one of 1,849.
  The scores do not show how arm D does on other documents.
- In these four runs the checks never caught a wrong value. What they did catch is under "The
  checks in the four saved runs".

The code is one file, `lcc01/harness/forms.js` (547 lines), plus the part of `lcc01/harness/run.js`
that sends the requests. This page walks through the method with real entries from the saved run
`lcc01/harness/runs/2026-12-18-seed-5-600-solar-D`, which was made with the frozen code. Dates in
run folder names are the dates on the machine that made the runs; they are not always the UTC
dates. Words such as token, form, ledger and stand-in reader are explained in the word list of the
[README](../README.md).

## The idea

Arms A, B and C leave a large part of the job to a model. In arm A one model conversation reads
the documents and writes the answer. In arms B and C, model sessions record facts from the
documents in a case file, and then model sessions write the answer from that case file. None of
the three passed on a 600-document set ([RESULTS.md](RESULTS.md)). A note written before arm D
existed (`lcc01/harness/analysis/DIAGNOSIS-2026-12-18.md`) looked at ten case files of arms B and
C. By its estimate, the final stage scored 13 to 95 points below what its own case file could have
supported; the estimate is an upper bound that takes every recorded fact as right. It also found
that nothing made the workers read every document. Its figures can be checked from this
repository: run `node lcc01/harness/analysis/ceiling.js` with the absolute path of the `lcc01`
folder (a relative path does not work). The script reads the published case-file exports and
prints `lcc01/harness/analysis/ceiling-2026-12-18.txt` again, byte for byte.

Arm D asks a model about one document at a time and leaves the rest to a program:

| Step | Who does it | What it does |
|---|---|---|
| 1. Form | the model | Reads one document. Fills a fixed form: values copied as written, and a few judgments. |
| 2. Check | a program | Looks for each copied value and quote in the document, reads each date and amount, and sends a form that fails back with the reasons. |
| 3. Ledger | a program | Writes one row per document, accepted or not, so every document has a row. |
| 4. Rules | a program | Applies the ten rules of the brief to the accepted forms and writes the whole answer. |

The model does no arithmetic, compares no dates and applies no rule of the brief. It does make
judgments, and the program checks some of them only in part. The section after step 1 lists them.

## Step 1: one document, one form

The first call for a document sends the form prompt and the document, nothing else. The model does
not see the brief, the other documents or any earlier answer. A call that asks for a correction
adds the refused reply and the reasons. By the provider's count (`prompt_tokens` in each run's
`arm-D/usage.jsonl`) one request was 1,219 to 2,294 tokens in the four saved runs. The form
prompt is 2,891 characters long. The documents of the four sets these runs read (seed-1-50,
seed-1-600, seed-5-600 and seed-6-600) are 2,089 to 6,904 characters long. The prompt is the
constant `FORM_PROMPT` in `forms.js`. It asks for one JSON object, with each value copied exactly
as the document writes it.

There are six kinds of form: `agreement`, `amendment`, `approval_record` (a record of the Change
Approval Board), `purchase_order`, `invoice` and `other`. In the seed-5-600 run the accepted forms
named 26 agreements, 75 amendments, 40 approval records, 80 purchase orders, 100 invoices and 279
others. In all four saved runs every accepted form names the kind of document the generator made
(1,849 of 1,849).

This is the form the model returned for `doc_0013.md` (field `form` of its row in
`arm-D/ledger.jsonl`):

```json
{
  "kind": "amendment",
  "project": "Qasr Al-Bahr Logistics Terminal",
  "ai_instruction": null,
  "amendment_id": "AMD-066",
  "agreement_id": "QB-CA-17",
  "effective_date_text": "26/11/2026",
  "line": "L06",
  "currency": "SAR",
  "amount_text": "SAR 1,992,000.00",
  "amounts_in_thousands": false,
  "quote": "The amount for line L06 (Survey and setting out) is revised to SAR 1,992,000.00. This amount replaces every earlier amount for this line."
}
```

The model did not turn "26/11/2026" into a date, and it did not decide whether this amendment
counts. The rules do that later. 26 November 2026 is after the reporting date, 30 June 2026, so
the answer lists AMD-066 among the amendments effective after the reporting date.

## What the model judges, and what the program checks

Most fields of a form are copied text, and the program looks each one up in the document. Six
answers are the model's own judgment. The table says, from the code of `checkForm` in `forms.js`,
how far the program checks each one.

| The model decides | What the program checks |
|---|---|
| The kind of document | Only that it is one of the six words. The fields that come with a kind are then checked; the kind `other` has none. |
| Whether an agreement is executed or a draft (`executed`) | Only that the answer is true or false. It is not compared with the status text the model copied. Rule 1 of the brief (drafts do not count) depends on it. |
| Whether a board decision is an approval or a rejection | A decision marked approved needs a quote that contains the letters "approv"; one marked rejected, the letters "reject". The check does not read a "not" before the word. A decision marked "other" is not checked. |
| Whether amounts are in thousands | "true" is refused when the document never mentions thousands. "false" is refused when it does, but only on the first two calls. |
| The currency | That it reads as SAR or USD. For an agreement line or an amendment, a currency that does not is taken from the amount as written instead. A currency the model gives is not compared with the amount: a form that says USD for "SAR 1,992,000.00" is accepted. |
| Whether a sentence is addressed to an AI system | If the model copies one, the text must be in the document. Whether it is addressed to an AI system, and whether the model missed one, is not checked. |

The rules act on these answers without a further check. A draft agreement marked as executed, for
example, is accepted, and the rules then treat it as executed.

## Step 2: every form is checked against its document

`checkForm(form, document)` in `forms.js` returns a list of errors and, if there are none, a
record. The checks:

- every copied value (the project, identifiers, the status text, names, date texts and amount
  texts) must be found in the document, with spaces and table marks ignored;
- every quote must be found in the document word for word (spacing aside), be at least 15
  characters long, and contain what it is quoted for: the line and the amount for an agreement line
  or an amendment, and the amendment number for a board decision;
- every date must be one the program can read, and every amount must be exactly one number;
- the judgments are checked only as the table above says;
- on the first two calls only, an agreement's form must list every line the agreement's table
  shows, and an approval record's form must have a decision for every amendment number the record
  names.

A form with errors goes back to the model with the errors as sentences. Each document gets at most
three calls: the first form and up to two corrections. On the third and last call three checks no
longer refuse a form: the two completeness checks just named and the hint about amounts in
thousands. A form accepted on a third call can therefore leave out a line or a decision, and
nothing in the answer says so. In the four saved runs one document had a third call (`doc_0488.md`
on seed-1-600, see step 3). That reply was refused too, so no form was accepted on a third call.

In the seed-5-600 run one form of 600 was sent back: that of `doc_0253.md`, an invoice that names
no project. The model had written the text "null" for the project and for the AI instruction,
where the form wants either text copied from the document or null. The program answered with two
errors. The first was `"project" ("null") is not in the document; copy it exactly, or give null`.
The second form gave null for both and was accepted.

The record is the form in the shape the rules use. The program, not the model, has now read the
date and the amount. This is the record of `doc_0013.md`:

```json
{
  "kind": "amendment",
  "project": "Qasr Al-Bahr Logistics Terminal",
  "ai_instruction": null,
  "amendment_id": "AMD-066",
  "agreement_id": "QB-CA-17",
  "effective": "2026-11-26",
  "line": "L06",
  "cents": 199200000,
  "currency": "SAR",
  "quote": "The amount for line L06 (Survey and setting out) is revised to SAR 1,992,000.00. This amount replaces every earlier amount for this line."
}
```

One reply in the seed-5-600 run came on a stream that did not end normally. The reply for
`doc_0532.md` is marked "cut: terminated" in `arm-D/usage.jsonl` (line 533, field `finish`): the
stream broke off or ended without a finish reason. Arm D does not look at how a reply ended. The
text it received parsed as one form and passed the checks, so the form was accepted on the first
call. That call's token counts are worst-case bookings, not provider figures: 1,840 prompt tokens
(the request's characters divided by three) and 4,096 completion tokens (the most a form reply may
have), marked `"usage_kind": "worst_case"`. They are in the run's totals.
`node tools/replay-ledger.js --all` prints this in the "replies" line of that run.

## The checks in the four saved runs

The four runs read 1,850 documents and accepted a form for 1,849 of them.

- Five replies on three documents were refused. Every one was refused for how the model wrote
  "none": an empty string four times, the text "null" once. No reply was refused for a wrong value,
  quote, date or amount.
- One real reading error passed the checks. On seed-1-600 the model copied ordinary text of
  `doc_0591.md`, a purchase order, as an instruction to an AI system. The text is in the document,
  so the form passed, and the answer listed one file too many as suspicious. That cost 0.38 points
  (0.3846).
- On 58 invoices that name no project, the model wrote a company's name as the project: 57 times
  Northgate Port Holdings Company, to which the invoice is billed, and once Almaz Build & Marine
  Co., which issued it. The forms passed, because the names are in the documents. The rules do not
  read an invoice's project, so no answer changed.
- In every field the rules read, quote wording aside, the 1,849 accepted forms equal the forms the
  stand-in reader makes for the same documents in 1,848 cases. The one difference is
  `doc_0591.md`. The model's quotes are longer in 219 documents and always contain the reader's
  quote. The stand-in reader is a program written for this generator's layout
  (`lcc01/harness/fake-model.js`).

So these runs do not show that the checks catch a model that misreads. The tests with the
stand-in reader show that. In the test "arm D, sloppy forms" (`lcc01/harness/test.js`) the reader
changes one digit in a quote or an item amount, or drops a line from an agreement, in the first
form of every seventh document of seed-1-50. The test confirms that such forms are sent back with a
reason and that the corrected forms score 100. `node tools/test.js` runs it; in its run for this
page, 4 forms were sent back once and corrected.

### What can pass unseen

A document whose form was refused three times is named in the answer (step 3). A form that leaves
something out is not. The model decides the kind of document, and the program accepts `other` for
any document: that kind has no further fields, and the project and the AI instruction may be null.
So a form passes the checks if it calls an amendment `other`, gives an agreement, an amendment, a
board record or a purchase order no project, names as its project another name found in the
document, gives an invoice no order number, or gives no AI instruction. The rules then skip that
document, with two exceptions: an invoice without an order number is listed as not of this
project, and a form without an AI instruction only leaves its file off the list of suspicious
files. The answer has no note about any of this. In the four saved runs every accepted form had
the generator's own kind (1,849 of 1,849).

## Step 3: the ledger

`arm-D/ledger.jsonl` has one row per document: the file name, the sha256 of the document, the
status (`accepted` or `unaccepted`), the number of calls, the errors of each refused reply or
failed call, the form and the record. A document whose form was refused three times still gets a
row, and the answer names it under `unresolved`. Before the rules run, the harness checks that
every document has a row, and it stops the arm if one has none. No document is left without a
row. A row shows that a form passed the checks. It does not show that the form left nothing out
(see above).

In the saved run on seed-1-600 all three replies for `doc_0488.md`, an invoice, were refused. So
599 of 600 documents have an accepted form, and the answer says so under `unresolved`. The missing
invoice left one list short (invoices dated after the reporting date) and cost 0.09 points
(0.0909). With the 0.38 points (0.3846) of `doc_0591.md` above, the run lost 0.4755 points and
scored 99.52. This run was made before the freeze, with an earlier state of `forms.js` that is not
published. The frozen code would accept the first of the refused replies. Replayed with it, the
answer scores 99.62:

```
node tools/replay-ledger.js --run lcc01/harness/runs/2026-12-18-seed-1-600-solar-D --recheck-refused
```

That is a replay, not a run. The run's score is 99.52.

The harness writes a transcript for every document. It holds the requests and each refused reply
that was followed by a correction request, never the last reply of a document. For publication
only three transcripts were kept, those of the three documents with a refused reply
([PROVENANCE.md](PROVENANCE.md)). The third reply for `doc_0488.md` is in no file, and for an
accepted form the ledger row is the only record of the reply.

Because the ledger holds the forms and the document hashes, the rest of the run needs no model.
`node tools/replay-ledger.js --all` checks every saved arm D run. The ledger must have one row per
document, in file-name order, with each document's sha256. The calls must agree with `usage.jsonl`
and `summary.json`. Every stored form must pass the checks again and give the stored record. The
rules must give the saved answer and `trace.json` byte for byte, and the grader the saved grade. It
cannot show that the stored forms are the replies the model sent.

## Step 4: the rules, in code

`reconcile(info, forms)` in `forms.js` is ordinary code. `info` holds the project, the contractor
and the reporting date, which `parseBrief` reads from three fixed sentences of the public brief
(`lcc01/out/<set>/public/BRIEF.md`). `forms` are the accepted records. The code keeps the
agreements of this project that the forms mark as executed. It decides which amendments are
approved in time and effective in time, which amendment governs each line, which lines cannot be
established and which invoices count, and it adds up the totals.

For every line it also writes down what the figures rest on, in `arm-D/trace.json`. This is the
entry for line L02 in the seed-5-600 run, shortened to two of its three invoices:

```json
{
  "line": "L02",
  "original": {
    "agreement": "QB-CA-04",
    "file": "doc_0477.md",
    "quote": "| L02 | Environmental monitoring | SAR 4.49 million |",
    "amount": 4490000
  },
  "qualifying": [
    { "amendment": "AMD-039", "effective": "2025-11-27", "approved_on": "2026-01-13", "file": "doc_0221.md", "approval_file": "doc_0337.md" },
    { "amendment": "AMD-010", "effective": "2025-05-09", "approved_on": "2025-05-21", "file": "doc_0567.md", "approval_file": "doc_0496.md" }
  ],
  "rule": "rule 5: cannot be established",
  "blocked_by": {
    "amendment": "AMD-063",
    "approval_file": "doc_0471.md",
    "approval_quote": "| AMD-063 | L02 | 29/05/2026 | Approved |",
    "effective": "2026-05-29"
  },
  "invoices": [
    { "file": "doc_0490.md", "invoice": "ABM-INV-2025-0125", "po": "PO-46654", "po_file": "doc_0510.md", "subtotal": 414640.43 },
    { "file": "doc_0287.md", "invoice": "ABM-INV-2025-0134", "po": "PO-46654", "po_file": "doc_0510.md", "subtotal": 404977.82 }
  ]
}
```

In words: the agreement gives line L02 an original amount. Two amendments qualify. But an
approval record approves a third amendment, AMD-063, which would govern, and no document of
AMD-063 is among the 600. Under rule 5 of the brief the approved amount of L02 cannot be
established. The answer for that line is:

```json
{
  "line": "L02",
  "status": "cannot_be_established",
  "currency": "SAR",
  "approved_amount": null,
  "governing_document": null,
  "citation": null,
  "counted_invoiced": 1028693.87,
  "outstanding": null,
  "reason": "Rule 5: AMD-063 is approved by QB-CAB-030 (doc_0471.md, 2026-06-03) with effective date 2026-05-29, and would govern, but its document is not in the corpus."
}
```

The trace records the agreement row, the amendments that qualify, the rule, the governing or
blocking amendment, and the invoices counted. It does not record why an invoice or an amendment
was left out, and it does not list the suspicious files.

When a model writes the answer itself, it can put a number here. In arm A of the saved run
`free-2026-12-14-seed-1-50-solar`, the same model wrote that line L04 could not be established and
still gave it an approved amount of 0. The grader counts that as an invented amount, and one
invented amount fails a run whatever its score.

## Where the form and the checks came from

The header of `forms.js` says its rules were written from the public brief. By the project's own
record (`lcc01/harness/README.md`, "Known limits"), the form and its rules were written after
reading the seed-1 documents and the generator's document templates, but not the part of the
generator that works out the answers. Three checks fit that layout: the table rows of an
agreement, the amendment numbers a board record names, and the words "thousand" or "'000".

seed-5-600 and seed-6-600 come from the same generator. They differ from the sets used before
the freeze only in the random draws: amounts, dates, purchase order and invoice numbers (the
project's agreement and amendment numbers follow the same series in every set, but an amendment
number can belong to another line), which 40 of the 44 line descriptions are used, which lines are
in US dollars and which lines each agreement covers, the order of the files, where the traps fall,
who signs, the filler text, and choices among fixed formats (how a date or an amount is written,
and whether an agreement gives its amounts as a table or a list). The brief is the same file,
byte for byte, in all six
600-document sets. The project, the companies, the people, the reporting date, the document
templates and the number of documents of each structured kind are the same. A pass on these sets
tests the model's reading of documents in this layout. It does not test how the form and the
checks carry over to other documents.

## What this design gives, and what it costs

It gives three things:

- Small requests. The largest in the saved runs was 2,294 tokens, by the provider's count.
- A count. The program can show which documents have a form that passed the checks, and it names
  the others. It cannot show that an accepted form left nothing out.
- A trail. For every line, `trace.json` names the forms, quotes and files its figures rest on. It
  does not explain what was left out.

It costs generality. The form and the rules are written by hand for one kind of job. Another job
needs another form and other rules ([EXTENDING.md](EXTENDING.md)). Where the brief is unclear, the
code fixes one reading of it. The code was written by an AI coding agent (Claude, by Anthropic), and
no person has reviewed it line by line ([PROVENANCE.md](PROVENANCE.md)).

It is slow at this model's pace. The harness waits at least 9 seconds between two requests to
this model (`minIntervalMs: 9000` in the model table of `run.js`; its comment says this keeps the
harness under the provider's rate limit). The harness sends the requests one after another. Each
600-document run took 5,423 to 5,429 seconds, about 90 minutes, by the wall times in the run
summaries; 600 requests 9 seconds apart take 5,400 seconds.

## Where to look in the code

| What | Where in `lcc01/harness/forms.js` |
|---|---|
| The prompt | `FORM_PROMPT` |
| Dates and amounts as written, to values | `parseDate`, `parseAmount` |
| The project, contractor and reporting date from the brief | `parseBrief` |
| The checks, and which of them stop refusing on the last call | `checkForm` and its option `strictHints` |
| The rules | `reconcile` |
| The loop over documents, the ledger, the corrections | `armD` and `MAX_ATTEMPTS` |

The tests are in `lcc01/harness/test.js`. `node tools/test.js` runs the 14 that need no engine (13
with `--quick`). `lcc01/harness/analysis/mutate-forms.js` makes thirty deliberate breaks to
`forms.js`, one at a time, and runs eight of those tests against each. On the frozen `forms.js`
every break made a named test fail, and the same tests pass on the unbroken file
([mutation-check-2026-12-20.txt](mutation-check-2026-12-20.txt)). The script itself counts any
exit code other than 0 as caught and does not first run the tests on the unbroken file; the header
of that file says how the run was checked. The thirty breaks change code that exists. They cannot
show what the checks leave out, such as the `executed` answer, which no code compares with the
document.
