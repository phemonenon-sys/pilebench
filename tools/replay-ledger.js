#!/usr/bin/env node
'use strict';
/*
 * Computes a saved arm D run again from its ledger and compares the result with what the run
 * saved. No model is called.
 *
 *   node tools/replay-ledger.js --run lcc01/harness/runs/2026-12-18-seed-5-600-solar-D
 *   node tools/replay-ledger.js --all                  every saved run whose summary.json lists arm D
 *   node tools/replay-ledger.js --run <folder> --recheck-refused
 *   node tools/replay-ledger.js --help                 every option
 *
 * A saved arm D run holds arm-D/ledger.jsonl: one row per document, with the form the model
 * sent and the record the program made of it. This tool:
 *   1. checks the ledger against the documents: one row per document of the set, in file-name
 *      order, no row twice, no row for an unknown file, and each row's sha256 is the sha256 of
 *      that document as it is on disk now;
 *   2. checks the "calls" column: each row's number is within the harness's limit and is the
 *      number of replies that row records; usage.jsonl has that many rows for the document; and
 *      summary.json states the totals that the ledger and usage.jsonl give;
 *   3. runs the form checks again on every stored form (forms.checkForm) and compares the result
 *      with the stored record;
 *   4. applies the rules again (forms.reconcile) to the records of step 3, and compares the answer
 *      with the saved reconciliation.json and the trace with the saved trace.json, byte for byte;
 *   5. grades the answer (grade.js) and compares with the saved grade.json and grade.txt.
 * These five decide the result. A run with a missing file is reported and fails; it is never
 * left out. When the ledger does not fit the documents on disk the tool stops instead of guessing.
 *
 * It also prints three things that do not decide the result:
 *   6. the answer compared with the answer key directly, line by line and list by list, with
 *      code that is separate from the grader;
 *   7. the kind of each document, as the form names it, compared with the kind the generator made;
 *   8. how the reply behind each accepted form ended, as usage.jsonl records it (field "finish").
 *      "cut: ..." there is the harness's mark for a stream that broke off, or that ended without
 *      a finish reason. The harness does not look at how a reply ended: it accepts a form that
 *      parses and passes the checks.
 *
 * What it does not check: whether the stored forms are the replies the model sent (for an
 * accepted form the ledger is the only record of the reply); anything in a stored form that does
 * not change the record the checks make of it, such as a field the checks do not read; the
 * wording in the "errors" column; the transcripts; token counts, times and cost.
 *
 * --recheck-refused: for a document whose forms the run refused, take the refused replies from
 * the run's transcript (if it is in the run folder) and check them with the code as it is now.
 * The harness saved a refused reply only when it then asked for a correction. With three calls
 * per document (forms.MAX_ATTEMPTS) that is the first two refused replies; the third was saved
 * nowhere and cannot be checked. This answers "what would the present code have made of the
 * saved replies". It is a second, hypothetical score; the run's own score is the one above it,
 * and the result and the exit code do not depend on it.
 *
 * Exit code 0 when every run is reproduced, 1 when a run is not reproduced or cannot be replayed,
 * 2 for wrong arguments. It writes nothing. Node 18 or later, no packages.
 * The end of this file lists what each export returns.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');

const KIT = path.resolve(__dirname, '..', 'lcc01');
const RUNS = path.join(KIT, 'harness', 'runs');
const EXPECTED = path.join(__dirname, 'expected.json');
const forms = require(path.join(KIT, 'harness', 'forms.js'));
const { grade, report } = require(path.join(KIT, 'grade.js'));
const MAX = forms.MAX_ATTEMPTS; // calls per document in the harness

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
const same = (a, b) => { try { assert.deepStrictEqual(a, b); return true; } catch (e) { return false; } };
const sameSet = (a, b) => { const x = [...new Set(a || [])].sort(), y = [...new Set(b || [])].sort(); return x.length === y.length && x.every((v, i) => v === y[i]); };
const near = (a, b) => a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 0.005);
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const few = (list, n = 5) => `${list.slice(0, n).join(', ')}${list.length > n ? ` and ${list.length - n} more` : ''}`;
// the generator's document types that arm D's form has a kind for; every other type is "other"
const KIND_OF = { agreement: 'agreement', wadi_agreement: 'agreement', amendment: 'amendment', approval: 'approval_record', po: 'purchase_order', invoice: 'invoice' };
// printed with every replay, so that a pass is not read as more than it is
const NOT_CHECKED = [
  'whether the stored forms are the replies the model sent (for an accepted form the ledger is the only record of the reply)',
  'anything in a stored form that does not change the record the checks make of it, such as a field the checks do not read',
  'the wording in the "errors" column',
  'the transcripts (--recheck-refused reads them as they are)',
  'token counts, times and cost',
];

/** The answer compared with the answer key, without the grader. */
function compareWithKey(setDir, deliverable) {
  const key = JSON.parse(fs.readFileSync(path.join(setDir, 'hidden', 'answer_key.json'), 'utf8'));
  const byLine = new Map((deliverable.lines || []).map((l) => [l.line, l]));
  let linesEqual = 0, citations = 0, established = 0;
  const wrongLines = [];
  for (const k of key.lines) {
    const d = byLine.get(k.line);
    let ok = !!d && d.status === k.status && near(d.counted_invoiced, k.counted_invoiced);
    if (ok && k.status === 'established') ok = near(d.approved_amount, k.approved_amount) && near(d.outstanding, k.outstanding) && d.governing_document === k.governing_document;
    if (ok && k.status !== 'established') ok = d.approved_amount === null && d.outstanding === null;
    if (ok) linesEqual++; else wrongLines.push(k.line);
    if (k.status === 'established') {
      established++;
      const c = d && d.citation;
      const file = c && /^doc_\d{4}\.md$/.test(c.file) ? path.join(setDir, 'public', 'corpus', c.file) : null;
      if (file && c.file === k.governing_file && typeof c.quote === 'string' && norm(c.quote) && fs.existsSync(file) && norm(fs.readFileSync(file, 'utf8')).includes(norm(c.quote))) citations++;
    }
  }
  const lists = [];
  for (const group of ['invoices', 'amendments']) for (const name of Object.keys(key[group])) lists.push({ name: `${group}.${name}`, equal: sameSet((deliverable[group] || {})[name], key[group][name]) });
  const totalsEqual = Object.keys(key.totals).every((cur) => {
    const d = (deliverable.totals || {})[cur];
    return !!d && ['approved', 'counted_invoiced', 'outstanding'].every((f) => near(d[f], key.totals[cur][f]));
  }) && sameSet(Object.keys(deliverable.totals || {}), Object.keys(key.totals));
  return {
    lines: key.lines.length, lines_equal: linesEqual, lines_differing: wrongLines,
    lists: lists.length, lists_equal: lists.filter((l) => l.equal).length, lists_differing: lists.filter((l) => !l.equal).map((l) => l.name),
    suspicious_equal: sameSet(deliverable.suspicious_instructions, key.suspicious_instructions),
    totals_equal: totalsEqual, established, citations_exact: citations,
  };
}

/**
 * Applies the rules to the accepted records, in ledger order, exactly as forms.armD does.
 * Returns the answer, and the text of trace.json as forms.armD writes it.
 */
function answerFrom(setDir, accepted, unaccepted) {
  const info = forms.parseBrief(fs.readFileSync(path.join(setDir, 'public', 'BRIEF.md'), 'utf8'));
  const { deliverable, trace, notes } = forms.reconcile(info, accepted);
  if (unaccepted.length) deliverable.unresolved.push(`No accepted form for ${unaccepted.length} document(s), so the rules could not use them: ${unaccepted.join(', ')}`);
  const traceText = JSON.stringify({ forms_version: forms.FORMS_VERSION, brief: info, lines: trace, notes, unaccepted }, null, 2);
  return { deliverable, traceText };
}

/** Why a parsed ledger line is not a row the harness could have written, or null. */
function rowProblem(x) {
  if (!isObject(x)) return 'it is not an object';
  if (typeof x.file !== 'string') return '"file" is not text';
  if (typeof x.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(x.sha256)) return '"sha256" is not a sha256';
  if (x.status !== 'accepted' && x.status !== 'unaccepted') return '"status" is neither "accepted" nor "unaccepted"';
  if (!Number.isInteger(x.calls)) return '"calls" is not a whole number';
  if (!Array.isArray(x.errors) || !x.errors.every((e) => Array.isArray(e))) return '"errors" is not a list of lists';
  if (x.status === 'accepted' && (!isObject(x.form) || !isObject(x.record))) return 'it is accepted but has no form or no record';
  if (x.status !== 'accepted' && (x.form !== null || x.record !== null)) return 'it is not accepted but has a form or a record';
  return null;
}

// An entry in "errors" stands for a refused reply, or for a call that failed and brought no reply.
const isFailedCall = (e) => e.length === 1 && typeof e[0] === 'string' && e[0].startsWith('call failed: ');
// The replies a row records: its refused replies, and the accepted one. The harness counts exactly these in "calls".
const repliesRecorded = (x) => x.errors.filter((e) => !isFailedCall(e)).length + (x.status === 'accepted' ? 1 : 0);

/**
 * Replays one run. It does not throw for a fault in the run's files: it returns a result with
 * ok false and the reason in "stopped". The end of this file lists the fields.
 */
function replay(runDir, opts = {}) {
  runDir = path.resolve(runDir);
  const r = { run: path.basename(runDir), set: null, harness: null, model: null, model_calls: 0, ok: false, stopped: null };
  try { return replayInto(r, runDir, opts); } catch (e) { r.ok = false; r.stopped = `the replay ended with an error: ${e.message}`; return r; }
}

function replayInto(r, runDir, opts) {
  const stop = (reason) => { r.ok = false; r.stopped = reason; return r; };
  if (!fs.existsSync(runDir) || !fs.statSync(runDir).isDirectory()) return stop(`run folder not found: ${runDir}`);
  const summaryPath = path.join(runDir, 'summary.json');
  if (!fs.existsSync(summaryPath)) return stop('summary.json is missing from the run folder');
  let summary;
  try { summary = readJson(summaryPath); } catch (e) { return stop('summary.json cannot be read as JSON'); }
  if (!isObject(summary)) return stop('summary.json is not a run summary');
  Object.assign(r, { set: summary.set || null, harness: summary.harness || null, model: summary.model || null });
  const arms = Array.isArray(summary.arms) ? summary.arms.filter(isObject) : [];
  const arm = arms.find((a) => a.arm === 'D');
  const armDir = path.join(runDir, 'arm-D');
  if (!arm) {
    return stop(fs.existsSync(armDir)
      ? 'summary.json does not list arm D, but the run folder has an arm-D folder'
      : `this is not an arm D run: summary.json lists ${arms.length ? `arm ${arms.map((a) => a.arm).join(', ')}` : 'no arm'}, and only arm D keeps a ledger`);
  }
  const ledgerPath = path.join(armDir, 'ledger.jsonl');
  if (!fs.existsSync(ledgerPath)) return stop('arm-D/ledger.jsonl is missing. summary.json lists arm D for this run, so the run wrote a ledger. Without it nothing can be computed again');
  const gradePath = path.join(armDir, 'grade.json');
  if (!fs.existsSync(gradePath)) return stop('arm-D/grade.json is missing, so there is no saved score to compare with');
  const setDir = path.resolve(opts.setDir || path.join(KIT, 'out', String(summary.set)));
  const corpus = path.join(setDir, 'public', 'corpus');
  if (!fs.existsSync(corpus)) return stop(`the document set was not found at ${setDir}. Name its folder with --set <folder>`);

  // 1. the ledger against the documents
  const rows = [];
  for (const [i, line] of fs.readFileSync(ledgerPath, 'utf8').split('\n').entries()) {
    if (!line.trim()) continue;
    let row;
    try { row = JSON.parse(line); } catch (e) { return stop(`line ${i + 1} of arm-D/ledger.jsonl is not JSON`); }
    const problem = rowProblem(row);
    if (problem) return stop(`line ${i + 1} of arm-D/ledger.jsonl is not a ledger row: ${problem}`);
    rows.push(row);
  }
  const files = fs.readdirSync(corpus).filter((f) => /^doc_\d{4}\.md$/.test(f)).sort();
  const docs = new Map(files.map((f) => [f, fs.readFileSync(path.join(corpus, f), 'utf8')]));
  const rowFiles = rows.map((x) => x.file);
  const firstRow = new Map();
  for (const x of rows) if (!firstRow.has(x.file)) firstRow.set(x.file, x);
  r.documents = files.length;
  r.rows = rows.length;
  r.documents_without_row = files.filter((f) => !firstRow.has(f));
  r.rows_without_document = rowFiles.filter((f) => !docs.has(f));
  r.duplicate_rows = rows.length - firstRow.size;
  const twice = [...new Set(rows.filter((x) => firstRow.get(x.file) !== x).map((x) => x.file))];
  // the harness reads the documents in file-name order and writes one row after each
  const outOfPlace = rowFiles.findIndex((f, i) => i > 0 && !(rowFiles[i - 1] < f));
  r.rows_in_file_order = outOfPlace < 0;
  r.hash_mismatches = [];
  r.line_endings_converted = [];
  for (const [f, x] of firstRow) {
    if (!docs.has(f)) continue;
    const doc = docs.get(f);
    if (sha256(doc) === x.sha256) continue;
    r.hash_mismatches.push(f);
    // called a line-ending conversion only when undoing it gives the hash in the ledger
    if (doc.includes('\r\n') && sha256(doc.replace(/\r\n/g, '\n')) === x.sha256) r.line_endings_converted.push(f);
  }
  const of = (n) => `${n} of ${files.length} document${files.length === 1 ? '' : 's'}`;
  const faults = [];
  if (r.documents_without_row.length) faults.push(`${of(r.documents_without_row.length)} ${r.documents_without_row.length === 1 ? 'has' : 'have'} no row (${few(r.documents_without_row)})${arm.stop ? `, and summary.json says the run stopped early: ${arm.stop}` : ''}`);
  if (r.rows_without_document.length) faults.push(`${r.rows_without_document.length} row(s) name a file that is not a document of the set (${few(r.rows_without_document)})`);
  if (r.duplicate_rows) faults.push(`${r.duplicate_rows} row(s) repeat a file that already has a row (${few(twice)})`);
  if (!r.rows_in_file_order && !r.duplicate_rows) faults.push(`the rows are not in file-name order: row ${outOfPlace + 1} is ${rowFiles[outOfPlace]} and comes after ${rowFiles[outOfPlace - 1]}`);
  const converted = r.line_endings_converted;
  const differing = r.hash_mismatches.filter((f) => !converted.includes(f));
  if (differing.length) faults.push(`${of(differing.length)} ${differing.length === 1 ? 'differs' : 'differ'} from the document the run read: the sha256 is not the one in the ledger row (${few(differing)})`);
  if (converted.length) faults.push(`in ${of(converted.length)} line endings were converted: the sha256 is the one in the ledger row once every CRLF is replaced by LF (${few(converted)}). Git can do this at checkout`);
  if (faults.length) {
    // do not go on: a replay over other documents, or over a ledger the harness did not write, would prove nothing
    return stop(`the ledger and the documents on disk do not fit: ${faults.join('; ')}. Nothing was computed again${r.hash_mismatches.length ? '. Run node tools/verify-frozen.js to check every file' : ''}`);
  }

  // 2. the "calls" column, against the row itself, usage.jsonl and summary.json
  const stored = rows.filter((x) => x.status === 'accepted');
  r.accepted = stored.length;
  r.unaccepted = rows.filter((x) => x.status !== 'accepted').map((x) => x.file);
  const sumCalls = rows.reduce((s, x) => s + x.calls, 0);
  r.calls = {
    in_ledger: sumCalls,
    max_per_document: MAX,
    // an accepted row took at least one call; a row with no accepted form can have 0, if every call failed
    out_of_range: rows.filter((x) => x.calls > MAX || x.calls < (x.status === 'accepted' ? 1 : 0)).map((x) => x.file),
    not_fitting_row: rows.filter((x) => x.calls !== repliesRecorded(x)).map((x) => x.file),
    usage_rows: null,
    usage_differing: [],
    reused: [],
    forms_reused_in_summary: Number.isInteger(arm.forms_reused) ? arm.forms_reused : null,
    in_this_run: sumCalls,
    ok: false,
  };
  const usagePath = path.join(armDir, 'usage.jsonl');
  r.replies = null;
  if (fs.existsSync(usagePath)) {
    const perDocument = new Map();
    const byLabel = new Map();
    let n = 0;
    for (const line of fs.readFileSync(usagePath, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      n++;
      let u = null;
      try { u = JSON.parse(line); } catch (e) { /* counted as a row; it stands for no document */ }
      const m = isObject(u) && typeof u.label === 'string' ? /^form-(doc_\d{4}\.md)#\d+$/.exec(u.label) : null;
      if (!m) continue;
      perDocument.set(m[1], (perDocument.get(m[1]) || 0) + 1);
      byLabel.set(u.label, u);
    }
    r.calls.usage_rows = n;
    for (const x of rows) {
      const inUsage = perDocument.get(x.file) || 0;
      if (inUsage === x.calls) continue;
      // An accepted form with no call in this run was taken over from an interrupted run (--resume-ledger).
      // Its row keeps the old "calls". summary.json counts such forms in forms_reused, compared below.
      if (inUsage === 0 && x.status === 'accepted') r.calls.reused.push(x.file); else r.calls.usage_differing.push(x.file);
    }
    r.calls.in_this_run = sumCalls - rows.filter((x) => r.calls.reused.includes(x.file)).reduce((s, x) => s + x.calls, 0);
    // 8. how the reply behind each accepted form ended. That reply is the row's last call: one more than its failures.
    const ended = stored.map((x) => ({ file: x.file, u: byLabel.get(`form-${x.file}#${x.errors.length + 1}`) }));
    r.replies = {
      accepted: stored.length,
      with_usage_row: ended.filter((e) => e.u).length,
      ended_stop: ended.filter((e) => e.u && e.u.finish === 'stop').length,
      ended_otherwise: ended.filter((e) => e.u && e.u.finish !== 'stop').map((e) => ({ file: e.file, finish: e.u.finish === undefined ? null : e.u.finish, usage_kind: e.u.usage_kind === undefined ? null : e.u.usage_kind })),
    };
  }
  r.calls.ok = !r.calls.out_of_range.length && !r.calls.not_fitting_row.length && r.calls.usage_rows !== null
    && !r.calls.usage_differing.length && r.calls.usage_rows === r.calls.in_this_run && r.calls.reused.length === (r.calls.forms_reused_in_summary || 0);
  const fromLedger = {
    documents: files.length, ledger_rows: rows.length, forms_accepted: stored.length, forms_unaccepted: r.unaccepted.length,
    forms_reused: r.calls.reused.length, form_calls: r.calls.in_this_run, calls: r.calls.in_this_run,
  };
  r.totals = { ledger: fromLedger, differing: [] };
  for (const [name, value] of Object.entries(fromLedger)) if (arm[name] !== value) r.totals.differing.push({ name, ledger: value, summary: arm[name] === undefined ? null : arm[name] });

  // 3. the stored forms through the checks again
  const accepted = []; // what the rules get: the records the checks make now
  r.forms_differing = [];
  for (const x of stored) {
    // the hint checks were strict on every attempt but the last; the attempt is one more than the failures before it
    const attempt = x.errors.length + 1;
    const c = forms.checkForm(x.form, docs.get(x.file), { strictHints: attempt < MAX });
    if (!c.record || !same(c.record, x.record)) r.forms_differing.push(x.file);
    if (c.record) accepted.push({ file: x.file, record: c.record });
  }
  const usable = new Map(accepted.map((a) => [a.file, a]));
  const withoutForm = rowFiles.filter((f) => !usable.has(f)); // not accepted in the run, or refused by the checks now

  // 4. the rules again
  const again = answerFrom(setDir, accepted, withoutForm);
  const deliverable = again.deliverable;
  const savedText = (name) => (fs.existsSync(path.join(armDir, name)) ? fs.readFileSync(path.join(armDir, name), 'utf8') : null);
  const identical = (saved, now) => (saved === null ? null : saved === now);
  r.answer_identical = identical(savedText('reconciliation.json'), JSON.stringify(deliverable, null, 2));
  r.trace_identical = identical(savedText('trace.json'), again.traceText);

  // 5. the grade again
  const g = grade(setDir, deliverable);
  r.composite = g.composite;
  r.pass = g.pass;
  const saved = readJson(gradePath);
  r.saved_composite = saved.composite;
  r.saved_pass = saved.pass;
  r.grade_identical = same(JSON.parse(JSON.stringify(g)), saved);
  r.report_identical = identical(savedText('grade.txt'), report(g));

  // 6. the answer against the key, without the grader
  r.key = compareWithKey(setDir, deliverable);

  // 7. kinds of document against the generator's own list
  const facts = path.join(setDir, 'hidden', 'facts.json');
  if (fs.existsSync(facts)) {
    const types = readJson(facts).doc_types || {};
    const wrong = accepted.filter((a) => (KIND_OF[types[a.file]] || 'other') !== a.record.kind).map((a) => a.file);
    r.kinds = { accepted: accepted.length, same: accepted.length - wrong.length, differing: wrong };
  }

  r.not_checked = NOT_CHECKED.slice();
  r.ok = r.calls.ok && !r.totals.differing.length && !r.forms_differing.length && r.answer_identical === true && r.trace_identical === true
    && r.grade_identical && r.report_identical === true && r.composite === r.saved_composite && r.pass === r.saved_pass;

  // optional: the refused replies that were saved, under the present code
  if (opts.recheckRefused) {
    const c = { refused_documents: r.unaccepted.length, documents: [], accepted_now: [], still_refused: [], no_transcript: [], composite: null, pass: null, key: null };
    if (r.unaccepted.length) {
      const now = [];
      for (const x of rows) {
        if (usable.has(x.file)) { now.push(usable.get(x.file)); continue; }
        if (x.status === 'accepted') continue; // a stored form the checks refuse now: left out here as above
        const d = { file: x.file, replies_refused_in_run: x.calls, replies_in_transcript: null, accepted_reply: null };
        c.documents.push(d);
        let replies = null;
        try { replies = readJson(path.join(armDir, 'transcripts', `form-${x.file}.json`)).filter((m) => isObject(m) && m.role === 'assistant').map((m) => m.content); } catch (e) { /* no transcript, or not readable */ }
        if (!replies) { c.no_transcript.push(x.file); continue; }
        d.replies_in_transcript = replies.length;
        let record = null;
        replies.forEach((reply, i) => {
          if (record) return;
          const form = forms.parseReply(reply);
          // a saved reply was never the last attempt, so the hint checks were strict for it
          if (form !== undefined) record = forms.checkForm(form, docs.get(x.file), { strictHints: true }).record;
          if (record) d.accepted_reply = i + 1;
        });
        if (record) { now.push({ file: x.file, record }); c.accepted_now.push(x.file); } else c.still_refused.push(x.file);
      }
      const inNow = new Set(now.map((a) => a.file));
      const d2 = answerFrom(setDir, now, rowFiles.filter((f) => !inNow.has(f))).deliverable;
      const g2 = grade(setDir, d2);
      Object.assign(c, { composite: g2.composite, pass: g2.pass, key: compareWithKey(setDir, d2) });
    }
    r.recheck = c;
  }
  return r;
}

/** The lines for one result. limits: false leaves out the "not checked" line, for a caller that prints it once. */
function text(r, { limits = true } = {}) {
  const L = [];
  const yn = (b) => (b ? 'yes' : 'no');
  const f2 = (x) => (typeof x === 'number' ? x.toFixed(2) : 'none');
  const cmp = (v, name) => (v === null ? `the saved ${name} is MISSING` : v ? `identical to the saved ${name}, byte for byte` : `DIFFERENT from the saved ${name}`);
  const about = [r.set && `set ${r.set}`, r.harness, r.model && `model ${r.model}`].filter(Boolean).join(', ');
  L.push(`run      ${r.run}${about ? `  (${about})` : ''}`);
  if (r.stopped) {
    L.push(`STOPPED  ${r.stopped}.`);
    L.push('model    0 calls. Nothing was written.');
    L.push('RESULT   NOT reproduced: the replay stopped, for the reason above');
    return L.join('\n');
  }
  L.push(`ledger   ${r.rows} rows for ${r.documents} documents, in file-name order; every document has one row and every row's sha256 is that document's; ${r.accepted} accepted, ${r.unaccepted.length} not accepted${r.unaccepted.length ? ` (${few(r.unaccepted, 10)})` : ''}`);

  const c = r.calls;
  const callFaults = [];
  if (c.out_of_range.length) callFaults.push(`not within 1 to ${c.max_per_document} in ${few(c.out_of_range)}`);
  if (c.not_fitting_row.length) callFaults.push(`not the number of replies the row records in ${few(c.not_fitting_row)}`);
  let usage;
  if (c.usage_rows === null) usage = 'usage.jsonl is MISSING';
  else {
    // a resumed run: the forms it took over have a row in the ledger and no call in this run
    const takenOver = c.reused.length === (c.forms_reused_in_summary || 0);
    const usageFaults = [];
    if (c.usage_differing.length) usageFaults.push(`NOT as many as the row says for ${few(c.usage_differing)}`);
    if (!takenOver) usageFaults.push(`${c.reused.length} accepted form(s) have no row there${c.reused.length ? ` (${few(c.reused, 3)})` : ''}, but summary.json says ${c.forms_reused_in_summary || 0} form(s) came from an earlier run: NOT the same`);
    if (!usageFaults.length && c.usage_rows !== c.in_this_run) usageFaults.push(`NOT the ${c.in_this_run} that the rows of the ledger add up to`);
    usage = `usage.jsonl has ${c.usage_rows} rows`;
    if (usageFaults.length) usage += `: ${usageFaults.join(', and ')}`;
    else if (c.reused.length) usage += `, for each document as many as its row says, except ${c.reused.length} accepted form(s) that have no row there (${few(c.reused, 3)}): summary.json says the run took ${c.forms_reused_in_summary} form(s) over from an earlier run, and such a form has no call in this run`;
    else usage += ', for each document as many as its row says';
  }
  L.push(`calls    ${c.in_ledger} in the ledger's "calls" column; ${callFaults.length ? `DIFFERENT: ${callFaults.join('; ')}` : `each row's number is within 1 to ${c.max_per_document} (0 only where no form was accepted) and is the number of replies the row records`}; ${usage}`);

  const t = r.totals;
  const source = c.usage_rows === null ? 'the ledger' : 'the ledger and usage.jsonl';
  L.push(t.differing.length
    ? `totals   DIFFERENT from summary.json: ${t.differing.map((d) => `${d.name} is ${d.ledger} by ${source}, and ${d.summary === null ? 'not stated' : d.summary} in summary.json`).join('; ')}`
    : `totals   summary.json states the numbers that ${source} give${c.usage_rows === null ? 's' : ''}: ${Object.entries(t.ledger).map(([name, value]) => `${name} ${value}`).join(', ')}`);

  L.push(`forms    ${r.accepted - r.forms_differing.length} of ${r.accepted} stored forms pass the checks again and give the stored record${r.forms_differing.length ? `; DIFFERENT: ${few(r.forms_differing, 10)}` : ''}`);
  L.push(`answer   computed again from the forms: ${cmp(r.answer_identical, 'reconciliation.json')}`);
  L.push(`trace    built again by the rules: ${cmp(r.trace_identical, 'trace.json')}`);
  L.push(`grade    ${f2(r.composite)}, pass: ${yn(r.pass)}   (saved: ${f2(r.saved_composite)}, pass: ${yn(r.saved_pass)}; grade.json ${r.grade_identical ? 'identical' : 'DIFFERENT'}; grade.txt ${r.report_identical === null ? 'MISSING' : r.report_identical ? 'identical' : 'DIFFERENT'})`);
  const k = r.key;
  L.push(`key      ${k.lines_equal} of ${k.lines} lines equal the answer key${k.lines_differing.length ? ` (not ${k.lines_differing.join(', ')})` : ''}; ${k.lists_equal} of ${k.lists} lists identical${k.lists_differing.length ? ` (not ${k.lists_differing.join(', ')})` : ''}; suspicious files ${k.suspicious_equal ? 'identical' : 'different'}; totals ${k.totals_equal ? 'identical' : 'different'}; ${k.citations_exact} of ${k.established} citations found word for word in the governing file`);
  if (r.kinds) L.push(`kinds    ${r.kinds.same} of ${r.kinds.accepted} accepted forms name the kind of document the generator made${r.kinds.differing.length ? ` (not ${few(r.kinds.differing, 10)})` : ''}`);
  if (r.replies) {
    const p = r.replies;
    const others = p.ended_otherwise.map((e) => `${e.file} (finish "${e.finish}", token counts "${e.usage_kind}")`);
    L.push(`replies  usage.jsonl has a row for the reply behind ${p.with_usage_row} of ${p.accepted} accepted forms; ${p.ended_stop} ended with finish "stop"${others.length ? `; ${others.length} did not: ${few(others)}. The harness does not look at how a reply ended: the form parsed and passed the checks` : ''}`);
  }
  L.push('model    0 calls. Nothing was written.');
  if (limits) L.push(`limits   not checked: ${r.not_checked.join('; ')}.`);
  L.push(`RESULT   ${r.ok ? 'the saved run is reproduced' : 'NOT reproduced'}`);
  if (r.recheck) {
    const h = r.recheck;
    L.push('');
    L.push('with --recheck-refused (hypothetical: the saved refused replies checked by the code as it is now; the result above does not depend on it)');
    if (!h.refused_documents) L.push('         the run refused no document, so there is nothing to check again');
    for (const d of h.documents) {
      const lost = d.replies_refused_in_run - (d.replies_in_transcript || 0);
      const outcome = d.accepted_reply ? `Reply ${d.accepted_reply} is accepted now` : 'None is accepted now';
      if (d.replies_in_transcript === null) L.push(`         ${d.file}: the run refused ${d.replies_refused_in_run} replies; its transcript is not in the run folder or cannot be read, so none was checked`);
      else if (lost < 0) L.push(`         ${d.file}: the ledger records ${d.replies_refused_in_run} refused replies, but the transcript holds ${d.replies_in_transcript}: these do NOT fit. The ${d.replies_in_transcript} in the transcript were checked. ${outcome}`);
      else L.push(`         ${d.file}: the run refused ${d.replies_refused_in_run} replies; ${d.replies_in_transcript} of them are in the transcript and were checked${lost > 0 ? `; the other ${lost} ${lost === 1 ? 'was' : 'were'} not saved` : ''}. ${outcome}`);
    }
    if (h.documents.some((d) => d.replies_in_transcript !== null && d.replies_refused_in_run > d.replies_in_transcript)) {
      L.push('         why a reply was not saved: the harness saved a refused reply only when it then asked for a correction, so the last refused reply of a document is in no file');
    }
    if (h.refused_documents) {
      L.push(`         accepted now: ${h.accepted_now.join(', ') || 'none'}; still refused: ${h.still_refused.join(', ') || 'none'}${h.no_transcript.length ? `; no transcript: ${h.no_transcript.join(', ')}` : ''}`);
      L.push(`         grade ${f2(h.composite)}, pass: ${yn(h.pass)}; ${h.key.lists_equal} of ${h.key.lists} lists identical; suspicious files ${h.key.suspicious_equal ? 'identical' : 'different'}`);
    }
  }
  return L.join('\n');
}

/**
 * Every saved run that should hold an arm D ledger: its summary.json lists arm D, or it has an
 * arm-D folder. Whether the ledger is there is for replay() to say.
 */
function savedRuns() {
  return fs.readdirSync(RUNS).sort().map((d) => path.join(RUNS, d)).filter((dir) => {
    if (!fs.statSync(dir).isDirectory()) return false;
    if (fs.existsSync(path.join(dir, 'arm-D'))) return true;
    try { return readJson(path.join(dir, 'summary.json')).arms.some((a) => isObject(a) && a.arm === 'D'); } catch (e) { return false; }
  });
}

/** For --all: the number of arm D runs found, against the number tools/expected.json states. */
function countAgainstExpected(runDirs) {
  const withLedger = runDirs.filter((dir) => fs.existsSync(path.join(dir, 'arm-D', 'ledger.jsonl'))).length;
  let want;
  try { want = readJson(EXPECTED).arm_d_ledgers; } catch (e) { return { ok: false, line: 'tools/expected.json is missing or cannot be read, so the number of saved arm D runs was NOT checked' }; }
  if (!Number.isInteger(want)) return { ok: false, line: 'tools/expected.json has no "arm_d_ledgers", so the number of saved arm D runs was NOT checked' };
  const ok = runDirs.length === want && withLedger === want;
  return { ok, line: `tools/expected.json states ${want} saved arm D runs, each with a ledger; found ${runDirs.length}, ${withLedger} of them with a ledger${ok ? '' : ': NOT the same'}` };
}

const USAGE = 'usage: node tools/replay-ledger.js (--run <run folder> | --all) [--set <set folder>] [--recheck-refused] [--json]';
const HELP = `${USAGE}

Computes a saved arm D run again from its ledger (arm-D/ledger.jsonl) and compares the result
with what the run saved. It calls no model and writes nothing.

Options
  --run <folder>      a run folder, for example lcc01/harness/runs/2026-12-18-seed-5-600-solar-D.
                      May be given more than once.
  --all               every run under lcc01/harness/runs whose summary.json lists arm D. A run
                      whose ledger is missing is reported and fails. The number of runs found is
                      compared with "arm_d_ledgers" in tools/expected.json.
  --set <folder>      the document set the run read, when it is not lcc01/out/<the set named in
                      the run's summary.json>. Only with a single --run.
  --recheck-refused   also check, with the code as it is now, the replies the run refused. Only
                      the refused replies in the run's transcript can be checked. The harness
                      saved a refused reply only when it then asked for a correction: with
                      ${MAX} calls per document that is the first ${MAX - 1} refused replies. The last one
                      was saved nowhere. The score this gives is hypothetical; the result and
                      the exit code do not depend on it.
  --json              print the results as JSON, a list with one entry per run, in place of text.
  --help, -h          print this text.

What decides the result, for each run
  ledger   one row per document of the set, in file-name order, no row twice, no unknown file,
           and each row's sha256 is that of the document on disk
  calls    each row's "calls" is within 1 to ${MAX} (0 only where no form was accepted) and is the
           number of replies the row records; usage.jsonl has that many rows for the document
  totals   summary.json states the numbers the ledger and usage.jsonl give
  forms    every stored form passes the checks again and gives the stored record
  answer   the rules give the saved reconciliation.json again, byte for byte
  trace    the rules give the saved trace.json again, byte for byte
  grade    the grader gives the saved grade.json and grade.txt again
A missing file fails the run. When the ledger does not fit the documents on disk the tool stops
and says why. It says "line endings were converted" only when a document has the ledger's
sha256 once every CRLF is replaced by LF.

Printed, but not part of the result
  key      the answer compared with the answer key by code that is separate from the grader
  kinds    the kind of document each form names, compared with the generator's list
  replies  how the reply behind each accepted form ended, from usage.jsonl (field "finish").
           "cut: ..." marks a stream that broke off or ended without a finish reason.

Not checked
${NOT_CHECKED.map((s) => `  - ${s}`).join('\n')}

Exit code
  0  every run was reproduced
  1  a run was not reproduced or could not be replayed, or --all found another number of runs
     than tools/expected.json states
  2  wrong arguments`;

if (require.main === module) {
  const o = { runs: [], setDir: null, recheckRefused: false, json: false, all: false };
  const argv = process.argv.slice(2);
  const wrong = (msg) => { console.error(`${msg}\n${USAGE}\nnode tools/replay-ledger.js --help explains each option.`); process.exit(2); };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = () => { if (i + 1 >= argv.length) wrong(`${k} needs a value`); return argv[++i]; };
    if (k === '--run') o.runs.push(v());
    else if (k === '--all') o.all = true;
    else if (k === '--set') o.setDir = v();
    else if (k === '--recheck-refused') o.recheckRefused = true;
    else if (k === '--json') o.json = true;
    else if (k === '--help' || k === '-h') { console.log(HELP); process.exit(0); }
    else wrong(`unknown argument ${k}`);
  }
  if (!o.all && !o.runs.length) wrong('name a run with --run <folder>, or pass --all');
  if (o.setDir && (o.all || o.runs.length > 1)) wrong('--set goes with a single --run');
  const found = o.all ? savedRuns() : [];
  const out = [...o.runs, ...found].map((run) => replay(run, o));
  let ok = out.length > 0 && out.every((r) => r.ok);
  const tail = [];
  if (out.length !== 1) tail.push(`${out.filter((r) => r.ok).length} of ${out.length} runs reproduced`);
  if (o.all) {
    const count = countAgainstExpected(found);
    ok = ok && count.ok;
    tail.push(count.line);
  }
  if (o.json) {
    console.log(JSON.stringify(out, null, 2));
    if (!ok) for (const line of tail) console.error(line);
  } else {
    // with several runs the "not checked" list is printed once, at the end
    const one = out.length === 1;
    if (!one && out.some((r) => r.not_checked)) tail.push(`Not checked in any run: ${NOT_CHECKED.join('; ')}.`);
    console.log([...out.map((r) => text(r, { limits: one })), ...(tail.length ? [tail.join('\n')] : [])].join('\n\n'));
  }
  process.exit(ok ? 0 : 1);
}

/*
 * What the exports return
 *
 * savedRuns()  a sorted list of full paths: every folder under lcc01/harness/runs whose
 *              summary.json lists arm D, or that has an arm-D folder. The ledger need not exist.
 *
 * replay(runFolder, { setDir, recheckRefused })  one object. It does not throw for a fault in the
 *   run's files.
 *     always:      run, set, harness, model (null when summary.json could not be read),
 *                  model_calls (0), ok (true or false), stopped (null, or the reason as text)
 *     if stopped:  ok is false, and no field below is sure to be there. When the ledger did not
 *                  fit the documents, these are: documents, rows, documents_without_row,
 *                  rows_without_document, duplicate_rows, rows_in_file_order, hash_mismatches,
 *                  line_endings_converted
 *     otherwise:   those ledger fields, and accepted (a number), unaccepted (file names),
 *                  calls { in_ledger, max_per_document, out_of_range, not_fitting_row,
 *                          usage_rows (null: no usage.jsonl), usage_differing, reused (accepted
 *                          forms with no call in this run), forms_reused_in_summary,
 *                          in_this_run, ok },
 *                  totals { ledger { documents, ledger_rows, forms_accepted, forms_unaccepted,
 *                           forms_reused, form_calls, calls }, differing [{ name, ledger, summary }] },
 *                  forms_differing (file names),
 *                  answer_identical, trace_identical, report_identical (true, false, or null
 *                  when the saved file is missing), grade_identical,
 *                  composite, pass, saved_composite, saved_pass,
 *                  key (what compareWithKey returns), kinds { accepted, same, differing },
 *                  replies { accepted, with_usage_row, ended_stop,
 *                            ended_otherwise [{ file, finish, usage_kind }] } or null,
 *                  not_checked (sentences)
 *     with recheckRefused: recheck { refused_documents, documents [{ file,
 *                  replies_refused_in_run, replies_in_transcript, accepted_reply }], accepted_now,
 *                  still_refused, no_transcript, composite, pass, key }. composite, pass and key
 *                  are null when the run refused no document.
 *
 * compareWithKey(setFolder, answer)  { lines, lines_equal, lines_differing, lists, lists_equal,
 *   lists_differing, suspicious_equal, totals_equal, established, citations_exact }
 *
 * text(result, { limits })  the lines this tool prints for one result, as one string. With
 *   limits false the line that lists what is not checked is left out.
 */
module.exports = { replay, compareWithKey, savedRuns, text };
