#!/usr/bin/env node
'use strict';
/*
 * Runs the tests of the harness that need nothing but Node.
 *
 *   node tools/test.js            every selected test
 *   node tools/test.js --quick    leaves out the slowest one (named below)
 *   node tools/test.js --help     prints this text and today's numbers; -h does the same
 *
 * The harness has one test file, lcc01/harness/test.js. Most of its tests need the case-file
 * engine that arms B and C use. That engine is not in this repository, and without it those
 * tests fail. This script selects the other tests by the way their names begin: arm D, the
 * forms, the rules in code, the ledger check, key handling, and five checks of arm A and of the
 * harness itself. tools/expected.json states how many tests the selection must find ("tests").
 * Another number is a problem: the selection then no longer fits the test names.
 *
 * --quick leaves out the test whose name begins "arm D, fake model, every 600-document set". It
 * runs arm D with the stand-in reader on the sets the test file names. Those are not all the
 * 600-document sets of the kit; the output names the ones it ran and the ones it did not.
 * node tools/check.js runs the stand-in reader on every set.
 *
 * It starts the unchanged test file with its own --only option, so lcc01/harness/TEST_RESULTS.md
 * (the record of the last full run, engine included) is left alone. The test file writes its run
 * folders to the system's temporary folder. This script gives it a new folder there and removes
 * that folder afterwards, also when the test file breaks off.
 *
 * Exit code 0 when every selected test passes and their number is the expected one. 1 when a
 * test fails, the number differs or the test file does not finish. 2 for an unknown option.
 * It calls no model. Node 18 or later, no packages.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SUITE = path.join(ROOT, 'lcc01', 'harness', 'test.js');
const FROZEN = path.join(ROOT, 'lcc01', 'FROZEN.json');
const EXPECTED = path.join(__dirname, 'expected.json');
const USAGE = 'usage: node tools/test.js [--quick]';
// how the names of the tests begin that never start the engine
const ENGINE_FREE = [
  'a real endpoint is refused',
  'reads outside the corpus',
  'a long lead conversation',
  'per-line routing:',
  "a session's reminder follows",
  'arm D',
  '--env-stdin',
  'forms:',
  'rules in code:',
];
const PATTERN = `^(${ENGINE_FREE.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`;
// the selected tests that the test file's own --quick option leaves out, by how their names begin
const LEFT_OUT_BY_QUICK = ['arm D, fake model, every 600-document set'];
const MINUTES = 10;   // the test file is stopped if it has not finished by then

const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return undefined; } };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// The last lines a program printed. Left out: the lines of a stack trace ("at ..."), the line
// that names the Node version, and the line of ^ marks under an error. So when the test file
// cannot load, the error itself (for example "SyntaxError: ...") is among the lines shown.
const lastLines = (text, n = 3) => String(text).split(/\r?\n/).map((l) => l.trim())
  .filter((l) => l && !/^at /.test(l) && !/^Node\.js v\d/.test(l) && !/^\^+$/.test(l)).slice(-n).join(' / ') || 'it printed nothing';

/** The number of selected tests that tools/expected.json states, or null when it states none. */
function pinnedTests() {
  const e = readJson(EXPECTED);
  return e && Number.isInteger(e.tests) && e.tests > 0 ? e.tests : null;
}

/** The number of tests the harness test file names, counted in its text. Null when it cannot be read. */
function testsInFile() {
  try { return (fs.readFileSync(SUITE, 'utf8').match(/^\s*await test\(/gm) || []).length; } catch (e) { return null; }
}

/*
 * run({ quick, echo, tmp }) starts the test file and returns
 *   ok                 true when there is no problem
 *   problem            one sentence, or null
 *   passed, ran        the numbers in the test file's last line "n of m tests passed"; 0 and 0
 *                      when it printed no such line
 *   finished           whether it printed that line
 *   expected           the number of tests that had to run, or null when tools/expected.json
 *                      states none: "tests", less the tests --quick leaves out
 *   pinned             "tests" in tools/expected.json, or null
 *   failed             the names of the tests marked FAIL
 *   tests_in_file      the number of tests the test file names, or null
 *   left_out_by_quick  the beginnings of the names of the tests --quick left out; empty without it
 *   status             the exit code of the test file
 *   output             everything the test file printed
 *   leftover           null, or why the temporary folder made here could not be removed
 * echo: print the test file's output as well. tmp: a folder for the test file's temporary files;
 * the caller removes it. Without tmp a new folder is made and removed here.
 */
function run({ quick = false, echo = true, tmp = null } = {}) {
  const own = !tmp;
  if (own) tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcc01-test-'));
  let r;
  let leftover = null;
  try {
    const env = {};
    for (const [k, v] of Object.entries(process.env)) if (!/^(tmp|temp|tmpdir)$/i.test(k)) env[k] = v;
    Object.assign(env, { TMP: tmp, TEMP: tmp, TMPDIR: tmp });
    const args = [SUITE, '--only', PATTERN];
    if (quick) args.push('--quick');
    r = spawnSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env, timeout: MINUTES * 60000 });
  } finally {
    if (own) {
      try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (e) { leftover = e.message; }
      if (!leftover && fs.existsSync(tmp)) leftover = 'it is still there';
    }
  }
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  if (echo) process.stdout.write(out);
  const m = /^(\d+) of (\d+) tests passed/m.exec(out);
  const passed = m ? Number(m[1]) : 0;
  const ran = m ? Number(m[2]) : 0;
  const lines = out.split(/\r?\n/);
  const failed = lines.filter((l) => l.startsWith('FAIL  ')).map((l) => l.slice(6));
  const pinned = pinnedTests();
  const expected = pinned === null ? null : pinned - (quick ? LEFT_OUT_BY_QUICK.length : 0);
  const last = lastLines(out);
  let problem = null;
  if (r.error && r.error.code === 'ETIMEDOUT') problem = `the test file had not finished after ${MINUTES} minutes and was stopped`;
  else if (r.error) problem = `the test file could not be started: ${r.error.message}`;
  else if (!m) problem = `the test file did not finish (exit code ${r.status}): it printed no line "n of m tests passed". Its last lines: ${last}`;
  else if (passed !== ran) problem = `${ran - passed} of ${ran} tests failed`;
  else if (r.status !== 0) problem = `${passed} of ${ran} tests passed, but the test file ended with exit code ${r.status}`;
  else if (expected === null) problem = `${ran} tests ran and passed, but tools/expected.json has no usable "tests" (a whole number above 0), so their number was not compared`;
  else if (ran !== expected) problem = `${ran} tests ran, ${expected} expected (tools/expected.json states ${pinned}${quick ? `, and --quick leaves out ${LEFT_OUT_BY_QUICK.length}` : ''}): the selection in tools/test.js no longer fits the test names`;
  if (!problem && leftover) problem = `the tests passed, but the temporary folder ${tmp} could not be removed: ${leftover}`;
  return {
    ok: !problem, problem, passed, ran, finished: !!m, expected, pinned, failed, tests_in_file: testsInFile(),
    left_out_by_quick: quick ? LEFT_OUT_BY_QUICK.slice() : [], status: r.status, output: out, leftover,
  };
}

/** What the command line prints after the test file's own output. Every number comes from a file or from the run. */
function closing(r) {
  const L = [];
  if (r.ok) L.push(`OK: ${plural(r.ran, 'test')} ran and passed. tools/expected.json states ${r.pinned}${r.left_out_by_quick.length ? `, and --quick leaves out ${r.left_out_by_quick.length}` : ''}.`);
  else L.push(`PROBLEM: ${r.problem}`);
  L.push('');
  if (r.tests_in_file !== null && r.pinned !== null) {
    L.push(`The harness test file names ${plural(r.tests_in_file, 'test')}. tools/expected.json states that this script selects ${r.pinned} of them.`);
    L.push(`The other ${r.tests_in_file - r.pinned} need the case-file engine that arms B and C use. It is not in this repository, so they are not run here.`);
  }
  if (r.left_out_by_quick.length) L.push(`--quick left out ${plural(r.left_out_by_quick.length, 'selected test')}: the one whose name begins "${r.left_out_by_quick.join('", and the one whose name begins "')}".`);
  // the test that runs whole sets says in its own output which sets it ran
  const slow = /^PASS  (arm D, fake model, every (\d+)-document set)[^\n]*\(([^()\n]*)\)\s*$/m.exec(r.output);
  if (slow) {
    const ranSets = slow[3].split(',').map((s) => s.trim().split(' ')[0]).filter(Boolean);
    const frozen = readJson(FROZEN);
    const sets = frozen && frozen.sets && typeof frozen.sets === 'object' ? frozen.sets : null;
    const sameSize = sets ? Object.keys(sets).filter((k) => sets[k] && sets[k].docs === Number(slow[2])) : [];
    const notRun = sameSize.filter((s) => !ranSets.includes(s));
    L.push(`The test named "${slow[1]}" ran ${plural(ranSets.length, 'set')}: ${ranSets.join(', ')}.`);
    if (notRun.length) L.push(`lcc01/FROZEN.json names ${plural(sameSize.length, `set of ${slow[2]} documents`, `sets of ${slow[2]} documents`)}. This test does not run ${notRun.join(' and ')}. node tools/check.js runs the stand-in reader on every set.`);
  }
  return L;
}

function help() {
  // the comment at the top of this file is the help text
  const head = /\/\*\n([\s\S]*?)\n \*\//.exec(fs.readFileSync(__filename, 'utf8').replace(/\r\n/g, '\n'))[1];
  const text = head.split('\n').map((l) => l.replace(/^ \* ?/, '')).join('\n');
  const total = testsInFile();
  const pinned = pinnedTests();
  const today = [
    total === null ? 'lcc01/harness/test.js cannot be read' : `lcc01/harness/test.js names ${plural(total, 'test')}`,
    pinned === null ? 'tools/expected.json states no number of selected tests' : `tools/expected.json states that ${pinned} are selected, ${pinned - LEFT_OUT_BY_QUICK.length} with --quick`,
  ];
  return `${USAGE}\n\n${text}\n\nToday: ${today.join('; ')}.`;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) { console.log(help()); process.exit(0); }
  const unknown = args.filter((a) => a !== '--quick');
  if (unknown.length) { console.error(`unknown option ${unknown[0]}\n${USAGE}\nnode tools/test.js --help says more.`); process.exit(2); }
  const r = run({ quick: args.includes('--quick') });
  console.log(`\n${closing(r).join('\n')}`);
  process.exitCode = r.ok ? 0 : 1;
}

module.exports = { run, closing, lastLines, PATTERN, LEFT_OUT_BY_QUICK };
