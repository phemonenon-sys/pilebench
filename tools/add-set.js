#!/usr/bin/env node
'use strict';
/*
 * Adds a set you generated to the kit's hash record, lcc01/FROZEN.json.
 *
 *   node tools/add-set.js --set lcc01/out/seed-8-600
 *   node tools/add-set.js --set lcc01/out/seed-8-600 --dry-run     print the entry, write nothing
 *   node tools/add-set.js --help
 *
 * Do this BEFORE you make a run on the set. When a run ends, the harness writes the sha256 of
 * lcc01/FROZEN.json, as the file is at that moment, into the run's summary.json. The check
 * (tools/verify-frozen.js) refuses a run whose record does not list the run's own set. A run that
 * ended before its set was added has to be made again.
 *
 * Options
 *   --set <folder>       the set, a folder lcc01/out/seed-<n>-<docs> written by
 *                        node lcc01/generate.js --seed <n> --docs <docs>                (required)
 *   --date YYYY-MM-DD    the date to write as added_on (default: today's date, UTC)
 *   --note "<text>"      your own sentence for the entry's note, in place of the usual one
 *   --dry-run            do every check and print the entry, but write nothing
 *   --help, -h           print this text
 *
 * How the entry is made, from the set's own files
 *   manifest_sha256      the sha256 of manifest.json
 *   corpus_sha256        corpus_sha256 as manifest.json gives it
 *   brief_sha256         the sha256 of public/BRIEF.md
 *   answer_key_sha256    the sha256 of hidden/answer_key.json
 *   docs, lines          docs and lines in hidden/stats.json
 *   est_tokens           est_tokens_chars_div_4 in hidden/stats.json
 *   added_on             the date
 *   note                 that this tool added the set, and what it checked first
 * The entries of the sets already listed follow the same rules; tools/verify-frozen.js compares
 * the first seven fields of every listed set with the set's files each time it runs.
 *
 * The entry goes after the last set. The file keeps its layout (JSON with two-space indents and
 * one final newline) and no other line changes, so the file as it was before can still be rebuilt
 * by cutting the list of sets back.
 *
 * It refuses, and writes nothing, when
 *   - the folder is not a generated set directly under lcc01/out/, or its name is not
 *     seed-<n>-<docs> with the seed and the number of documents its manifest states;
 *   - the set is already listed;
 *   - lcc01/FROZEN.json is not in its layout;
 *   - the check of tools/verify-frozen.js would report a problem with the entry in place;
 *   - the kit's self-check (node lcc01/selfcheck.js --set <folder>) does not pass on the set.
 *
 * Exit code 0 when the entry was written, or printed with --dry-run. 1 when it refused. 2 for a
 * wrong option. Node 18 or later, no packages.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { verify, KIT, EXPECTED, deriveSetEntry, recordText, cutBack, SET_NAME } = require('./verify-frozen');

const ROOT = path.resolve(__dirname, '..');
const FROZEN = path.join(KIT, 'FROZEN.json');
const OUT = path.join(KIT, 'out');
const USAGE = 'usage: node tools/add-set.js --set lcc01/out/seed-<n>-<docs> [--date YYYY-MM-DD] [--note "<text>"] [--dry-run]\n       node tools/add-set.js --help';
// the parts of a generated set that the entry is made from
const NEEDED = ['manifest.json', 'public/BRIEF.md', 'public/corpus', 'hidden/answer_key.json', 'hidden/stats.json'];
// the counts in tools/expected.json that change when a run is added
const RUN_COUNTS = ['runs', 'arm_results', 'arm_d_ledgers'];

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const isHash = (s) => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
const isCount = (n) => Number.isInteger(n) && n > 0;

function wrongOption(msg) { console.error(`error: ${msg}\n${USAGE}`); process.exit(2); }
function refuse(msg, detail = [], last = 'Nothing was written.') {
  console.error(`refused: ${msg}`);
  for (const d of detail) console.error(`    ${d}`);
  console.error(last);
  process.exit(1);
}

function parse(argv) {
  const o = { dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = () => { if (i + 1 >= argv.length) wrongOption(`${k} needs a value`); return argv[++i]; };
    if (k === '--set') o.set = v();
    else if (k === '--date') o.date = v();
    else if (k === '--note') o.note = v();
    else if (k === '--dry-run') o.dryRun = true;
    else if (k === '--help' || k === '-h') o.help = true;
    else wrongOption(`unknown option ${k}`);
  }
  return o;
}

function main() {
  const o = parse(process.argv.slice(2));
  if (o.help) {
    // the comment at the top of this file is the help text
    const head = /\/\*\n([\s\S]*?)\n \*\//.exec(fs.readFileSync(__filename, 'utf8').replace(/\r\n/g, '\n'))[1];
    console.log(head.split('\n').map((l) => l.replace(/^ \* ?/, '')).join('\n'));
    process.exit(0);
  }
  if (!o.set) wrongOption('--set is required');
  const date = o.date === undefined ? new Date().toISOString().slice(0, 10) : o.date;
  const asDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
  if (!asDate || Number.isNaN(asDate.getTime()) || asDate.toISOString().slice(0, 10) !== date) wrongOption(`--date needs a real date written as YYYY-MM-DD, not "${date}"`);
  if (o.note !== undefined && !o.note.trim()) wrongOption('--note needs a text');

  // ---------------------------------------------------------------- the folder
  // a path is read from where you stand; if nothing is there, from the repository root
  let dir = path.resolve(o.set);
  if (!fs.existsSync(dir) && fs.existsSync(path.resolve(ROOT, o.set))) dir = path.resolve(ROOT, o.set);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) refuse(`${o.set} is not a folder`);
  const name = path.relative(OUT, dir);
  if (!name || name.startsWith('..') || path.isAbsolute(name) || /[\\/]/.test(name)) {
    refuse(`${o.set} is not a set folder directly under lcc01/out/`, ['Generate the set there: node lcc01/generate.js --seed <n> --docs <docs> writes lcc01/out/seed-<n>-<docs>.']);
  }
  const shown = `lcc01/out/${name}`;
  const m = SET_NAME.exec(name);
  if (!m) refuse(`${shown}: the name of a set folder is seed-<n>-<docs>, as lcc01/generate.js writes it`);
  const lacking = NEEDED.filter((rel) => !fs.existsSync(path.join(dir, rel)));
  if (lacking.length) refuse(`${shown} is not a generated set: ${lacking.join(', ')} ${lacking.length === 1 ? 'is' : 'are'} missing`, [`Generate it with: node lcc01/generate.js --seed ${m[1]} --docs ${m[2]}`]);
  let derived;
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    derived = deriveSetEntry(dir);
  } catch (e) {
    refuse(`${shown}: manifest.json or hidden/stats.json cannot be read as JSON`);
  }
  if (manifest.seed !== Number(m[1]) || manifest.docs !== Number(m[2])) {
    refuse(`${shown}: its manifest.json states seed ${manifest.seed} and ${manifest.docs} documents, so the folder should be called seed-${manifest.seed}-${manifest.docs}`);
  }
  const unusable = Object.entries(derived).filter(([k, v]) => (k.endsWith('_sha256') ? !isHash(v) : !isCount(v))).map(([k]) => k);
  if (unusable.length) refuse(`${shown}: its files give no usable value for ${unusable.join(', ')}`);

  // ---------------------------------------------------------------- the record
  if (!fs.existsSync(FROZEN)) refuse('lcc01/FROZEN.json is missing');
  const oldText = fs.readFileSync(FROZEN, 'utf8');
  let frozen;
  try { frozen = JSON.parse(oldText); } catch (e) { refuse('lcc01/FROZEN.json cannot be read as JSON'); }
  if (frozen === null || typeof frozen !== 'object' || frozen.sets === null || typeof frozen.sets !== 'object' || Array.isArray(frozen.sets)) refuse('lcc01/FROZEN.json has no list "sets"');
  const listed = Object.keys(frozen.sets);
  if (listed.includes(name)) refuse(`${name} is already listed in lcc01/FROZEN.json (set ${listed.indexOf(name) + 1} of ${listed.length})`, ['An entry that is there is not changed. To see whether the set still fits it: node tools/verify-frozen.js']);
  if (oldText !== recordText(frozen)) {
    refuse(oldText.replace(/\r\n/g, '\n') === recordText(frozen)
      ? 'lcc01/FROZEN.json has CRLF line endings. Its layout has LF; a Git checkout that converts line endings gives this result'
      : 'lcc01/FROZEN.json is not in its layout (JSON with two-space indents and one final newline), so its earlier states could not be rebuilt after a change',
    ['node tools/verify-frozen.js says more.']);
  }

  // ---------------------------------------------------------------- the entry and the new text
  const note = o.note !== undefined ? o.note : 'Added with tools/add-set.js after selfcheck.js passed on the set (all checks pass). The kit files above matched their hashes on that day.';
  const entry = { ...derived, added_on: date, note };
  const next = { ...frozen, sets: { ...frozen.sets, [name]: entry } };
  const newText = recordText(next);
  // the file as it is now must come back when the new one is cut back to the sets it lists now
  if (recordText(cutBack(next, listed.length)) !== oldText) refuse('the new file would not give the present file back when cut back to its present sets. This is an error in tools/add-set.js');

  // ---------------------------------------------------------------- the checks
  const would = verify(KIT, EXPECTED, { frozenText: newText });
  if (!would.ok) {
    const now = verify(KIT, EXPECTED);
    const already = would.problems.filter((p) => now.problems.includes(p));
    const fresh = would.problems.filter((p) => !now.problems.includes(p));
    const detail = [];
    if (already.length) detail.push(`${plural(already.length, 'problem is', 'problems are')} there now, before any change (node tools/verify-frozen.js shows ${already.length === 1 ? 'it' : 'them'}):`, ...already.map((p) => `  ${p}`));
    if (fresh.length) detail.push(`${plural(fresh.length, 'problem', 'problems')} would be there with the entry for ${name} in place:`, ...fresh.map((p) => `  ${p}`));
    // a run on this very set that ended before the set was listed (the exact wording of tools/verify-frozen.js)
    if (would.problems.some((p) => p.startsWith('saved run ') && (p.includes(`its own set ${name}. `) || p.includes(`its set ${name} is not listed `)))) detail.push(`A run on ${name} that ended before the set was listed cannot be kept. Take its folder out of lcc01/harness/runs/, add the set, then make the run again.`);
    refuse(`with the entry for ${name} in place, the check of tools/verify-frozen.js would report ${plural(would.problems.length, 'problem')}`, detail);
  }
  console.log(`check        with the entry in place, tools/verify-frozen.js finds no problem (sets ${would.counts.sets.match} of ${would.counts.sets.of}, ${would.counts.sets.files_hashed} files hashed)`);

  const selfcheck = spawnSync(process.execPath, [path.join(KIT, 'selfcheck.js'), '--set', dir], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (selfcheck.status !== 0) {
    const out = `${selfcheck.stdout || ''}${selfcheck.stderr || ''}`.trim().split('\n');
    const failed = out.filter((l) => /^FAIL/.test(l));
    refuse(`the kit's self-check does not pass on ${name} (node lcc01/selfcheck.js --set ${shown} ended with code ${selfcheck.status})`, failed.length ? failed : out.slice(-8));
  }
  console.log(`self-check   node lcc01/selfcheck.js --set ${shown} passes`);

  console.log(`\nThe entry for ${name}, set ${listed.length + 1} in lcc01/FROZEN.json:\n`);
  console.log(JSON.stringify({ [name]: entry }, null, 2).split('\n').slice(1, -1).join('\n'));

  if (o.dryRun) {
    console.log('\nDry run: nothing was written. Leave out --dry-run to append this entry to lcc01/FROZEN.json.');
    process.exit(0);
  }

  // ---------------------------------------------------------------- write, then check the file on disk
  try { fs.writeFileSync(FROZEN, newText); } catch (e) { refuse(`lcc01/FROZEN.json could not be written (${e.code || e.message})`); }
  const after = verify(KIT, EXPECTED);
  if (!after.ok) {
    fs.writeFileSync(FROZEN, oldText);
    refuse('after the entry was written, node tools/verify-frozen.js reported a problem', after.problems, 'lcc01/FROZEN.json was put back as it was.');
  }
  console.log(`\nwritten      lcc01/FROZEN.json now lists ${plural(listed.length + 1, 'set')}. The lines of its first ${listed.length} are as they were.`);
  console.log(`             node tools/verify-frozen.js passes on it: sets ${after.counts.sets.match} of ${after.counts.sets.of}.`);

  const expected = fs.existsSync(EXPECTED) ? JSON.parse(fs.readFileSync(EXPECTED, 'utf8')) : {};
  const countKeys = RUN_COUNTS.filter((k) => k in expected);
  console.log([
    '',
    'What to do next',
    `  1. Make the run on the set, for example with`,
    `       node tools/run-model.js --set ${shown} --url <URL> --model-id <name> --window <tokens>`,
    '     (the comment at the top of tools/run-model.js explains the options; --window is the',
    "     model's context window, needed for a model the harness does not know). Do not change",
    '     lcc01/FROZEN.json while a run is in progress: when the run ends, the harness writes the',
    "     sha256 of this file into the run's summary.json.",
    '  2. Copy the run folder (tools/run-model.js writes it under runs-local/) into',
    '     lcc01/harness/runs/, without its arm-*/workspace/ folders: they hold a copy of the',
    "     set's public files. arm-D/transcripts/ is optional: it holds the text of every document",
    '     and the replies the checks refused. Keep only the files you want to publish;',
    '     node tools/replay-ledger.js --recheck-refused reads those of the documents the run refused.',
    `  3. Change the counts in tools/expected.json${countKeys.length ? ` (${countKeys.join(', ')})` : ''} to the new numbers.`,
    '  4. node tools/make-results.js',
    '  5. node tools/check.js',
  ].join('\n'));
}

if (require.main === module) main();

module.exports = { main };
