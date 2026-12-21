#!/usr/bin/env node
'use strict';
/*
 * One command that checks what this repository claims, on your machine, without a model.
 *
 *   node tools/check.js            every step
 *   node tools/check.js --quick    leaves out one slow test in step 3; every other step is the same
 *   node tools/check.js --help     prints this text; -h does the same
 *
 * Steps
 *   1. files      The files that have a hash record are the files the record describes
 *                 (tools/verify-frozen.js). Those files are: the kit files named under "kit" in
 *                 lcc01/FROZEN.json; every file of every set named under "sets" there; and the
 *                 harness files named in the newest lcc01/harness/FROZEN-x.y.z.json. The two
 *                 records themselves are compared with hashes pinned in tools/expected.json. The
 *                 step also reads two values in each saved run's summary.json: the hash of its
 *                 set, and the hash of lcc01/FROZEN.json when the run ended.
 *                 No hash record covers the saved runs, the other files in lcc01/harness/
 *                 (README.md, TEST_RESULTS.md, analysis/), the tools or the pages. The step
 *                 prints how many files under lcc01/ have none.
 *   2. sets       The kit's self-check passes on every set named in lcc01/FROZEN.json
 *                 (lcc01/selfcheck.js). If it fails on a set that holds files a desktop system
 *                 makes by itself (.DS_Store, Thumbs.db, desktop.ini), it runs once more on a
 *                 copy of the set without them, and the output says so in a note.
 *   3. tests      The harness tests that need nothing but Node pass, and their number is the
 *                 one tools/expected.json states (tools/test.js).
 *   4. stand-in   Arm D is run with the harness's stand-in reader on every set named in
 *                 lcc01/FROZEN.json. Each run must give an accepted form for every document, a
 *                 score of 100 and a pass. The stand-in reader is a program, not a model
 *                 (lcc01/harness/fake-model.js). This shows that the forms, the checks and the
 *                 rules carry a set from end to end. It shows nothing about how a model does.
 *   5. replay     Every saved run that lists arm D is computed again from its ledger and must
 *                 give the saved answer, trace and grade (tools/replay-ledger.js). A run whose
 *                 ledger is missing fails. For each run named under "recheck_refused_score" in
 *                 tools/expected.json, the replay with --recheck-refused must give the score
 *                 stated there, and each transcript it reads must have the sha256 pinned under
 *                 "recheck_refused_transcripts".
 *   6. regrade    Every saved answer of every arm is graded again and must give the whole saved
 *                 grade (grade.json and grade.txt), not only the score. Each run's summary must
 *                 state that grade (score, pass mark, unsupported quotes, invented amounts), and
 *                 the calls, token counts, largest prompt and cost that the arm's usage.jsonl
 *                 gives. Each arm's own summary.json must be a copy of its entry in the run's
 *                 summary.json.
 *   7. counts     The numbers of saved runs, arm results and arm D ledgers are the ones
 *                 tools/expected.json states, and no saved run names the stand-in reader as
 *                 its model. A note names any workspace/ folder left in a saved run.
 *   8. results    docs/RESULTS.md is the page that tools/make-results.js writes from the saved
 *                 runs.
 *   9. untouched  The check left the repository as it found it: the same files and folders,
 *                 each file with the same size and time of last change. Its temporary folder is
 *                 removed.
 *
 * Every step runs, also after another has failed. When step 1 finds files that are not the ones
 * the hash records describe, the later steps ran on those files as they are, and the output says so.
 *
 * --quick leaves out one test of step 3: the slowest, which runs arm D with the stand-in reader
 * on several 600-document sets inside the harness test file. Step 4 runs the stand-in reader on
 * every set either way.
 *
 * It calls no model. It writes nothing into the repository: what the steps write goes to a new
 * folder in the system's temporary folder, and that folder is removed at the end, also when a
 * step fails.
 *
 * Exit code 0 when every step holds, 1 when a step failed, 2 for an unknown option.
 * Node 18 or later, no packages.
 *
 * What this does not show: that the saved runs happened as recorded. Steps 5 and 6 show that the
 * saved answers follow from the saved ledgers and get the saved grades, and that the files of a
 * run agree with each other. Those files are a record made by the project, and no hash record
 * covers them. A saved answer of arm A, B or C is held only by its grade: a change that leaves
 * the grade as it is passes. The last lines of the output say this again. See docs/PROVENANCE.md.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const crypto = require('crypto');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const KIT = path.join(ROOT, 'lcc01');
const RUNS = path.join(KIT, 'harness', 'runs');
const EXPECTED = path.join(__dirname, 'expected.json');
const PAGE = path.join(ROOT, 'docs', 'RESULTS.md');
const USAGE = 'usage: node tools/check.js [--quick]';
const SHOWN = 12;            // detail lines shown for a failed step
const CHILD_SECONDS = 300;   // a program started by a step is stopped if it runs longer than this
// how many programs a step starts at the same time
const PARALLEL = Math.max(1, Math.min(typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length, 8));
// the names the harness gives its stand-in readers (lcc01/harness/run.js, --model)
const STAND_IN = /^fake(-|$)/;
const RUN_LIST = 'sets_listed_when_the_run_ended';
const TRANSCRIPTS = 'recheck_refused_transcripts';

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return undefined; } };
const same = (a, b) => { try { assert.deepStrictEqual(a, b); return true; } catch (e) { return false; } };
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const isHash = (s) => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const few = (list, n = 10) => `${list.slice(0, n).join(', ')}${list.length > n ? ` and ${list.length - n} more` : ''}`;
const f2 = (x) => (typeof x === 'number' ? x.toFixed(2) : '-');
const yn = (b) => (b === true ? 'yes' : b === false ? 'no' : 'not stated');
const show = (v) => { const s = v === undefined ? 'nothing' : JSON.stringify(v); return s.length > 60 ? `${s.slice(0, 57)}...` : s; };
// the last lines a program printed, without the lines of a stack trace, the Node version and a line of ^ marks
const lastLines = (text, n = 3) => String(text).split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^at /.test(l) && !/^Node\.js v\d/.test(l) && !/^\^+$/.test(l)).slice(-n).join(' / ') || 'it printed nothing';
// one line per reason, with the names that share it
const byReason = (list) => { const m = new Map(); for (const { name, why } of list) m.set(why, [...(m.get(why) || []), name]); return [...m].map(([why, names]) => `${few(names)}: ${why}`); };
const runFolders = () => (fs.existsSync(RUNS) ? fs.readdirSync(RUNS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : []);

/** Where two JSON values differ: one entry "<place>: <first name> x, <second name> y" per place. */
function differences(a, b, nameA, nameB, at = '') {
  if (same(a, b)) return [];
  if (isObject(a) && isObject(b)) return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => differences(a[k], b[k], nameA, nameB, at ? `${at}.${k}` : k));
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.flatMap((x, i) => differences(x, b[i], nameA, nameB, `${at}[${i}]`));
  return [`${at || 'the whole file'}: ${nameA} ${show(a)}, ${nameB} ${show(b)}`];
}
const fewDifferences = (d, n = 3) => `${d.slice(0, n).join('; ')}${d.length > n ? `; and ${d.length - n} more` : ''}`;

// ---------------------------------------------------------------- the temporary folder
let TMP = null;                 // made in main(); everything a step writes goes here
const children = new Set();     // programs that are still running

/** Removes the temporary folder. Returns null when it is gone, or why it is still there. */
function removeTmp() {
  if (!TMP) return null;
  for (const c of children) { try { c.kill(); } catch (e) { /* it has ended */ } }
  try { fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (e) { return e.message; }
  if (fs.existsSync(TMP)) return 'it is still there';
  TMP = null;
  return null;
}

/** The environment for a program a step starts: its temporary files go into the check's folder. */
function childEnv() {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (!/^(tmp|temp|tmpdir)$/i.test(k)) env[k] = v;
  return Object.assign(env, { TMP, TEMP: TMP, TMPDIR: TMP });
}

/** Starts node with these arguments. Resolves with { status, error, out, secs }; never rejects. */
function runNode(args) {
  return new Promise((resolve) => {
    const t = Date.now();
    let out = '';
    let timer = null;
    let child = null;
    let done = false;
    const finish = (status, error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (child) children.delete(child);
      resolve({ status, error, out, secs: (Date.now() - t) / 1000 });
    };
    try { child = spawn(process.execPath, args, { cwd: TMP, env: childEnv(), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { finish(null, `could not be started: ${e.message}`); return; }
    children.add(child);
    timer = setTimeout(() => { try { child.kill(); } catch (e) { /* it has ended */ } finish(null, `had not finished after ${CHILD_SECONDS} seconds and was stopped`); }, CHILD_SECONDS * 1000);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('error', (e) => finish(null, `could not be started: ${e.message}`));
    child.on('close', (status) => finish(status, status === null ? 'was stopped before it finished' : null));
  });
}

/** Runs fn on every item, a few at a time, and returns the results in the order of the items. */
async function inParallel(items, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i]); } };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, items.length) }, worker));
  return out;
}

/** Every file and folder of the repository, with the size and the time of last change of each file. */
function snapshot() {
  const seen = new Map();
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
      if (!rel && e.name === '.git') continue;   // Git's own folder is not part of the working files
      const p = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { seen.set(`${p}/`, 'folder'); walk(p); continue; }
      try { const s = fs.statSync(path.join(ROOT, p)); seen.set(p, `${s.size} bytes, last change ${s.mtimeMs}`); } catch (e2) { seen.set(p, 'could not be read'); }
    }
  };
  walk('');
  return seen;
}

/*
 * Files that a desktop system puts into folders by itself (.DS_Store, Thumbs.db, desktop.ini). They
 * are not part of a set, and tools/verify-frozen.js names them only in a note. The kit's self-check
 * is frozen and does not leave them out, so the sets step runs it a second time on a copy of the set
 * without them (see the step).
 */
function systemFileNames() {
  try { const { SYSTEM_FILES } = require('./verify-frozen'); return Array.isArray(SYSTEM_FILES) ? SYSTEM_FILES : []; } catch (e) { return []; }
}

/** The system files in a folder and its subfolders, as paths inside it. */
function systemFilesIn(dir, names) {
  const found = [];
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const p = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(p); else if (names.includes(e.name)) found.push(p);
    }
  };
  if (names.length) walk('');
  return found;
}

/** Copies a folder with its subfolders, without the files whose names are in names. */
function copyWithout(from, to, names) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (names.includes(e.name)) continue;
    if (e.isDirectory()) copyWithout(path.join(from, e.name), path.join(to, e.name), names);
    else fs.copyFileSync(path.join(from, e.name), path.join(to, e.name));
  }
}

/** Why a replay did not give the saved run, in words. */
function whyNotReproduced(r) {
  if (r.stopped) return `the replay stopped: ${r.stopped}`;
  const w = [];
  if (r.calls && !r.calls.ok) w.push('the "calls" column of the ledger does not fit its rows, usage.jsonl or summary.json');
  if (r.totals && r.totals.differing.length) w.push(`summary.json states other totals than the ledger and usage.jsonl give (${r.totals.differing.map((d) => d.name).join(', ')})`);
  if (r.forms_differing && r.forms_differing.length) w.push(`${plural(r.forms_differing.length, 'stored form does', 'stored forms do')} not pass the checks again or ${r.forms_differing.length === 1 ? 'gives' : 'give'} another record (${few(r.forms_differing, 5)})`);
  const file = (identical, name, what) => { if (identical === null) w.push(`the saved ${name} is missing`); else if (identical !== true) w.push(`${what} is not the saved ${name}`); };
  file(r.answer_identical, 'reconciliation.json', 'the answer computed again');
  file(r.trace_identical, 'trace.json', 'the trace built again');
  if (r.grade_identical === false) w.push(`the grade computed again is not the saved grade.json (score now ${f2(r.composite)}, saved ${f2(r.saved_composite)})`);
  file(r.report_identical, 'grade.txt', 'the grade report written again');
  return w.length ? w.join('; ') : 'not reproduced';
}

// ---------------------------------------------------------------- the steps
async function main(quick) {
  const results = [];     // { name, ok } per step, in order
  const stepNo = (name) => results.findIndex((r) => r.name === name) + 1;
  async function step(name, fn) {
    const t = Date.now();
    process.stdout.write(`${`${results.length + 1}. ${name}`.padEnd(13)} ... `);
    let r;
    try { r = await fn(); } catch (e) { r = { ok: false, lines: [`the step broke off with an error: ${e.message}`] }; }
    console.log(`${r.ok ? 'ok' : 'FAILED'}  (${((Date.now() - t) / 1000).toFixed(1)} s)`);
    for (const l of r.lines) console.log(`    ${l}`);
    if (!r.ok) {
      const d = r.detail || [];
      for (const x of d.slice(0, SHOWN)) console.log(`    - ${x}`);
      if (d.length > SHOWN) console.log(`    - and ${d.length - SHOWN} more`);
      for (const l of r.advice || []) console.log(`    ${l}`);
    }
    results.push({ name, ok: r.ok });
    return r;
  }

  const started = Date.now();
  console.log(`LCC-01 check, Node ${process.version}, ${process.platform}${quick ? ', --quick' : ''}\n`);
  const before = snapshot();
  TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lcc01-check-'));
  const expected = readJson(EXPECTED);
  const pinNumber = (key) => (isObject(expected) && Number.isInteger(expected[key]) && expected[key] >= 0 ? expected[key] : null);
  const frozen = readJson(path.join(KIT, 'FROZEN.json'));
  const sets = isObject(frozen) && isObject(frozen.sets) ? Object.keys(frozen.sets) : null;
  const NO_SETS = { ok: false, lines: ['lcc01/FROZEN.json cannot be read, so the sets it names are not known and nothing was run'] };
  const page = fs.existsSync(PAGE) ? fs.readFileSync(PAGE, 'utf8').replace(/\r\n/g, '\n') : null;
  // a row of the page's tables starts with the name of the run folder
  const notOnPage = () => runFolders().filter((d) => page === null || !page.includes(`| ${d} |`));

  // ---------------------------------------------------------------- files
  let noRecord = null;    // what the step found to have no hash record
  let filesFound = null;  // what tools/verify-frozen.js returned, for the last lines
  await step('files', () => {
    const v = require('./verify-frozen').verify(KIT);
    filesFound = v;
    noRecord = v.counts && v.counts.no_hash_record ? v.counts.no_hash_record : null;
    const lines = [v.ok ? `all hashes match: ${v.summary}` : `${plural(v.problems.length, 'problem')}${v.summary ? `. ${v.summary}` : ''}`];
    if (noRecord) lines.push(`${plural(noRecord.files, 'file')} under lcc01/ ${noRecord.files === 1 ? 'has' : 'have'} no hash record${noRecord.files ? `: ${noRecord.where.join(', ')}. Of these, this step reads only two values in each saved run's summary.json (the hash of its set, and the hash of lcc01/FROZEN.json when the run ended)` : ''}`);
    for (const n of v.notes || []) lines.push(`note: ${n}`);
    const advice = ['node tools/verify-frozen.js prints the full report.'];
    // the advice about line endings is printed only when a conversion was proved
    if (v.lineEndingHint) advice.push(...v.lineEndingHint.split('\n'));
    return { ok: v.ok, lines, detail: v.problems, advice };
  });

  // ---------------------------------------------------------------- sets
  await step('sets', async () => {
    if (!sets) return NO_SETS;
    const names = systemFileNames();
    const selfcheck = async (dir) => {
      const r = await runNode([path.join(KIT, 'selfcheck.js'), '--set', dir]);
      const lines = r.out.split(/\r?\n/);
      const pass = lines.filter((l) => l.startsWith('PASS  ')).length;
      const fail = lines.filter((l) => l.startsWith('FAIL  ')).map((l) => l.slice(6));
      return { r, pass, fail, ok: r.status === 0 && pass > 0 && !fail.length && lines.includes('ALL CHECKS PASS') };
    };
    const whyFailed = (c) => (c.fail.length ? `FAIL ${c.fail.join('; FAIL ')}` : `selfcheck.js ${c.r.error || `ended with code ${c.r.status}`}. Its last lines: ${lastLines(c.r.out)}`);
    const done = await inParallel(sets, async (name) => {
      const setDir = path.join(KIT, 'out', name);
      const first = await selfcheck(setDir);
      const d = { name, ...first, why: first.ok ? null : whyFailed(first), system: [], onCopy: false, first };
      if (first.ok) return d;
      try { d.system = systemFilesIn(setDir, names); } catch (e) { return d; }
      if (!d.system.length) return d;
      // The self-check failed and the set holds system files: once more, on a copy without them.
      const copy = path.join(TMP, 'sets', name);
      try {
        copyWithout(setDir, copy, names);
        const second = await selfcheck(copy);
        Object.assign(d, second, { onCopy: true, why: second.ok ? null : `${whyFailed(second)} (on a copy of the set without its system files ${few(d.system)}; on the folder as it is the self-check fails as well)` });
      } catch (e) {
        d.why = `${d.why}. The set holds system files (${few(d.system)}), but a copy without them could not be made: ${e.message}`;
      } finally {
        try { fs.rmSync(copy, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch (e) { /* the whole folder is removed at the end */ }
      }
      return d;
    });
    const bad = done.filter((d) => !d.ok);
    const copied = done.filter((d) => d.ok && d.onCopy);
    const sum = (f) => done.reduce((n, d) => n + f(d), 0);
    const lines = [`the kit's self-check passes on ${done.length - bad.length} of ${plural(done.length, 'set')} named in lcc01/FROZEN.json (${few(sets)}): ${plural(sum((d) => d.pass), 'line')} marked PASS, ${sum((d) => d.fail.length)} marked FAIL${copied.length ? `; on ${copied.map((d) => d.name).join(', ')} only on a copy without system files (see the note)` : ''}`];
    for (const d of copied) lines.push(`note: ${d.name} holds ${plural(d.system.length, 'system file')} (${few(d.system)}). On the folder as it is the self-check fails (${whyFailed(d.first)}); on a copy of the set without ${d.system.length === 1 ? 'that file' : 'those files'} it passes. A desktop system makes such files by itself; they are not part of the set. You can delete ${d.system.length === 1 ? 'it' : 'them'}.`);
    return {
      ok: !bad.length && done.length > 0,
      lines,
      detail: byReason(bad.map((d) => ({ name: d.name, why: d.why }))),
      advice: ['node lcc01/selfcheck.js --set lcc01/out/<set> prints every check of one set.'],
    };
  });

  // ---------------------------------------------------------------- tests
  await step('tests', () => {
    const r = require('./test').run({ quick, echo: false, tmp: TMP });
    const less = r.left_out_by_quick.length ? `, less the ${r.left_out_by_quick.length} that --quick leaves out` : '';
    // The harness tests read the sets as they are. If they fail and a set holds system files, say so; whether
    // those files are the cause is not tested here.
    let sys = [];
    if (!r.ok) { try { sys = systemFilesIn(path.join(KIT, 'out'), systemFileNames()).map((s) => `lcc01/out/${s}`); } catch (e) { sys = []; } }
    const one = sys.length === 1;
    return {
      ok: r.ok,
      lines: [r.ok ? `${r.passed} of ${plural(r.ran, 'test')} passed, the number tools/expected.json states${less} (the harness tests that need no engine)` : r.problem],
      detail: r.failed.map((name) => `FAIL ${name}`),
      advice: [
        ...(sys.length ? [`The harness tests read the sets as they are, and the sets hold ${plural(sys.length, 'file')} that a desktop system makes by itself: ${few(sys)}. Delete ${one ? 'it' : 'them'} and run the check again; if the tests then pass, ${one ? 'it was' : 'they were'} the cause.`] : []),
        'node tools/test.js prints every test.',
      ],
    };
  });

  // ---------------------------------------------------------------- stand-in
  await step('stand-in', async () => {
    if (!sets) return NO_SETS;
    const { grade } = require(path.join(KIT, 'grade.js'));
    const out = path.join(TMP, 'stand-in');
    const done = await inParallel(sets, async (name) => {
      const setDir = path.join(KIT, 'out', name);
      const runDir = path.join(out, name);
      const res = { name, ok: false, why: null, score: null, forms: null };
      try {
        const r = await runNode([path.join(KIT, 'harness', 'run.js'), '--set', setDir, '--arms', 'D', '--model', 'fake', '--out', out, '--run-id', name]);
        if (r.error || r.status !== 0) { res.why = `run.js ${r.error || `ended with code ${r.status}`}. Its last lines: ${lastLines(r.out)}`; return res; }
        const s = readJson(path.join(runDir, 'summary.json'));
        const a = isObject(s) && Array.isArray(s.arms) && s.arms.length === 1 && isObject(s.arms[0]) && s.arms[0].arm === 'D' ? s.arms[0] : null;
        if (!a) { res.why = 'the run wrote no summary.json with one result for arm D'; return res; }
        Object.assign(res, { score: a.composite, forms: a.forms_accepted });
        const docs = isObject(frozen.sets[name]) ? frozen.sets[name].docs : undefined;
        const faults = [];
        if (s.model !== 'fake') faults.push(`its summary names the model ${show(s.model)}, not the stand-in reader "fake"`);
        if (a.composite !== 100) faults.push(`a score of ${f2(a.composite)}`);
        if (a.pass !== true) faults.push('no pass');
        if (a.stop) faults.push(`it stopped early: ${a.stop}`);
        if (!Number.isInteger(a.forms_accepted) || a.forms_accepted !== a.documents || a.documents !== docs) faults.push(`${show(a.forms_accepted)} accepted forms for ${show(a.documents)} documents; lcc01/FROZEN.json says the set has ${show(docs)}`);
        const answer = readJson(path.join(runDir, 'arm-D', 'reconciliation.json'));
        if (answer === undefined) faults.push('it wrote no answer that can be read');
        else {
          const g = grade(setDir, answer);
          if (g.composite !== a.composite || g.pass !== a.pass) faults.push(`its answer, graded here, gets ${f2(g.composite)} and pass ${yn(g.pass)}; its summary says ${f2(a.composite)} and ${yn(a.pass)}`);
        }
        if (faults.length) res.why = faults.join('; '); else res.ok = true;
      } catch (e) {
        res.why = `the run could not be looked at: ${e.message}`;
      } finally {
        // a run holds a copy of its set; removed at once so the temporary folder stays small
        try { fs.rmSync(runDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch (e) { /* the whole folder is removed at the end */ }
      }
      return res;
    });
    const bad = done.filter((d) => !d.ok);
    return {
      ok: !bad.length && done.length > 0,
      lines: [
        `arm D with the stand-in reader (a program, not a model): ${done.length - bad.length} of ${plural(done.length, 'set')} named in lcc01/FROZEN.json give an accepted form for every document, a score of 100 and a pass`,
        done.map((d) => `${d.name} ${f2(d.score)}${d.forms === null || d.forms === undefined ? '' : ` (${plural(d.forms, 'form')})`}`).join(', '),
      ],
      detail: byReason(bad),
      advice: ['To see one such run: node lcc01/harness/run.js --set lcc01/out/<set> --arms D --out runs-local. Without --out the run lands among the saved runs.'],
    };
  });

  // ---------------------------------------------------------------- replay
  const replayed = [];
  await step('replay', () => {
    const { replay, savedRuns } = require('./replay-ledger');
    const pins = isObject(expected) && isObject(expected.recheck_refused_score) ? expected.recheck_refused_score : null;
    // the transcripts that --recheck-refused reads, as { run: { file in arm-D/transcripts/: sha256 } }
    const tpins = isObject(expected) && isObject(expected[TRANSCRIPTS]) && Object.values(expected[TRANSCRIPTS]).every((t) => isObject(t) && Object.values(t).every(isHash)) ? expected[TRANSCRIPTS] : null;
    const bad = [];
    const rechecked = [];
    for (const run of savedRuns()) {
      const name = path.basename(run);
      const pinned = !!pins && has(pins, name);
      const r = replay(run, { recheckRefused: pinned });
      replayed.push(r);
      if (!r.ok) bad.push(`${name}: ${whyNotReproduced(r)}`);
      if (!pinned) continue;
      const now = r.recheck ? r.recheck.composite : null;
      rechecked.push({ name, ok: now === pins[name], now, own: r.composite });
      if (r.stopped) bad.push(`${name}: the replay stopped, so the score with --recheck-refused was not computed; tools/expected.json states ${show(pins[name])}`);
      else if (now !== pins[name]) bad.push(`${name}: with the saved refused replies checked by the code as it is now, the score is ${now === null ? 'not computed, because the run refused no document' : f2(now)}; tools/expected.json states ${show(pins[name])} ("recheck_refused_score")`);
      // every transcript the replay read must have a pinned sha256
      const read = r.recheck ? r.recheck.documents.filter((d) => d.replies_in_transcript !== null).map((d) => `form-${d.file}.json`) : [];
      if (tpins) for (const f of read) if (!isObject(tpins[name]) || !has(tpins[name], f)) bad.push(`${name}: --recheck-refused read arm-D/transcripts/${f}, but tools/expected.json pins no sha256 for it ("${TRANSCRIPTS}")`);
    }
    if (!pins) bad.push('tools/expected.json has no usable "recheck_refused_score" (run names, each with a score), so no score with --recheck-refused was compared');
    else for (const name of Object.keys(pins)) if (!replayed.some((r) => r.run === name)) bad.push(`tools/expected.json names ${name} under "recheck_refused_score", but no saved run of that name lists arm D`);
    // the pinned transcripts, byte for byte
    const transcripts = [];   // { rel, ok }
    if (!tpins) bad.push(`tools/expected.json has no usable "${TRANSCRIPTS}" (run names, each with transcript files and their sha256), so the transcripts that --recheck-refused reads were not compared`);
    else {
      for (const [name, files] of Object.entries(tpins)) {
        for (const [f, want] of Object.entries(files)) {
          const rel = `${name}/arm-D/transcripts/${f}`;
          const file = path.join(RUNS, name, 'arm-D', 'transcripts', f);
          const buf = fs.existsSync(file) ? fs.readFileSync(file) : null;
          const ok = buf !== null && sha256(buf) === want;
          transcripts.push({ rel, ok });
          if (ok) continue;
          if (buf === null) bad.push(`${rel} is missing; tools/expected.json pins its sha256 ("${TRANSCRIPTS}")`);
          else if (buf.includes(13) && sha256(Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1')) === want) bad.push(`${rel}: only its line endings differ from the file whose sha256 tools/expected.json pins (CRLF where that file has LF)`);
          else bad.push(`${rel} is not the file whose sha256 tools/expected.json pins ("${TRANSCRIPTS}")`);
        }
      }
    }
    if (!replayed.length) bad.push('no saved run lists arm D, so nothing was computed again');
    const good = replayed.filter((r) => r.ok).length;
    const lines = [`${good} of ${plural(replayed.length, 'saved arm D run')} computed again from ${replayed.length === 1 ? 'its ledger' : 'their ledgers'}: the same answer and trace byte for byte, and the same grade`];
    if (pins) {
      const fits = rechecked.filter((x) => x.ok);
      const n = Object.keys(pins).length;
      lines.push(`with --recheck-refused: ${fits.length} of ${plural(n, 'score')} that tools/expected.json states ${n === 1 ? 'is' : 'are'} found again${fits.length ? ` (${fits.map((x) => `${x.name} ${f2(x.now)}; the run's own score is ${f2(x.own)}`).join(', ')})` : ''}`);
    }
    if (tpins) {
      const same256 = transcripts.filter((x) => x.ok);
      lines.push(`transcripts named in tools/expected.json for --recheck-refused: ${same256.length} of ${transcripts.length} ${same256.length === 1 ? 'has' : 'have'} the sha256 given there${same256.length ? ` (${few(same256.map((x) => x.rel), 3)})` : ''}`);
    }
    return { ok: !bad.length, lines, detail: bad, advice: ['node tools/replay-ledger.js --all --recheck-refused prints every comparison.'] };
  });

  // ---------------------------------------------------------------- regrade
  const regraded = [];    // one row per arm result, for the table at the end
  await step('regrade', () => {
    const { grade, report } = require(path.join(KIT, 'grade.js'));
    const problems = [];
    const off = { grade: new Set(), summary: new Set(), usage: new Set() };   // arm results with a problem of each kind
    const answered = new Set();
    const unanswered = new Set();
    const emptyScores = new Set();
    let runs = 0;
    let arms = 0;
    for (const id of runFolders()) {
      const dir = path.join(RUNS, id);
      const summary = readJson(path.join(dir, 'summary.json'));
      if (!isObject(summary) || !Array.isArray(summary.arms) || !summary.arms.every((a) => isObject(a) && typeof a.arm === 'string')) {
        problems.push(`${id}: summary.json is missing or cannot be read as a run summary, so nothing in this folder was graded`);
        continue;
      }
      runs++;
      const setDir = path.join(KIT, 'out', String(summary.set));
      const listed = summary.arms.map((a) => a.arm);
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory() && /^arm-/.test(e.name) && !listed.includes(e.name.slice(4))) problems.push(`${id}: the folder ${e.name} is not listed in summary.json`);
      if (new Set(listed).size !== listed.length) problems.push(`${id}: summary.json lists an arm twice`);
      for (const arm of summary.arms) {
        arms++;
        const key = `${id} ${arm.arm}`;
        const who = `${id} arm ${arm.arm}`;
        const armDir = path.join(dir, `arm-${arm.arm}`);
        const row = { run: id, arm: arm.arm, saved: arm.composite, now: null, answer: fs.existsSync(path.join(armDir, 'reconciliation.json')), differs: false };
        regraded.push(row);
        const flag = (kind, text) => { off[kind].add(key); row.differs = true; problems.push(`${who}: ${text}`); };
        (row.answer ? answered : unanswered).add(key);
        const graded = row.answer ? 'the saved answer' : 'an empty answer';

        // the answer graded again, against grade.json and grade.txt. With no answer file the harness grades an empty answer.
        let g = null;
        const answer = row.answer ? readJson(path.join(armDir, 'reconciliation.json')) : {};
        if (answer === undefined) flag('grade', 'reconciliation.json cannot be read as JSON, so it was not graded');
        else if (!fs.existsSync(path.join(setDir, 'hidden', 'answer_key.json'))) flag('grade', `its set ${show(summary.set)} is not in lcc01/out/, so the answer was not graded`);
        else {
          try { g = grade(setDir, answer); } catch (e) { flag('grade', `the grader broke off on ${graded}: ${e.message}`); }
        }
        if (g) {
          row.now = g.composite;
          if (!row.answer) emptyScores.add(g.composite);
          const saved = readJson(path.join(armDir, 'grade.json'));
          const d = saved === undefined ? null : differences(saved, JSON.parse(JSON.stringify(g)), 'grade.json', 'graded again');
          if (d === null) flag('grade', 'grade.json is missing or cannot be read');
          else if (d.length) flag('grade', `grade.json is not the grade of ${graded}. ${fewDifferences(d)}`);
          const text = fs.existsSync(path.join(armDir, 'grade.txt')) ? fs.readFileSync(path.join(armDir, 'grade.txt'), 'utf8') : null;
          if (text === null) flag('grade', 'grade.txt is missing');
          else if (text !== report(g)) flag('grade', `grade.txt is not the report of the grade of ${graded}`);

          // what the run's summary says about the grade
          const said = { composite: arm.composite, pass: arm.pass, unsupported_quotes: arm.unsupported_quotes, invented_amounts: arm.invented_amounts };
          const fresh = { composite: g.composite, pass: g.pass, unsupported_quotes: g.counts.unsupported_quotes, invented_amounts: g.counts.invented_amounts };
          const ds = differences(said, fresh, 'summary.json', 'graded again');
          if (ds.length) flag('summary', `the run's summary.json does not state the grade of ${graded}. ${fewDifferences(ds, 4)}`);
        }
        if (!row.answer && (arm.submitted === true || (arm.answer !== undefined && arm.answer !== 'none'))) flag('summary', 'the run\'s summary.json says there is an answer, but the folder has no reconciliation.json');
        if (row.answer && arm.answer === 'none') flag('summary', 'the run\'s summary.json says there is no answer, but the folder has a reconciliation.json');

        // the arm's own summary.json is a copy of its entry in the run's summary.json
        const own = readJson(path.join(armDir, 'summary.json'));
        if (own === undefined) flag('summary', `arm-${arm.arm}/summary.json is missing or cannot be read`);
        else {
          const d = differences(own, arm, `arm-${arm.arm}/summary.json`, 'the run\'s summary.json');
          if (d.length) flag('summary', `arm-${arm.arm}/summary.json is not the entry for this arm in the run's summary.json. ${fewDifferences(d)}`);
        }

        // what the run's summary says about calls, tokens and cost, against usage.jsonl
        const usagePath = path.join(armDir, 'usage.jsonl');
        if (!fs.existsSync(usagePath)) { flag('usage', 'usage.jsonl is missing, so the calls, token counts, largest prompt and cost in summary.json were not compared'); continue; }
        const rows = fs.readFileSync(usagePath, 'utf8').split('\n').filter((l) => l.trim()).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } });
        const figures = ['prompt_tokens', 'cached_tokens', 'completion_tokens', 'spent_usd'];
        if (!rows.every((u) => isObject(u) && figures.every((f) => typeof u[f] === 'number' && Number.isFinite(u[f])))) { flag('usage', `usage.jsonl has a row without ${figures.join(', ')} as numbers, so it was not compared with summary.json`); continue; }
        const total = (f) => rows.reduce((n, u) => n + u[f], 0);
        const last = rows.length ? rows[rows.length - 1].spent_usd : 0;
        const said = { calls: arm.calls, prompt_tokens: arm.prompt_tokens, cached_tokens: arm.cached_tokens, completion_tokens: arm.completion_tokens, max_prompt_tokens: arm.max_prompt_tokens, cost_usd: arm.cost_usd };
        const used = {
          calls: rows.length, prompt_tokens: total('prompt_tokens'), cached_tokens: total('cached_tokens'), completion_tokens: total('completion_tokens'),
          max_prompt_tokens: rows.reduce((n, u) => Math.max(n, u.prompt_tokens), 0),
          // the harness writes the money spent into the summary rounded to four decimals
          cost_usd: Number(last.toFixed(4)),
        };
        const du = differences(said, used, 'summary.json', 'usage.jsonl');
        if (du.length) flag('usage', `the run's summary.json does not state what usage.jsonl gives. ${fewDifferences(du, 6)}`);
      }
    }
    const fine = (set, kind) => [...set].filter((k) => !off[kind].has(k)).length;
    const lines = [`${plural(arms, 'arm result')} in ${plural(runs, 'saved run')}. ${answered.size} ${answered.size === 1 ? 'has' : 'have'} a saved answer: graded again, ${fine(answered, 'grade')} of them give the saved grade.json and grade.txt in full`];
    if (unanswered.size) lines.push(`${unanswered.size} ${unanswered.size === 1 ? 'has' : 'have'} no answer file (${few([...unanswered].map((k) => k.replace(' ', ' arm ')), 5)}). The harness grades an empty answer then; ${fine(unanswered, 'grade')} of them ${unanswered.size === 1 ? 'has' : 'have'} that grade saved${emptyScores.size === 1 ? `, a score of ${f2([...emptyScores][0])}` : ''}`);
    lines.push(`each run's summary.json states the score, pass mark, unsupported quotes and invented amounts of that grade for ${arms - off.summary.size} of ${arms}, and the calls, token counts, largest prompt and cost (rounded to four decimals) that usage.jsonl gives for ${arms - off.usage.size} of ${arms}`);
    return { ok: !problems.length && arms > 0, lines, detail: problems };
  });

  // ---------------------------------------------------------------- counts
  let counted = null;     // what the step counted, for the last lines
  await step('counts', () => {
    const folders = runFolders();
    const summaries = new Map(folders.map((d) => [d, readJson(path.join(RUNS, d, 'summary.json'))]));
    const withLedger = folders.filter((d) => fs.existsSync(path.join(RUNS, d, 'arm-D', 'ledger.jsonl')));
    const found = {
      runs: folders.length,
      arm_results: [...summaries.values()].reduce((n, s) => n + (isObject(s) && Array.isArray(s.arms) ? s.arms.length : 0), 0),
      arm_d_ledgers: withLedger.length,
    };
    counted = found;
    const what = { runs: 'run folders', arm_results: 'arm results', arm_d_ledgers: 'arm D ledgers' };
    const detail = [];
    const noPin = [];   // counts that tools/expected.json does not state in a usable way
    const more = [];    // counts above the number stated there
    const fewer = [];   // counts below it
    for (const key of Object.keys(found)) {
      const want = pinNumber(key);
      if (want === null) { noPin.push(key); detail.push(`tools/expected.json has no usable "${key}" (a whole number), so the number of ${what[key]} was not compared`); }
      else if (found[key] !== want) { (found[key] > want ? more : fewer).push(key); detail.push(`${found[key]} ${what[key]} found; tools/expected.json states ${want} ("${key}")`); }
    }
    const countsDiffer = more.length + fewer.length > 0;
    const armD = require('./replay-ledger').savedRuns().map((p) => path.basename(p));
    const noLedger = armD.filter((d) => !withLedger.includes(d));
    if (noLedger.length) detail.push(`${plural(noLedger.length, 'run lists', 'runs list')} arm D or ${noLedger.length === 1 ? 'has' : 'have'} an arm-D folder, but no arm-D/ledger.jsonl: ${few(noLedger)}`);
    const standIn = folders.filter((d) => isObject(summaries.get(d)) && typeof summaries.get(d).model === 'string' && STAND_IN.test(summaries.get(d).model));
    if (standIn.length) detail.push(`${plural(standIn.length, 'saved run was', 'saved runs were')} made with the stand-in reader, which is a program and not a model: ${few(standIn.map((d) => `${d} (model "${summaries.get(d).model}")`))}. Such a run is not a result. Delete the folder`);
    // the harness copies the set's public files into arm-*/workspace/ during a run; the saved runs do not keep that copy
    const workspaces = folders.flatMap((d) => {
      try { return fs.readdirSync(path.join(RUNS, d), { withFileTypes: true }).filter((e) => e.isDirectory() && /^arm-/.test(e.name) && fs.existsSync(path.join(RUNS, d, e.name, 'workspace'))).map((e) => `${d}/${e.name}/workspace/`); } catch (e) { return []; }
    });
    const advice = [];
    if (noPin.length) advice.push('Put tools/expected.json back as it was published.');
    if (countsDiffer) {
      // which folders are new or gone, as far as the page and the list of runs can tell
      const named = isObject(expected) && isObject(expected[RUN_LIST]) ? Object.keys(expected[RUN_LIST]) : null;
      const offPage = notOnPage();
      if (page === null) detail.push('docs/RESULTS.md is missing, so it cannot say which run folders are new');
      else if (offPage.length) detail.push(`run folders that docs/RESULTS.md does not mention: ${few(offPage)}`);
      if (named) {
        const unnamed = folders.filter((d) => !named.includes(d));
        const gone = named.filter((d) => !folders.includes(d));
        if (unnamed.length) detail.push(`run folders that tools/expected.json does not name under "${RUN_LIST}": ${few(unnamed)}`);
        if (gone.length) detail.push(`named in tools/expected.json under "${RUN_LIST}", but there is no such folder: ${few(gone)}`);
      }
      if (more.length) {
        advice.push('If you added a run on purpose: change the counts in tools/expected.json in the same commit, then write docs/RESULTS.md again with node tools/make-results.js.');
        advice.push('If you did not: a run started without --out lands in lcc01/harness/runs/. Delete that folder, and do not write docs/RESULTS.md again while it is there.');
      }
      if (fewer.includes('runs')) advice.push('If a run folder is gone: put it back.');
    }
    if (noLedger.length) advice.push('If a ledger.jsonl is gone: put it back.');
    else if (fewer.length && !fewer.includes('runs')) advice.push('If something was taken out of a saved run: put it back.');
    const lines = [`${plural(found.runs, 'run folder')}, ${plural(found.arm_results, 'arm result')} and ${plural(found.arm_d_ledgers, 'arm D ledger')} in lcc01/harness/runs/${noPin.length || countsDiffer ? '' : ': the numbers tools/expected.json states'}${standIn.length ? '' : '; no saved run names a stand-in reader as its model'}`];
    if (workspaces.length) lines.push(`note: ${workspaces.length === 1 ? 'a saved run holds a workspace/ folder' : `saved runs hold ${workspaces.length} workspace/ folders`}: ${few(workspaces)}. The harness copies the set's public files there during a run. The saved runs do not keep that copy; you can delete ${workspaces.length === 1 ? 'it' : 'them'}.`);
    return { ok: !detail.length, lines, detail, advice };
  });

  // ---------------------------------------------------------------- results
  await step('results', () => {
    let made;
    try { made = require('./make-results').build(); } catch (e) { return { ok: false, lines: [`tools/make-results.js could not write the page from the saved runs, so docs/RESULTS.md was not compared: ${e.message}`] }; }
    if (page === made) return { ok: true, lines: ['docs/RESULTS.md is the page that tools/make-results.js writes from the saved runs'] };
    const detail = [];
    let line = 'docs/RESULTS.md is missing';
    if (page !== null) {
      const a = page.split('\n');
      const b = made.split('\n');
      let i = 0;
      while (i < a.length && i < b.length && a[i] === b[i]) i++;
      // the first character that differs in that line
      const both = a[i] !== undefined && b[i] !== undefined;
      let j = 0;
      if (both) while (j < a[i].length && j < b[i].length && a[i][j] === b[i][j]) j++;
      line = `docs/RESULTS.md is not the page that tools/make-results.js writes from the saved runs. The first difference is in line ${i + 1}${both ? `, at character ${j + 1}` : ''}`;
      // up to 60 characters on each side of that character, so the two lines shown differ
      const around = (s) => {
        if (s === undefined) return '(no such line)';
        if (s === '') return '(an empty line)';
        const from = Math.max(0, j - 60);
        return `${from > 0 ? '...' : ''}${s.slice(from, j + 60)}${s.length > j + 60 ? '...' : ''}`;
      };
      detail.push(`on the page:    ${around(a[i])}`, `from the runs:  ${around(b[i])}`);
    }
    const offPage = notOnPage();
    if (page !== null && offPage.length) detail.push(`run folders that the page does not mention: ${few(offPage)}`);
    return {
      ok: false,
      lines: [line],
      detail,
      advice: [
        'If the page was edited by hand, or a run was added or changed on purpose: write it again with node tools/make-results.js.',
        'If you did not mean to add a run: do not write the page again. Delete the new folder in lcc01/harness/runs/ (a run started without --out lands there).',
      ],
    };
  });

  // ---------------------------------------------------------------- untouched
  await step('untouched', () => {
    const tmp = TMP;
    const left = removeTmp();
    const after = snapshot();
    const added = [...after.keys()].filter((k) => !before.has(k));
    const gone = [...before.keys()].filter((k) => !after.has(k));
    const changed = [...after.keys()].filter((k) => before.has(k) && before.get(k) !== after.get(k));
    const detail = [];
    if (added.length) detail.push(`${plural(added.length, 'new file or folder', 'new files or folders')}: ${few(added)}`);
    if (gone.length) detail.push(`${plural(gone.length, 'file or folder is', 'files or folders are')} gone: ${few(gone)}`);
    if (changed.length) detail.push(`${plural(changed.length, 'file has', 'files have')} another size or time of last change: ${few(changed)}`);
    if (left) detail.push(`the temporary folder ${tmp} could not be removed: ${left}`);
    const files = [...after.values()].filter((v) => v !== 'folder').length;
    return {
      ok: !detail.length,
      lines: [detail.length
        ? 'the repository is not as it was before the check, or the temporary folder is still there'
        : `the repository holds the same ${plural(files, 'file')} in the same ${plural(after.size - files, 'folder')} as before the check, each file with the same size and time of last change; the temporary folder of the check is removed`],
      detail,
      advice: ['The check writes only to its temporary folder. If you or another program changed these files while it ran, run it again.'],
    };
  });

  // ---------------------------------------------------------------- the scores, saved and computed
  const pad = (s, n) => String(s).padEnd(n);
  console.log('\nScores: as saved, and as computed just now');
  if (!regraded.length) console.log(`  none to show: step ${stepNo('regrade')} (regrade) read no arm result`);
  else {
    const wide = Math.max(...regraded.map((r) => r.run.length), 3) + 2;
    console.log(`  ${pad('run', wide)}${pad('arm', 5)}${pad('saved', 9)}${pad('now', 9)}how`);
    for (const row of regraded) {
      const rep = row.arm === 'D' ? replayed.find((r) => r.run === row.run) : null;
      let now = f2(row.now);
      let how = row.answer ? 'saved answer graded again' : 'no answer was saved; an empty answer graded';
      if (rep && rep.stopped) { now = 'stopped'; how = `the replay from the ledger stopped (step ${stepNo('replay')}); the saved answer graded again gets ${f2(row.now)}`; }
      else if (rep) { now = f2(rep.composite); how = `computed again from the ledger: forms checked, rules applied, answer graded${rep.ok ? '' : `; NOT as saved (step ${stepNo('replay')})`}`; }
      if (row.differs) how += `; a saved file differs (step ${stepNo('regrade')})`;
      console.log(`  ${pad(row.run, wide)}${pad(row.arm, 5)}${pad(f2(row.saved), 9)}${pad(now, 9)}${how}`);
    }
  }

  // ---------------------------------------------------------------- the last lines
  const failed = results.filter((r) => !r.ok);
  console.log('');
  const about = [sets && plural(sets.length, 'set'), counted && plural(counted.runs, 'saved run'), counted && plural(counted.arm_results, 'arm result'), counted && plural(counted.arm_d_ledgers, 'arm D ledger')].filter(Boolean).join(', ');
  if (!failed.length) console.log(`all ${results.length} steps hold${about ? `: ${about}` : ''}. The check calls no model, and it left the repository as it found it.`);
  else {
    console.log(`${failed.length} of ${results.length} steps FAILED: ${failed.map((r) => r.name).join(', ')}`);
    if (failed.some((r) => r.name === 'files')) {
      // the strong sentence only when a file was found that is not the one its hash record describes
      const c = filesFound && isObject(filesFound.counts) ? filesFound.counts : {};
      const off = (x) => isObject(x) && x.match < x.of;
      const filesDiffer = off(c.kit_files) || off(c.sets) || off(c.harness_files) || !!(filesFound && Array.isArray(filesFound.lineEndingFiles) && filesFound.lineEndingFiles.length);
      const n = stepNo('files');
      console.log(filesDiffer
        ? `Step ${n} (files) failed: some files are not the ones the hash records describe. The later steps ran on the files as they are. Put step ${n} right first.`
        : `Step ${n} (files) failed: see the lines marked - under step ${n}. The later steps ran on the files as they are.`);
    }
  }
  console.log(`Time taken: ${((Date.now() - started) / 1000).toFixed(1)} seconds${quick ? ', with --quick' : ''}.`);
  console.log('Not shown by this check:');
  console.log('  - that the runs happened as recorded. The ledgers, answers, usage files and summaries of the saved runs are the');
  console.log(`    project's own record${noRecord ? `, and no hash record covers them (${plural(noRecord.files, 'file')} under lcc01/ ${noRecord.files === 1 ? 'has' : 'have'} none)` : ''}. The check shows that`);
  console.log('    they agree with each other, not where they came from (docs/PROVENANCE.md).');
  console.log('  - that a saved answer of arm A, B or C is unchanged. Such an answer is held only by its grade (grade.json): a');
  console.log('    change that leaves the grade as it is passes.');
  console.log('  - anything else about arms B and C. They need a case-file engine that is not in this repository, so the check');
  console.log('    cannot run them; it only grades their saved answers again.');
  console.log('  - how a model does. The stand-in reader is a program. No step calls a model.');
  console.log(`  - which model made a saved run. Step ${stepNo('counts')} only reads the model name in its summary. A run made against the`);
  console.log('    kit\'s mock server (lcc01/harness/mock-server.js) under another model name passes as a model run.');
  console.log(`  - what no step compares with another file: the transcripts (step ${stepNo('replay')} compares only those that --recheck-refused`);
  console.log('    reads, with the sha256 that tools/expected.json pins), summary.md and case-file.md in the run folders; in');
  console.log('    usage.jsonl the times, finish reasons, estimates and the cost of each call (only the running total is');
  console.log('    compared); in the summaries the times, stop reasons, prices, harness versions and the counters of the');
  console.log(`    case-file engine. Step ${stepNo('results')} only shows that docs/RESULTS.md repeats what the summaries, ledgers and usage logs say.`);
  console.log('  - who wrote the hash records, and when. A frozen harness file changed together with its line in the harness');
  console.log('    record and the pin in tools/expected.json can pass every step. A kit file can too, if kit_frozen_sha256 in');
  console.log('    the run summaries is rewritten as well. So a change to tools/expected.json, to a published line of a record');
  console.log('    or to kit_frozen_sha256 needs a person to read it.');
  process.exitCode = failed.length ? 1 : 0;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    // the comment at the top of this file is the help text
    const head = /\/\*\n([\s\S]*?)\n \*\//.exec(fs.readFileSync(__filename, 'utf8').replace(/\r\n/g, '\n'))[1];
    console.log(`${USAGE}\n\n${head.split('\n').map((l) => l.replace(/^ \* ?/, '')).join('\n')}`);
    process.exit(0);
  }
  const unknown = args.filter((a) => a !== '--quick');
  if (unknown.length) { console.error(`unknown option ${unknown[0]}\n${USAGE}\nnode tools/check.js --help says more.`); process.exit(2); }
  // the temporary folder goes, however the check ends
  process.on('exit', () => { const tmp = TMP; const left = removeTmp(); if (left) console.error(`The temporary folder ${tmp} could not be removed: ${left}`); });
  process.on('SIGINT', () => process.exit(130));
  process.on('SIGTERM', () => process.exit(143));
  main(args.includes('--quick')).catch((e) => { console.error(`\nThe check broke off with an error: ${e.stack || e.message}`); process.exitCode = 1; });
}

module.exports = { main };
