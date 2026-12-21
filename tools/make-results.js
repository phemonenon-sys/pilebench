#!/usr/bin/env node
'use strict';
/*
 * Writes docs/RESULTS.md: every saved run, every arm, passes and failures alike.
 *
 *   node tools/make-results.js            write docs/RESULTS.md
 *   node tools/make-results.js --check    write nothing; exit 1 if docs/RESULTS.md is not what this would write
 *   node tools/make-results.js --help     say what this tool does and stop (-h does the same)
 *
 * Every figure comes from files, read each time the tool runs: the summary.json of each run in
 * lcc01/harness/runs/, the arm D ledgers, the usage file of each arm (one row per call: its
 * label, its token counts, whether the provider reported them, and its booked cost), the two hash
 * records (lcc01/FROZEN.json and lcc01/harness/FROZEN-1.5.0.json), one pinned score in
 * tools/expected.json, and the model table in lcc01/harness/run.js (for a window or prices that a
 * run did not record). The sentences are built from the same data, so they stay true when a run
 * is added. What no file can give is typed in below. Each such item is marked "by hand" and says
 * what it rests on.
 *
 * A stop reason is never copied from a run as it stands: see stopText().
 *
 * Exit code 0: the page was written, or with --check it is up to date. 1: with --check the page
 * is missing or differs, or a run folder cannot be read. 2: an option this tool does not know.
 * It calls no model and writes no file but docs/RESULTS.md. Node 18 or later, no packages.
 *
 * For tests only: load(runsDir) and build({ runsDir }) read another runs folder. The command
 * line always reads lcc01/harness/runs/.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const KIT = path.join(ROOT, 'lcc01');
const RUNS = path.join(KIT, 'harness', 'runs');
const OUT = path.join(ROOT, 'docs', 'RESULTS.md');
const EXPECTED = path.join(__dirname, 'expected.json');
const HARNESS_RECORD = path.join(KIT, 'harness', 'FROZEN-1.5.0.json');

const USAGE = 'usage: node tools/make-results.js [--check]';
const HELP = `${USAGE}

Writes docs/RESULTS.md: one page with every saved run under lcc01/harness/runs/ and every arm,
passes and failures alike. It reads the files of the saved runs, the two hash records, one
pinned score in tools/expected.json, and the model table in lcc01/harness/run.js (for a window
or prices that a run did not record). It calls no model and changes nothing under lcc01/.

  (no option)   write docs/RESULTS.md
  --check       write nothing; say whether docs/RESULTS.md is the page this tool would write now
  --help, -h    show this text

Exit code 0: the page was written, or with --check it is up to date.
Exit code 1: with --check the page is missing or differs; or a run folder cannot be read.
Exit code 2: an option this tool does not know.`;

// by hand: the runs the project itself made, that is, the run folders of the first publication
// (docs/PROVENANCE.md, "Order of events"). A run that someone else adds does not belong in this
// list. The page then names it and says that it does not know who made it.
const PROJECT_RUNS = [
  'dryrun-2026-12-13-seed-1-50-kimi',
  'fullrun-2026-12-13-seed-1-600-kimi',
  'free-2026-12-14-seed-1-50-solar',
  'free-2026-12-14-seed-1-600-solar',
  'paid-2026-12-14-seed-2-600-deepseek',
  'paid-2026-12-14-seed-3-600-deepseek-perline',
  'paid-2026-12-15-seed-4-600-deepseek-141',
  '2026-12-18-seed-1-50-solar-D',
  '2026-12-18-seed-1-600-solar-D',
  '2026-12-18-seed-5-600-solar-A',
  '2026-12-18-seed-5-600-solar-D',
  '2026-12-18-seed-6-600-solar-D',
];

// by hand: what arm D had been run on at the freeze. "The freeze" is the moment the harness
// files, arm D's code among them, were hashed (frozen_on in lcc01/harness/FROZEN-1.5.0.json).
// The page shows it in the column "Arm D run on the set before its code was frozen".
//   withModel    A model was run in arm D on the set before the freeze. This rests on file
//                times and on the author's session log, which is not in the repository
//                (docs/PROVENANCE.md, "Order of events"). The page says "by the project's own
//                record" for it.
//   standInOnly  No model was run in arm D on the set before the freeze, but the checks and the
//                rules were run on it with the stand-in reader and scored against the answer
//                key. This rests on lcc01/harness/test.js, one of the hashed files: its arm D
//                test runs the stand-in reader on the 600-document sets of seeds 1 to 4 and
//                wants a score of 100. lcc01/harness/TEST_RESULTS.md records that test run.
//   after        Generated after the freeze. lcc01/FROZEN.json gives the day (added_on). That
//                it was after the freeze and not before rests on the session log alone.
// A set that is in none of the three lists gets "no record" on the page, with the day it was
// added to lcc01/FROZEN.json if it is listed there.
const BEFORE_THE_FREEZE = {
  withModel: ['seed-1-50', 'seed-1-600'],
  standInOnly: ['seed-2-600', 'seed-3-600', 'seed-4-600'],
  after: ['seed-5-600', 'seed-6-600'],
};
// by hand: the arm D runs that were themselves made before the freeze, and for each run the
// harness files that ran in an earlier state, one that is not published. Rests on file times and
// the session log (docs/PROVENANCE.md). The seed-1-50 run started about 15:57:43 UTC on 18
// December (its summary.json was written at 16:05:23 UTC, after 460 seconds). run.js was last
// written at 16:00:12 UTC, during that run, and forms.js at 16:11:20 UTC. The seed-1-600 run
// started about 16:07:07 UTC: after the last change to run.js, before the one to forms.js.
const ARM_D_RUNS_BEFORE_THE_FREEZE = {
  '2026-12-18-seed-1-50-solar-D': ['forms.js', 'run.js'],
  '2026-12-18-seed-1-600-solar-D': ['forms.js'],
};
// by hand: the first harness version that had the per-line final stage and wrote "final_stage"
// into summary.json (lcc01/harness/run.js, the note on 1.4.0). Older versions had the lead only.
const FIRST_VERSION_WITH_FINAL_STAGE = '1.4.0';
// by hand: how many of the free model's tokens the 600 documents of a set come to. The provider
// never counted the documents alone. The range comes from three estimates made from the usage
// logs of the saved runs (a straight-line fit of arm D prompt counts against document length,
// which comes out lowest, a fit with two kinds of characters, and the rise of the provider's
// counts in arm A against the harness's estimate). The README gives it in "What this shows, and
// what it does not", item 6. The page names the model and works out the share of its window.
const DOCS_IN_PROVIDER_TOKENS = { model: 'upstage/solar-mini-4-5:free', docs: 600, low: 300000, high: 370000 };
// by hand, further down: the sentences that say what each arm and each final stage does. They
// describe lcc01/harness/run.js (armA, armB, armC, leadSession, perLineFinal) and forms.js (armD).

const ARM_NAMES = ['A', 'B', 'C', 'D'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const dateOf = (id) => (/(\d{4}-\d{2}-\d{2})/.exec(id) || [])[1] || '';
const num = (n) => Number(n).toLocaleString('en-US');
const money = (n) => `$${Number(n).toFixed(4)}`;
const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\s+/g, ' ');
const code = (s) => `\`${String(s).replace(/[`|]/g, '').replace(/\s+/g, ' ')}\``;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const listAnd = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const label = (harness) => String(harness).replace('lcc01-harness-', '');
const version = (s) => { const m = /(\d+)\.(\d+)\.(\d+)/.exec(String(s)); return m ? m.slice(1).map(Number) : null; };
const olderThan = (a, b) => { const x = version(a), y = version(b); return !!x && !!y && (cmp(x[0], y[0]) || cmp(x[1], y[1]) || cmp(x[2], y[2])) < 0; };
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

/** "2026-12-18" as "18 December 2026". */
function longDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
/** The first and the last of a list of dates, as "13 to 18 December 2026". */
function dateRange(dates) {
  const sorted = [...dates].sort();
  const a = sorted[0], b = sorted[sorted.length - 1];
  if (a === b) return longDate(a);
  return a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))} to ${longDate(b)}` : `${longDate(a)} to ${longDate(b)}`;
}

/*
 * A stop reason for the public page. summary.json holds the reason as the harness wrote it, and
 * that text can carry the provider's own error message or a path on the machine that made the
 * run. Neither belongs on this page. So only wording that the harness itself writes is let
 * through; everything else is replaced by a fixed phrase.
 */
function stopText(stop) {
  if (stop === null || stop === undefined || stop === '') return '';
  const s = String(stop);
  // arm D gives up after five failed calls in a row and adds the last failure (forms.js)
  const five = /^five calls in a row failed/.test(s) ? 'five calls in a row failed; ' : '';
  const http = /HTTP (\d{3})(?!\d)/.exec(s);
  if (http) return `${five}the provider answered HTTP ${http[1]}`;
  if (/network:/.test(s)) return `${five}network error`;
  const rest = s.replace(/^five calls in a row failed(; last: )?/, '');
  let m;
  let known = null;
  if (/^(solo|lead|closing) used all its replies without submitting$/.test(rest)) known = rest;
  else if (/^prompt of about \d+ tokens does not fit the context window$/.test(rest)) known = rest;
  else if (/^cap \$\d+\.\d\d reached: /.test(rest)) known = 'the spending cap for the arm was reached';
  else if ((m = /^ledger check failed: (\d+) document\(s\) have no row: /.exec(rest))) known = `ledger check failed: ${m[1]} document(s) have no row`;
  else if (/^cannot run neuralpm: /.test(rest)) known = 'the case-file engine could not be started';
  else if (/^neuralpm case [a-z-]+ failed: /.test(rest)) known = 'the case-file engine reported an error';
  if (known) return `${five}${known}`;
  return `${five}${five ? 'the last failure' : 'the reason'} is not shown here (see the run's summary.json)`;
}

/** Stops with a plain message when a summary lacks something the page needs. */
function checkSummary(id, s) {
  const bad = (what) => { throw new Error(`run folder ${id}: summary.json ${what}`); };
  if (!s || typeof s !== 'object' || Array.isArray(s)) bad('is not a JSON object');
  for (const k of ['harness', 'set', 'model']) if (typeof s[k] !== 'string' || !s[k]) bad(`has no "${k}"`);
  if (!Array.isArray(s.arms) || !s.arms.length) bad('has no "arms" list');
  for (const a of s.arms) {
    if (!a || !ARM_NAMES.includes(a.arm)) bad('has an arm that is not A, B, C or D');
    if (typeof a.pass !== 'boolean') bad(`arm ${a.arm}: "pass" is not true or false`);
    for (const k of ['composite', 'calls', 'max_prompt_tokens', 'cost_usd', 'unsupported_quotes', 'invented_amounts']) {
      if (typeof a[k] !== 'number' || !Number.isFinite(a[k])) bad(`arm ${a.arm}: "${k}" is not a number`);
    }
  }
}

/**
 * Every run folder, as { id, ...summary.json }, in the order of the dates in the folder names.
 * A folder without a date in its name comes last. A folder without a usable summary.json stops
 * the tool: the page says "every saved run", so no folder may be passed over in silence.
 */
function load(runsDir = RUNS) {
  const runs = [];
  for (const d of fs.readdirSync(runsDir)) {
    const dir = path.join(runsDir, d);
    if (!fs.statSync(dir).isDirectory()) continue;
    const file = path.join(dir, 'summary.json');
    if (!fs.existsSync(file)) throw new Error(`run folder ${d} has no summary.json`);
    let s;
    try { s = readJson(file); } catch (e) { throw new Error(`run folder ${d}: summary.json is not valid JSON`); }
    checkSummary(d, s);
    const run = { id: d, ...s };
    run.id = d;
    runs.push(run);
  }
  // plain comparison of the characters, so the order is the same on every machine
  runs.sort((a, b) => cmp(dateOf(a.id) || '9999', dateOf(b.id) || '9999') || cmp(a.id, b.id));
  return runs;
}

/** The rows of an arm D ledger, or null when the run has none. */
function ledgerOf(runsDir, id) {
  const file = path.join(runsDir, id, 'arm-D', 'ledger.jsonl');
  if (!fs.existsSync(file)) return null;
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
}

/**
 * The rows of an arm's usage.jsonl, one per model call, or null when the arm has none. The harness
 * writes usage_kind "reported" when the tokens are the provider's own count, and "worst_case" when
 * the provider gave no count and the harness booked the most the call could have used
 * (lcc01/harness/run.js, callInner).
 */
function usageOf(runsDir, id, arm) {
  const file = path.join(runsDir, id, `arm-${arm}`, 'usage.jsonl');
  if (!fs.existsSync(file)) return null;
  try {
    return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  } catch (e) {
    throw new Error(`run folder ${id}: arm-${arm}/usage.jsonl is not one JSON object per line`);
  }
}
/** The largest prompt the provider itself counted in an arm, or null when its usage log has none. */
function largestReported(usage) {
  const counted = (usage || []).filter((u) => u.usage_kind === 'reported' && typeof u.prompt_tokens === 'number');
  return counted.length ? Math.max(...counted.map((u) => u.prompt_tokens)) : null;
}

/**
 * The largest number of arm C workers that read at the same time in the saved runs. The harness
 * names each call of such a worker "worker<slot>-b<batch>#<reply>" in usage.jsonl; the highest
 * slot is the number of workers. 0 when no arm C usage file is there.
 */
function parallelWorkers(runsDir, rows) {
  let max = 0;
  for (const { run } of rows.filter((x) => x.arm.arm === 'C')) {
    const file = path.join(runsDir, run.id, 'arm-C', 'usage.jsonl');
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const m = /"label":"worker(\d+)-b/.exec(line);
      if (m) max = Math.max(max, Number(m[1]));
    }
  }
  return max;
}

function page(opts = {}) {
  const runsDir = opts.runsDir || RUNS;
  const frozen = readJson(path.join(KIT, 'FROZEN.json'));
  const harnessRecord = readJson(HARNESS_RECORD);
  const pins = fs.existsSync(EXPECTED) ? readJson(EXPECTED) : {};
  const runs = load(runsDir);
  const rows = runs.flatMap((r) => r.arms.map((a) => ({ run: r, arm: a })));
  const dRows = rows.filter((x) => x.arm.arm === 'D');
  const early = dRows.filter((x) => Object.prototype.hasOwnProperty.call(ARM_D_RUNS_BEFORE_THE_FREEZE, x.run.id));
  // the usage log of every arm result, read once
  const usage = new Map(rows.map((x) => [`${x.run.id}/${x.arm.arm}`, usageOf(runsDir, x.run.id, x.arm.arm)]));
  const usageFor = (x) => usage.get(`${x.run.id}/${x.arm.arm}`);
  // "Largest prompt" is max_prompt_tokens in summary.json: the largest prompt_tokens of the arm's
  // calls (run.js). That is the provider's own count, unless the largest call was one the harness
  // booked at its worst case. The cell says so when the usage log does not show the figure as a
  // count the provider reported.
  const largestCell = (x) => {
    const n = num(x.arm.max_prompt_tokens);
    const u = usageFor(x);
    if (!u) return `${n} (no usage log)`;
    return largestReported(u) === x.arm.max_prompt_tokens ? n : `${n} (not the provider's count)`;
  };
  const L = [];
  const p = (s = '') => L.push(s);

  // the models: window and prices as each run recorded them, else from the harness's own table
  // (the two earliest runs did not write them into their summaries). One table row for each
  // model, window and prices; runs of one model that recorded different values get one row each.
  const table = require(path.join(KIT, 'harness', 'run.js')).MODELS;
  const entry = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  const priceText = (pr) => (pr ? `${pr.input} / ${pr.cached} / ${pr.output}` : null);
  const modelNames = [...new Set(runs.map((r) => r.model))];
  const modelRows = new Map();
  for (const r of runs) {
    const t = entry(table, r.model) || {};
    const window = r.model_window ? { value: r.model_window, fromTable: false } : { value: t.window || null, fromTable: !!t.window };
    const price = r.model_prices_usd_per_million ? { value: r.model_prices_usd_per_million, fromTable: false } : { value: t.price || null, fromTable: !!t.price };
    const key = JSON.stringify([r.model, window.value, window.fromTable, priceText(price.value), price.fromTable]);
    const row = modelRows.get(key) || { name: r.model, window, price, runs: 0 };
    row.runs++;
    modelRows.set(key, row);
  }

  const freezeDay = longDate(String(harnessRecord.frozen_on).slice(0, 10));
  const frozenLabel = label(harnessRecord.harness);
  const hashedFiles = Object.keys(harnessRecord.files).length;

  p('# Results: every saved run');
  p();
  p('This file is generated by `node tools/make-results.js` from the saved runs in `lcc01/harness/runs/`. The top of that tool lists every file it reads. Do not edit this file by hand. `npm run check` fails if it is out of date.');
  p();
  p(`Pass rule (lcc01/FROZEN.json): ${frozen.pass_rule}. The score is a number from 0 to 100.`);
  p();
  p(`${plural(runs.length, 'run')}, ${plural(rows.length, 'arm result')}. ${rows.filter((x) => x.arm.pass).length} passed, ${rows.filter((x) => !x.arm.pass).length} failed.`);
  p();

  // ------------------------------------------------------------ who made the runs
  // by hand: "nobody else had repeated any of them" is the project's own statement. It is tied
  // to the day of first publication, so a later repeat by someone else does not make it false.
  const own = runs.filter((r) => PROJECT_RUNS.includes(r.id));
  const notOwn = runs.filter((r) => !PROJECT_RUNS.includes(r.id));
  const gone = PROJECT_RUNS.filter((id) => !runs.some((r) => r.id === id));
  if (own.length) {
    const one = own.length === 1;
    const who = notOwn.length ? `${own.length} of the ${plural(runs.length, 'run')} ${one ? 'was' : 'were'}` : one ? 'The run was' : `All ${own.length} runs were`;
    const dates = own.map((r) => dateOf(r.id)).filter(Boolean);
    const when = dates.length !== own.length ? '' : new Set(dates).size === 1
      ? ` ${one ? 'Its folder name carries' : 'Their folder names carry'} the date ${dateRange(dates)}.`
      : ` The dates in their folder names run from ${dateRange(dates)}.`;
    p(`${who} made by the project itself.${when} When this repository was first published, nobody else had repeated ${one ? 'it' : 'any of them'}.`);
    p();
  }
  if (notOwn.length) {
    const one = notOwn.length === 1;
    p(`${plural(notOwn.length, 'run')} ${one ? 'is' : 'are'} not on the list of the project's own runs in \`tools/make-results.js\`: ${notOwn.map((r) => code(r.id)).join(', ')}. This page shows what ${one ? 'its `summary.json` records' : 'their `summary.json` files record'}. It does not say who made ${one ? 'it' : 'them'}.`);
    p();
  }
  if (gone.length) {
    p(`${plural(gone.length, 'run')} on that list ${gone.length === 1 ? 'is' : 'are'} not in the runs folder: ${gone.map(code).join(', ')}.`);
    p();
  }

  // ------------------------------------------------------------ arm D
  const listed = (set) => Object.values(BEFORE_THE_FREEZE).some((list) => list.includes(set));
  const usedBefore = (set) => {
    if (BEFORE_THE_FREEZE.withModel.includes(set)) return 'yes, with a model';
    if (BEFORE_THE_FREEZE.standInOnly.includes(set)) return 'yes, with the stand-in reader only';
    if (BEFORE_THE_FREEZE.after.includes(set)) return 'no';
    // a set someone added later: say what the record holds and conclude nothing
    const added = (frozen.sets[set] || {}).added_on;
    return added ? `no record; added to FROZEN.json on ${cell(added)}` : 'no record';
  };
  p('## Arm D');
  p();
  if (!dRows.length) {
    p('No saved run has an arm D result.');
    p();
  } else {
    const ledgers = new Map(dRows.map((x) => [x.run.id, ledgerOf(runsDir, x.run.id)]));
    p('| Run | Set | Documents | Arm D run on the set before its code was frozen | Model | Score | Pass | Documents with an accepted form | Model calls | Largest prompt (tokens, provider\'s count) | Booked cost |');
    p('|---|---|---|---|---|---|---|---|---|---|---|');
    // a ledger whose rows are not one per document of the set: an interrupted run, or a set that
    // FROZEN.json does not list. Its cell then counts the documents and names the rows apart.
    const docsOf = (run) => (frozen.sets[run.set] || {}).docs;
    const onePerDoc = (run, led) => {
      const files = new Set(led.map((x) => x.file));
      return typeof docsOf(run) === 'number' && led.length === docsOf(run) && files.size === led.length;
    };
    for (const { run, arm } of dRows) {
      const docs = docsOf(run);
      const led = ledgers.get(run.id);
      const acceptedDocs = led ? new Set(led.filter((x) => x.status === 'accepted').map((x) => x.file)).size : 0;
      const accepted = !led ? 'no ledger'
        : onePerDoc(run, led) ? `${acceptedDocs} of ${docs}`
          : typeof docs === 'number' ? `${acceptedDocs} of ${docs}; ${plural(led.length, 'ledger row')}`
            : `${acceptedDocs}; ${plural(led.length, 'ledger row')}`;
      p(`| ${cell(run.id)} | ${cell(run.set)} | ${docs || 'not in FROZEN.json'} | ${usedBefore(run.set)} | ${cell(run.model)} | ${arm.composite.toFixed(2)} | ${arm.pass ? 'yes' : 'no'} | ${accepted} | ${num(arm.calls)} | ${largestCell({ run, arm })} | ${money(arm.cost_usd)} |`);
    }
    p();

    const noLedger = dRows.filter((x) => !ledgers.get(x.run.id)).map((x) => code(x.run.id));
    const withLedger = dRows.length - noLedger.length;
    const allOnePerDoc = dRows.every((x) => !ledgers.get(x.run.id) || onePerDoc(x.run, ledgers.get(x.run.id)));
    const has = dRows.length === 1 ? (withLedger ? 'The run above has a saved ledger' : 'The run above has no saved ledger')
      : !noLedger.length ? `Each of the ${dRows.length} runs above has a saved ledger`
        : `${withLedger} of the ${dRows.length} runs above ${withLedger === 1 ? 'has' : 'have'} a saved ledger`;
    p(`${has} (\`arm-D/ledger.jsonl\`${withLedger && allOnePerDoc ? ', one row per document' : ''})${noLedger.length && dRows.length > 1 ? `; without one: ${noLedger.join(', ')}` : ''}.${withLedger && !allOnePerDoc ? ' Where a ledger does not hold one row for each document of the set, the column of accepted forms gives the number of its rows as well.' : ''} \`node tools/replay-ledger.js --all\` computes the answer and the score of every run that has a ledger again, without a model, and says whether they are the saved ones.`);
    p();

    // the freeze, and what had been done with each set by then (by hand, see BEFORE_THE_FREEZE)
    const used = BEFORE_THE_FREEZE.withModel.length + BEFORE_THE_FREEZE.standInOnly.length;
    p(`The ${hashedFiles} harness files, arm D's code among them, were hashed on ${freezeDay} (\`lcc01/harness/${path.basename(HARNESS_RECORD)}\`). This page calls that the freeze. By the project's own record (\`docs/PROVENANCE.md\`), arm D had been run on ${plural(used, 'set')} by then: on ${BEFORE_THE_FREEZE.withModel.length} with a model, on ${BEFORE_THE_FREEZE.standInOnly.length} with the stand-in reader only.`);
    p();
    p(`- ${listAnd(BEFORE_THE_FREEZE.withModel)}: a model was run on them in arm D before the freeze.`);
    p(`- ${listAnd(BEFORE_THE_FREEZE.standInOnly)}: no model was run on them in arm D before the freeze. Arm D's checks and rules were run on them with the stand-in reader, which is a program and not a model, and scored against the answer keys (\`lcc01/harness/test.js\`, \`lcc01/harness/TEST_RESULTS.md\`).`);
    p(`- ${listAnd(BEFORE_THE_FREEZE.after)}: generated after the freeze, again by the project's own record.`);
    p();
    const unlisted = [...new Set(dRows.map((x) => x.run.set).filter((set) => !listed(set)))];
    if (unlisted.length) {
      p(`The project's record says nothing about ${listAnd(unlisted.map(code))}. For such a set the column says "no record" and gives the day the set was added to \`lcc01/FROZEN.json\`, if it is listed there.`);
      p();
    }

    // the arm D runs that were made before the freeze (by hand, see ARM_D_RUNS_BEFORE_THE_FREEZE)
    if (early.length) {
      const one = early.length === 1;
      // which harness files ran in an earlier state: those of every such run first, then those of one run only
      const filesOf = (x) => ARM_D_RUNS_BEFORE_THE_FREEZE[x.run.id];
      const common = filesOf(early[0]).filter((f) => early.every((x) => filesOf(x).includes(f)));
      const parts = one ? [listAnd(common.map(code))] : [
        ...(common.length ? [`${listAnd(common.map(code))} for ${early.length === 2 ? 'both runs' : `all ${early.length} runs`}`] : []),
        ...early.map((x) => ({ x, files: filesOf(x).filter((f) => !common.includes(f)) })).filter((e) => e.files.length)
          .map((e) => `${listAnd(e.files.map(code))}${common.length ? ' as well' : ''} for the ${e.x.run.set} run`),
      ];
      const files = parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
      const S = [`By the project's own record, ${early.length} of the runs above ${one ? 'was' : 'were'} made before the freeze: ${listAnd(early.map((x) => code(x.run.id)))}. ${one ? 'It was' : 'They were'} made with earlier states of the harness files that are not published: ${files}. From the forms ${one ? 'that run' : 'those runs'} accepted, the frozen code computes the same answers; \`node tools/replay-ledger.js --all\` checks this.`];
      for (const { run, arm } of early) {
        const pin = (pins.recheck_refused_score || {})[run.id];
        if (typeof pin !== 'number' || pin === arm.composite) continue;
        const left = (ledgers.get(run.id) || []).filter((x) => x.status !== 'accepted').map((x) => code(x.file));
        if (!left.length) continue;
        S.push(`The run on ${run.set} left ${plural(left.length, 'document')} without an accepted form (${left.join(', ')}). The frozen code would accept a form that the run refused, and the answer would then score ${pin.toFixed(2)} in place of ${arm.composite.toFixed(2)} (\`node tools/replay-ledger.js --all --recheck-refused\`). That is a statement about the frozen code, not a second run: the score of the run is ${arm.composite.toFixed(2)}.`);
      }
      p(S.join(' '));
      p();
    }

    // which models ran arm D, and on how many sets
    const byModel = new Map();
    const bySet = new Map();
    for (const { run } of dRows) {
      byModel.set(run.model, (byModel.get(run.model) || 0) + 1);
      bySet.set(run.set, (bySet.get(run.set) || 0) + 1);
    }
    const repeated = [...bySet].filter(([, n]) => n > 1).map(([set, n]) => `${set} (${plural(n, 'run')})`);
    const never = modelNames.filter((name) => !byModel.has(name));
    p(`Read these figures with the limits in the README in mind. Arm D holds code written for this one kind of job; arms A, B and C do not. Arm D was run with ${plural(byModel.size, 'model')}: ${listAnd([...byModel].map(([name, n]) => `${code(name)} (${plural(n, 'run')})`))}. That is ${plural(dRows.length, 'run')} on ${plural(bySet.size, 'set')}${repeated.length ? `; more than one run on ${listAnd(repeated)}` : dRows.length > 1 ? ', one run per set' : ''}. ${never.length ? `The other ${never.length === 1 ? 'model' : 'models'} in this file (${never.map(code).join(', ')}) ${never.length === 1 ? 'was' : 'were'} not run on arm D.` : 'Every model in this file was run on arm D.'}`);
    p();
  }

  // ------------------------------------------------------------ everything
  const finalStage = (run, arm) => {
    if (arm.arm !== 'B' && arm.arm !== 'C') return '-';
    if (run.final_stage === 'per-line' || run.final_stage === 'lead') return run.final_stage;
    // no field: the harness had only the lead before the per-line stage was added
    return run.final_stage === undefined && olderThan(run.harness, FIRST_VERSION_WITH_FINAL_STAGE) ? 'lead' : 'not recorded';
  };
  const undated = runs.filter((r) => !dateOf(r.id));
  p('## All arm results, in date order');
  p();
  p(`The order is that of the dates in the run folder names${undated.length ? `; ${plural(undated.length, 'folder')} without a date in the name ${undated.length === 1 ? 'comes' : 'come'} last` : ''}.`);
  p();
  p('| Run | Harness | Set | Model | Arm | Final stage | Score | Pass | Answer | Unsupported quotes | Invented amounts | Model calls | Largest prompt (tokens, provider\'s count) | Booked cost | Stopped early |');
  p('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const { run, arm } of rows) {
    const answer = arm.answer || (arm.submitted ? 'submitted' : 'not submitted');
    p(`| ${cell(run.id)} | ${cell(label(run.harness))} | ${cell(run.set)} | ${cell(run.model)} | ${arm.arm} | ${finalStage(run, arm)} | ${arm.composite.toFixed(2)} | ${arm.pass ? 'yes' : 'no'} | ${cell(answer)} | ${arm.unsupported_quotes} | ${arm.invented_amounts} | ${num(arm.calls)} | ${largestCell({ run, arm })} | ${money(arm.cost_usd)} | ${cell(stopText(arm.stop))} |`);
  }
  p();

  // by hand: what each arm does (lcc01/harness/run.js and forms.js). The number of workers is counted.
  const workers = parallelWorkers(runsDir, rows);
  p('What each arm does (`lcc01/harness/run.js`, and `lcc01/harness/forms.js` for arm D):');
  p();
  // by hand: the rule of arm A (run.js: windowManager with the limit floor(window x 0.75) less the
  // reply limit, which is 16,384 tokens for every model; estTokens is characters / 4). The largest
  // arm A prompt the provider counted, per model, is read from the usage logs.
  const windowOf = (run) => run.model_window || (entry(table, run.model) || {}).window || null;
  const largestA = new Map();
  for (const x of rows.filter((r) => r.arm.arm === 'A')) {
    const n = largestReported(usageFor(x));
    const w = windowOf(x.run);
    if (n === null || !w) continue;
    const had = largestA.get(x.run.model);
    if (!had || n > had.n) largestA.set(x.run.model, { n, w });
  }
  const shares = modelNames.filter((name) => largestA.has(name)).map((name, i) => {
    const { n, w } = largestA.get(name);
    return `${num(n)}${i ? '' : ' tokens'} for ${code(name)} (${(100 * n / w).toFixed(1)}% of ${i ? '' : 'its window of '}${num(w)})`;
  });
  p(`- A: one model reads the documents and writes the answer in one growing conversation. When the harness's own estimate of the conversation (characters divided by 4) passes 75% of the model's window less 16,384 tokens, the harness removes the oldest file contents from it.${shares.length ? ` By the provider's count, the largest arm A prompt in the saved runs was ${listAnd(shares)}.` : ''}`);
  p('- B: the documents are split into batches. A fresh worker session reads each batch, one batch after another, and records facts in a case file. A final stage then writes the answer from the case file.');
  p(`- C: as B, but several workers read batches at the same time${workers ? ` (up to ${workers} in the saved runs)` : ''}. With the final stage "lead", a reviewer session then decides each contract line before the lead writes the answer.`);
  p('- D: one model call per document fills in a fixed form. The harness checks each form against its document and computes the whole answer from the forms, by rules in code. No model writes the answer.');
  p();
  p('The "Final stage" column says how arms B and C wrote the answer. It does not apply to arms A and D.');
  p();
  p('- lead: one session, the lead, writes the whole answer from the case file. In arm C a reviewer session comes first.');
  p('- per-line: one fresh session per contract line writes that line. A closing session then finishes the lists and submits, and the harness adds the totals up from the lines. In this variant arm C has no reviewer, so arms B and C differ only in how the batches are read.');
  p();
  const unrecorded = new Set(rows.filter((x) => (x.arm.arm === 'B' || x.arm.arm === 'C') && x.run.final_stage === undefined && finalStage(x.run, x.arm) === 'lead').map((x) => x.run.id)).size;
  if (unrecorded) {
    p(`${plural(unrecorded, 'run')} with arms B and C ${unrecorded === 1 ? 'was' : 'were'} made with harness versions older than ${FIRST_VERSION_WITH_FINAL_STAGE}. ${unrecorded === 1 ? 'Its `summary.json` has' : 'Their `summary.json` files have'} no \`final_stage\` field. The column says "lead" for ${unrecorded === 1 ? 'it' : 'them'}, because the per-line stage did not exist before ${FIRST_VERSION_WITH_FINAL_STAGE} (\`lcc01/harness/run.js\`, the note on ${FIRST_VERSION_WITH_FINAL_STAGE}).`);
    p();
  }
  // by hand: the engine (the harness calls it neuralpm) is not published
  p('Arms B and C need a case-file engine that is not in this repository, so their runs cannot be repeated from it.');
  p();
  // the calls the provider gave no count for, which the harness booked at their worst case
  // (run.js: the request's characters / 3 as prompt tokens, the reply limit as completion tokens)
  const total = rows.reduce((s, x) => s + x.arm.cost_usd, 0);
  const worst = rows.flatMap((x) => usageFor(x) || []).filter((u) => u.usage_kind === 'worst_case');
  const worstCost = worst.reduce((s, u) => s + (Number(u.cost_usd) || 0), 0);
  const allCut = worst.every((u) => /^cut/.test(String(u.finish || '')));
  const oneWorst = worst.length === 1;
  const worstText = !worst.length ? '' : ` For ${plural(worst.length, 'call')} the provider gave no count${allCut ? `, because the stream was cut` : ''}. The harness booked ${oneWorst ? 'it' : 'them'} at a worst case: the request's characters divided by 3 as prompt tokens, and the longest reply allowed as completion tokens. ${oneWorst ? 'That booking comes' : 'Those bookings come'} to $${worstCost.toFixed(4)} of the $${total.toFixed(2)}.`;
  p(`"Booked cost" is the harness's own count: the tokens the provider reported for each call, times the prices the harness had on file for the model. The cost is not a figure read from the provider.${worstText} "Unsupported quotes" and "invented amounts" are counted by the grader; one of either fails the run whatever the score.`);
  p();
  p('"Stopped early" gives the reason the harness recorded, in short. Where a provider refused a call, only the HTTP status code is shown; the provider\'s own message is not repeated on this page.');
  p();
  const versions = new Set(runs.map((r) => r.harness)).size;
  const earlyLabels = [...new Set(early.map((x) => label(x.run.harness)))];
  p(`${versions > 1 ? `The harness changed between runs: the "Harness" column shows ${versions} versions.` : 'The "Harness" column shows the version of the harness.'} Scores from different harness versions, different sets or different models are not a controlled comparison.${early.length ? ` The column gives the version name the code carried during the run. The ${plural(early.length, 'arm D run')} made before the freeze (see "Arm D" above) ${early.length === 1 ? 'carries' : 'carry'} the label ${listAnd(earlyLabels)}, but ran before the ${frozenLabel} files were hashed.` : ''}`);
  p();

  // ------------------------------------------------------------ cost
  // by hand: that the prices of the project's own runs were the models' list prices rests on the
  // note above MODELS in lcc01/harness/run.js. That an AI coding agent wrote the code and made
  // the runs, and that its cost is in no run folder, is the project's own statement (README).
  p('## Cost');
  p();
  p(`Booked cost of all ${plural(rows.length, 'arm result')} together: $${total.toFixed(2)}. This is the harness's own booking for the saved runs, at the prices each run had on file for its model; for the project's own runs these were the models' list prices. It is not the provider's bill. It leaves out the cost of the AI coding agent that wrote the code and made the runs.`);
  p();
  // a model whose arm results are all booked at $0, and every run of which recorded prices of 0
  const recordedFree = (r) => {
    const pr = r.model_prices_usd_per_million;
    return !!pr && typeof pr === 'object' && ['input', 'cached', 'output'].every((k) => pr[k] === 0);
  };
  const free = modelNames.map((name) => ({ name, runs: runs.filter((r) => r.model === name), rows: rows.filter((x) => x.run.model === name) }))
    .filter((f) => f.runs.every(recordedFree) && f.rows.every((x) => x.arm.cost_usd === 0));
  for (const f of free) {
    const oneRun = f.runs.length === 1;
    p(`${f.rows.length === 1 ? 'The arm result' : `The ${f.rows.length} arm results`} of ${code(f.name)} ${f.rows.length === 1 ? 'is' : 'are'} booked at $0 because ${oneRun ? 'the one run of that model' : `each of the ${f.runs.length} runs of that model`} recorded prices of $0.`);
    p();
  }

  // ------------------------------------------------------------ sets and models
  p('## Sets');
  p();
  p('| Set | Documents | Lines to settle | Estimated tokens | Added to FROZEN.json |');
  p('|---|---|---|---|---|');
  for (const [name, s] of Object.entries(frozen.sets)) p(`| ${name} | ${s.docs} | ${s.lines} | ${num(s.est_tokens)} | ${s.added_on || frozen.frozen_on} |`);
  p();
  // by hand, see DOCS_IN_PROVIDER_TOKENS; the window is the one the runs of that model recorded
  const known = runs.find((r) => r.model === DOCS_IN_PROVIDER_TOKENS.model && windowOf(r));
  const inProviderTokens = !known ? '' : (() => {
    const { model, docs, low, high } = DOCS_IN_PROVIDER_TOKENS;
    const w = windowOf(known);
    const pct = (n) => Math.round(100 * n / w);
    return ` For ${code(model)} the provider's own counts point to roughly ${num(low)} to ${num(high)} of its tokens for the ${docs} documents of a set, ${pct(low)}% to ${pct(high)}% of its window of ${num(w)} (README, "What this shows, and what it does not", item 6).`;
  })();
  p(`"Estimated tokens" is the generator's estimate for the whole corpus: characters divided by 4. It is not a count by any model's tokenizer, so do not compare it directly with the windows below, which are in each model's own tokens.${inProviderTokens}`);
  p();
  p('## Models, as the runs recorded them');
  p();
  p('| Model | Context window (tokens) | USD per million tokens: input / cached / output | Runs |');
  p('|---|---|---|---|');
  let marked = false;
  // the rows of one model together, models in the order of their first run
  for (const m of modelNames.flatMap((name) => [...modelRows.values()].filter((x) => x.name === name))) {
    const mark = (x) => { if (!x.fromTable) return ''; marked = true; return ' *'; };
    p(`| ${cell(m.name)} | ${m.window.value ? num(m.window.value) + mark(m.window) : 'not recorded'} | ${m.price.value ? cell(priceText(m.price.value)) + mark(m.price) : 'not recorded'} | ${m.runs} |`);
  }
  p();
  // the line must not begin with the asterisk: Markdown would show it as a list item
  if (marked) { p('Values marked * come from the model table in `lcc01/harness/run.js`; the summaries of those runs did not record them.'); p(); }
  const split = modelNames.filter((name) => [...modelRows.values()].filter((m) => m.name === name).length > 1);
  if (split.length) {
    p(`${listAnd(split.map(code))} ${split.length === 1 ? 'has' : 'have'} more than one row: the runs of ${split.length === 1 ? 'that model' : 'each of these models'} did not all record the same window and prices.`);
    p();
  }
  // by hand: that the names of the project's own runs are the provider's identifiers of those days.
  // Whether a model was run on every arm and every set is counted.
  const sets = [...new Set([...Object.keys(frozen.sets), ...runs.map((r) => r.set)])];
  const everywhere = modelNames.filter((name) => sets.every((set) => ARM_NAMES.every((arm) => rows.some((x) => x.run.model === name && x.run.set === set && x.arm.arm === arm))));
  p(`Model names are as the \`summary.json\` of each run recorded them. For the project's own runs they are the identifiers the provider used on the days of the runs. They are given to say what was run, not to rank the models: ${everywhere.length ? `only ${listAnd(everywhere.map(code))} ${everywhere.length === 1 ? 'was' : 'were'} run on every arm and every set` : 'no model was run on every arm and every set'}.`);
  p();
  return { text: L.join('\n'), runs: runs.length, armResults: rows.length };
}

/** The whole page as one string. build() reads lcc01/harness/runs/; build({ runsDir }) reads another folder. */
function build(opts) {
  return page(opts).text;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) { console.log(HELP); process.exit(0); }
  const unknown = args.filter((a) => a !== '--check');
  if (unknown.length) { console.error(`unknown option ${unknown[0]}\n${USAGE}\nnode tools/make-results.js --help says more.`); process.exit(2); }
  let made;
  try { made = page(); } catch (e) { console.error(`error: ${e.message}`); process.exit(1); }
  const counted = `${plural(made.runs, 'saved run')}, ${plural(made.armResults, 'arm result')}`;
  if (args.includes('--check')) {
    const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : null;
    if (now === made.text) { console.log(`docs/RESULTS.md is up to date: it is the page this tool writes from the ${counted}`); process.exit(0); }
    if (now === null) { console.log('docs/RESULTS.md is missing: run node tools/make-results.js'); process.exit(1); }
    const a = now.split('\n'), b = made.text.split('\n');
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    console.log(`docs/RESULTS.md is not the page this tool writes from the ${counted}; the first difference is in line ${i + 1}. Run node tools/make-results.js`);
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, made.text);
  console.log(`wrote docs/RESULTS.md from the ${counted}`);
}

module.exports = { build, load, OUT, stopText };
