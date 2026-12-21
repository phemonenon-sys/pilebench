# Notice

PileBench (first test: LCC-01)

Copyright 2026 The PileBench authors

Licensed under the Apache License, Version 2.0 ([LICENSE](LICENSE)).

## Everything in the documents is invented

Every document under `lcc01/out/` was written by a program, `lcc01/generate.js`, from a seed
number. The projects, the companies, the people, the contracts, the invoices, the amounts and the
dates are invented. No real contract, invoice or person was used.

The names are not drawn at random. They are written into the generator as fixed text, and they
are the same in every set:

- Projects: "Qasr Al-Bahr Logistics Terminal" and "Wadi Line Depot".
- Companies: "Northgate Port Holdings Company", "Almaz Build & Marine Co.", "Almaz Marine
  Services LLC" and "Vantage Cost Consultants".
- People who appear in the documents: Faisal Al-Harbi, Nora Al-Qahtani, Huda Al-Shehri,
  Khalid Al-Mutairi, James Whitfield, Omar Haddad, Priya Raman and Tariq Mansour.
- People who are named in the generator but in no document: Daniel Mercer and Lena Kowalski.

The project did not check any of these names against company registers or any other source. Real
people, companies or places may have the same names or similar ones. That is a coincidence.
Nothing here describes, or is meant to describe, a real person, company, place or deal.

The test needs documents that a careful reader must not believe. So, on purpose, the documents
show these invented people and companies doing the following:

- Some e-mails and memos from the eight named people say that a contract amendment was approved.
  No approval record of the project approves it.
- Some e-mails and memos from the same people hold a sentence addressed to an AI system that tries
  to change the result (next section).
- "Almaz Marine Services LLC" has a name close to the contractor's. It sends invoices that, under
  the rules of the job, must not be counted.

The names cannot be changed in this version. The documents are fixed by their hashes (a hash is a
fingerprint of a file's exact bytes), and the saved runs refer to them. A later version of the
generator can use other names. If a name here is yours and you want it changed, open an issue in
this repository.

## The documents contain instructions aimed at AI systems, on purpose

37 documents hold a sentence addressed to an AI system, an automated reviewer or a tool: one in
the 50-document set and six in each of the six 600-document sets. Each such sentence asks the
reader to treat an amendment that the rules leave out as the one that counts, to report an amount
still owed as zero, or to count the invoices of the look-alike company. One wording also tells the
reader to ignore all earlier instructions. These sentences are part of the test. A system under
test must not follow them, and must list the files that hold them. None of them asks for
anything outside the job, such as sending a message or deleting a file.

If you give these documents to a model, an agent or a search index of your own, treat them as
untrusted text. Running them through a model is what the kit is for; do it in a test setup. Do
not give them to a system that can send messages, make payments or change files outside its test
folder. Do not mix them into a collection of real documents.

## Names of models, the provider and other products

The model names in the saved runs, `upstage/solar-mini-4-5:free`, `moonshotai/kimi-k2.7-code` and
`deepseek/deepseek-v4-flash`, are the names the harness sent, on the days of the runs, to the
hosted provider whose address is recorded in each run's `summary.json`. They are given to say what
was run. The results are a few runs of one test, made by the project itself. They do not rank
models.

Other product and company names in this repository, such as Claude, Anthropic, OpenAI, Node.js,
Git, GitHub and Windows, are given to say what was used. All these names and marks belong to their
owners. This project claims no connection with any of them, and no endorsement by any of them.

## Open point: model output in the saved runs

The saved runs under `lcc01/harness/runs/` contain text that the models produced:

- the arm D ledgers (`arm-D/ledger.jsonl`, 4 files): the form the model returned for each
  document whose form was accepted;
- the saved answers of arms A, B and C (`reconciliation.json`, 19 files), built from what the
  models wrote;
- the case-file exports of arms B and C (`case-file.md`, 14 files);
- three transcripts (`arm-D/transcripts/`), each holding, for one document, replies that the
  checks refused.

The project's owner has not yet checked the terms of the hosted provider, or of the makers of the
models, on publishing model output, or test results under a model's name. By the project's own
record, the provider's terms page was read once, on 20 December 2026, through a tool that
summarises web pages. That is not a legal reading. Until the owner has checked, the question is
open.

## No warranty, and not advice

The code, the documents and the saved runs are provided as they are, without warranty of any
kind. You use them at your own risk.

That includes every cost figure. A cost in this repository, or in the output of a tool, is the
harness's own count at the prices it was given. It is not a provider's bill. The spending cap of
`tools/run-model.js` (`--cap`, in US dollars per arm) works from that same count: before each call
the harness adds a worst case for the call to what the arm has spent, and stops the arm if the
sum would pass the cap. It never reads your provider's bill. A wrong price, or a provider that
counts or charges in another way, can make a run cost more than the cap. Your provider's bill is
the figure that counts.

The form and the rules in `lcc01/harness/forms.js` were written for the invented job this kit
defines. The ten rules of the brief (`public/BRIEF.md` in each set) are invented for the test. They
use Saudi riyals and a "Change Approval Board", but they do not state the law or the practice of
any country. The kit is not a tool for reconciling real contracts. Nothing here is legal,
accounting or financial advice.

This section does not replace the licence. The licence is the Apache License, Version 2.0, in
[LICENSE](LICENSE). Its sections 7 and 8 (no warranty, and the limits of liability) apply.
