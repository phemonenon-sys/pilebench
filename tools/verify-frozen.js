#!/usr/bin/env node
'use strict';
/*
 * Checks that the frozen files in lcc01/ are the files their hash records describe, and that the
 * two hash records are the ones pinned in tools/expected.json.
 *
 *   node tools/verify-frozen.js
 *   node tools/verify-frozen.js --help
 *
 * What it checks. Every sha256 is computed from the bytes on disk.
 *   1. The two hash records themselves, against tools/expected.json:
 *      - lcc01/FROZEN.json, cut back to its first seven sets, must have the pinned sha256
 *        (kit_record_first_seven_sets_sha256). A change to any line that was published with those
 *        seven sets fails, also when a file and its hash line were changed together. A set
 *        appended after them does not fail.
 *      - lcc01/FROZEN.json must be in the layout tools/add-set.js writes: JSON with two-space
 *        indents and one final newline. Earlier states of the file are rebuilt in that layout.
 *      - lcc01/harness/FROZEN-x.y.z.json, the newest version, must have the pinned sha256
 *        (harness_record_sha256).
 *   2. The kit files named in lcc01/FROZEN.json under "kit": generate.js, grade.js, selfcheck.js,
 *      README.md.
 *   3. Every set named in lcc01/FROZEN.json under "sets": its manifest.json, brief and answer key
 *      against the entry; every file its manifest lists against the manifest; the corpus hash;
 *      docs, lines and est_tokens against the set's hidden/stats.json; and that no file is extra
 *      or missing. Changed, missing and extra files are named.
 *   4. The harness files named in the newest lcc01/harness/FROZEN-x.y.z.json.
 *   5. Two values in lcc01/harness/runs/<run>/summary.json, for every saved run:
 *      - its corpus hash must be the hash of the run's set in FROZEN.json;
 *      - the hash of FROZEN.json that the harness wrote down when the run ended (kit_frozen_sha256)
 *        must be the hash of the present file cut back to its first n sets. For a run named in
 *        tools/expected.json (sets_listed_when_the_run_ended), n must be the number given there.
 *        For any other run, those n sets must include the run's own set. A hash that fits no n is
 *        a problem. So is a run that is named there and has no summary.json.
 *
 * A file is said to differ by line endings only when its bytes, with CRLF replaced by LF, have
 * exactly the recorded sha256.
 *
 * What has no hash record and is NOT checked: everything else in a saved run (answers, ledgers,
 * transcripts, the rest of its summary.json), lcc01/harness/README.md, TEST_RESULTS.md and
 * analysis/. The two record files have no hash record either; the pins of step 1 hold them. The
 * line "no record" of the output counts the files without a record and says where they are.
 *
 * Exit code 0 when everything matches, 1 otherwise, 2 for an unknown option. Writes nothing.
 * Node 18 or later, no packages.
 *
 * What a match means: the files, the two records, tools/expected.json and the saved runs agree
 * with each other. It is a consistency check. A harness file changed together with its line in the
 * harness record and the pin in tools/expected.json passes. A kit file passes too, if
 * kit_frozen_sha256 in the run summaries is rewritten as well. So a change to tools/expected.json,
 * to a published line of a record or to kit_frozen_sha256 needs a human reader. It cannot show when
 * a record was written; see docs/PROVENANCE.md.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const KIT = path.resolve(__dirname, '..', 'lcc01');
const EXPECTED = path.join(__dirname, 'expected.json');

// the three values this tool reads from tools/expected.json
const KIT_PIN = 'kit_record_first_seven_sets_sha256';
const KIT_PIN_SETS = 7;   // the "seven" in the name of the pin above
const HARNESS_PIN = 'harness_record_sha256';
const RUN_LIST = 'sets_listed_when_the_run_ended';

// How a set's entry in lcc01/FROZEN.json follows from the set's own files. verify() compares every
// listed set with these two tables, and tools/add-set.js writes a new entry from them.
const ENTRY_FILES = { manifest_sha256: 'manifest.json', brief_sha256: 'public/BRIEF.md', answer_key_sha256: 'hidden/answer_key.json' };
const ENTRY_STATS = { docs: 'docs', lines: 'lines', est_tokens: 'est_tokens_chars_div_4' };   // field: key in hidden/stats.json
const SET_NAME = /^seed-(\d+)-(\d+)$/;

// files a desktop system drops into folders; they are no part of a set and are not looked at
const SYSTEM_FILES = ['.DS_Store', 'Thumbs.db', 'desktop.ini'];
const NAMES_SHOWN = 10;

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const isHash = (s) => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const parseJson = (text) => { try { return JSON.parse(String(text)); } catch (e) { return undefined; } };
const readJson = (file) => (fs.existsSync(file) ? parseJson(fs.readFileSync(file, 'utf8')) : undefined);
// the same bytes with every CRLF turned into LF
const toLF = (buf) => Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
const onlyLineEndingsDiffer = (buf, want) => buf.includes(13) && sha256(toLF(buf)) === want;
// the layout of lcc01/FROZEN.json: two-space JSON and one final newline
const recordText = (obj) => `${JSON.stringify(obj, null, 2)}\n`;
// FROZEN.json as it was when it listed only its first n sets
const cutBack = (frozen, n) => ({ ...frozen, sets: Object.fromEntries(Object.keys(frozen.sets).slice(0, n).map((k) => [k, frozen.sets[k]])) });
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const listNames = (names) => `${names.slice(0, NAMES_SHOWN).join(', ')}${names.length > NAMES_SHOWN ? ` and ${names.length - NAMES_SHOWN} more` : ''}`;
const listFiles = (dir, rel = '') => fs.readdirSync(path.join(dir, rel), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? listFiles(dir, `${rel}${e.name}/`) : [`${rel}${e.name}`]));
const isSystemFile = (rel) => SYSTEM_FILES.includes(rel.split('/').pop());

// The seven fields of a set's entry that follow from the set's files. Throws if a file is missing.
function deriveSetEntry(setDir) {
  const manifest = JSON.parse(fs.readFileSync(path.join(setDir, 'manifest.json'), 'utf8'));
  const stats = JSON.parse(fs.readFileSync(path.join(setDir, 'hidden', 'stats.json'), 'utf8'));
  const hashOf = (rel) => sha256(fs.readFileSync(path.join(setDir, rel)));
  return {
    manifest_sha256: hashOf(ENTRY_FILES.manifest_sha256),
    corpus_sha256: manifest.corpus_sha256,
    brief_sha256: hashOf(ENTRY_FILES.brief_sha256),
    answer_key_sha256: hashOf(ENTRY_FILES.answer_key_sha256),
    docs: stats[ENTRY_STATS.docs],
    lines: stats[ENTRY_STATS.lines],
    est_tokens: stats[ENTRY_STATS.est_tokens],
  };
}

/*
 * verify(kit, expectedPath, options) checks everything the header lists and returns
 *   ok               true when there is no problem
 *   lines            the report, line by line, as the command prints it
 *   problems         one sentence per problem (the lines marked MISMATCH, without the mark)
 *   notes            things said as "note:"; a note is never a problem
 *   lineEndingFiles  the files that differ from their record by line endings only (CRLF for LF),
 *                    as paths from the repository root; empty when there are none
 *   lineEndingHint   what to do about them, or null when lineEndingFiles is empty
 *   counts           the numbers behind the report:
 *                      records         { match, of }   hash records that are the pinned ones
 *                      kit_files       { match, of }
 *                      sets            { match, of, files_hashed }
 *                      harness_files   { match, of, record }   record: the harness record that was used
 *                      saved_runs      { match, of, corpus_hash_match, frozen_state_match,
 *                                        named_in_expected, sets_listed }
 *                                      match: runs without any problem. sets_listed: how many runs
 *                                      recorded FROZEN.json with its first n sets, as { n: runs }
 *                      no_hash_record  { files, where }   the files under lcc01/ that no record covers
 *                    A part is absent when the check stopped before it or could not be made.
 *   summary          the first five counts in one line
 * options.frozenText: a text to check in place of the file lcc01/FROZEN.json. tools/add-set.js
 * uses it to test a new entry before it writes anything.
 */
function verify(kit = KIT, expectedPath = EXPECTED, options = {}) {
  const lines = [];
  const problems = [];
  const notes = [];
  const lineEndingFiles = new Set();   // a set: a file can be named by two records (FROZEN.json and a manifest)
  const counts = {};
  const say = (s) => lines.push(s);
  const bad = (s) => { problems.push(s); lines.push(`MISMATCH  ${s}`); };
  const note = (s) => { notes.push(s); lines.push(`              note: ${s}`); };
  const covered = new Set();   // files, as paths from lcc01/, that a hash record or a pin covers
  const expectedName = expectedPath === EXPECTED ? 'tools/expected.json' : expectedPath;

  const finish = () => {
    const lineEndingHint = lineEndingFiles.size
      ? `${plural(lineEndingFiles.size, 'file differs', 'files differ')} from the record by line endings only (CRLF where the record has LF). A Git checkout that converts\nline endings gives this result. The repository ships a .gitattributes file that prevents it; clone again with it in\nplace, or run: git config core.autocrlf false, then check out again.`
      : null;
    if (lineEndingHint) say(`\n${lineEndingHint}`);
    const c = counts;
    const summary = [
      c.records && `hash records ${c.records.match} of ${c.records.of} as pinned`,
      c.kit_files && `kit files ${c.kit_files.match} of ${c.kit_files.of}`,
      c.sets && `sets ${c.sets.match} of ${c.sets.of}`,
      c.harness_files && `harness files ${c.harness_files.match} of ${c.harness_files.of}`,
      c.saved_runs && `saved runs ${c.saved_runs.match} of ${c.saved_runs.of}`,
    ].filter(Boolean).join('; ');
    say(problems.length
      ? `\n${plural(problems.length, 'problem')}. Each line marked MISMATCH above names one.`
      : '\nall hashes match\nThe files, the two records, the pins in tools/expected.json and the saved runs agree with each other.\nThis cannot show when a record was written; see docs/PROVENANCE.md.');
    return { ok: !problems.length, lines, problems, notes, lineEndingFiles: [...lineEndingFiles], lineEndingHint, counts, summary };
  };

  // one file against one recorded hash
  const checkFile = (rel, want, label) => {
    covered.add(rel);
    const file = path.join(kit, rel);
    if (!fs.existsSync(file)) { bad(`${label}: file is missing`); return false; }
    const buf = fs.readFileSync(file);
    if (sha256(buf) === want) return true;
    if (onlyLineEndingsDiffer(buf, want)) { lineEndingFiles.add(`lcc01/${rel}`); bad(`${label}: only its line endings differ from the record (CRLF where the record has LF)`); }
    else bad(`${label}: sha256 differs from the record`);
    return false;
  };

  // ---------------------------------------------------------------- what tools/expected.json pins
  let expected = null;
  if (!fs.existsSync(expectedPath)) bad(`${expectedName} is missing, so nothing could be compared with the values it pins`);
  else {
    expected = readJson(expectedPath);
    if (!isObject(expected)) { bad(`${expectedName} cannot be read as JSON, so nothing could be compared with the values it pins`); expected = null; }
  }
  const pin = (key, valid, what, lost) => {
    if (!expected) return undefined;
    if (valid(expected[key])) return expected[key];
    bad(`${expectedName} has no usable "${key}" (${what}), so ${lost}`);
    return undefined;
  };
  const kitPin = pin(KIT_PIN, isHash, 'a sha256 of 64 hex characters', 'lcc01/FROZEN.json could not be compared with it');
  const harnessPin = pin(HARNESS_PIN, isHash, 'a sha256 of 64 hex characters', 'the harness record could not be compared with it');
  const runList = pin(RUN_LIST, (v) => isObject(v) && Object.values(v).every((n) => Number.isInteger(n) && n >= 1), 'run names, each with a number of sets', 'no saved run could be compared with it');

  // ---------------------------------------------------------------- 1. the two hash records
  const frozenPath = path.join(kit, 'FROZEN.json');
  if (options.frozenText === undefined && !fs.existsSync(frozenPath)) { bad('lcc01/FROZEN.json is missing'); return finish(); }
  const frozenBytes = options.frozenText === undefined ? fs.readFileSync(frozenPath) : Buffer.from(options.frozenText);
  const frozen = parseJson(frozenBytes.toString('utf8'));
  if (!isObject(frozen) || !isObject(frozen.kit) || !isObject(frozen.sets)) { bad('lcc01/FROZEN.json cannot be read as a record with "kit" and "sets"'); return finish(); }
  covered.add('FROZEN.json');
  const names = Object.keys(frozen.sets);
  counts.records = { match: 0, of: 1 };
  let kitRecordOk = kitPin !== undefined;
  if (kitPin !== undefined && names.length < KIT_PIN_SETS) {
    kitRecordOk = false;
    bad(`lcc01/FROZEN.json lists ${plural(names.length, 'set')}; ${expectedName} pins its first ${KIT_PIN_SETS} (${KIT_PIN})`);
  } else if (kitPin !== undefined && sha256(Buffer.from(recordText(cutBack(frozen, KIT_PIN_SETS)))) !== kitPin) {
    kitRecordOk = false;
    bad(`lcc01/FROZEN.json: cut back to its first ${KIT_PIN_SETS} sets, the record does not have the sha256 pinned in ${expectedName} (${KIT_PIN}). A line that was already published has been changed, or the pin has`);
  }
  const frozenText = frozenBytes.toString('utf8');
  if (frozenText !== recordText(frozen)) {
    kitRecordOk = false;
    if (frozenText.replace(/\r\n/g, '\n') === recordText(frozen)) {
      lineEndingFiles.add('lcc01/FROZEN.json');
      bad('lcc01/FROZEN.json: only its line endings differ from the layout its earlier states are rebuilt in (CRLF where LF is expected)');
    } else bad('lcc01/FROZEN.json: the file is not in the layout its earlier states are rebuilt in (JSON with two-space indents and one final newline). Append a set with node tools/add-set.js, not by hand');
  }
  if (kitRecordOk) counts.records.match++;

  const harness = path.join(kit, 'harness');
  const version = (f) => /^FROZEN-(\d+)\.(\d+)\.(\d+)\.json$/.exec(f).slice(1).map(Number);
  const records = (fs.existsSync(harness) ? fs.readdirSync(harness) : []).filter((f) => /^FROZEN-\d+\.\d+\.\d+\.json$/.test(f))
    .sort((a, b) => { const x = version(a), y = version(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; });
  const newest = records[records.length - 1];
  let harnessRecord = null;
  if (!newest) bad('lcc01/harness: no FROZEN-x.y.z.json record found');
  else {
    counts.records.of++;
    covered.add(`harness/${newest}`);
    const bytes = fs.readFileSync(path.join(harness, newest));
    let ok = harnessPin !== undefined;
    if (harnessPin !== undefined && sha256(bytes) !== harnessPin) {
      ok = false;
      if (onlyLineEndingsDiffer(bytes, harnessPin)) {
        lineEndingFiles.add(`lcc01/harness/${newest}`);
        bad(`lcc01/harness/${newest}: only its line endings differ from the record pinned in ${expectedName} (CRLF where the pinned record has LF)`);
      } else bad(`lcc01/harness/${newest}: the record does not have the sha256 pinned in ${expectedName} (${HARNESS_PIN}). A line of the record has been changed, or this is a newer record than the pinned one, or the pin has been changed`);
    }
    harnessRecord = parseJson(bytes.toString('utf8'));
    if (!isObject(harnessRecord) || !isObject(harnessRecord.files)) { ok = false; harnessRecord = null; bad(`lcc01/harness/${newest} cannot be read as a record with "files"`); }
    if (ok) counts.records.match++;
  }
  say(`records       ${counts.records.match} of ${counts.records.of} hash records are the ones pinned in ${expectedName} (FROZEN.json cut back to its first ${KIT_PIN_SETS} sets${newest ? `; harness/${newest}` : ''})`);

  // ---------------------------------------------------------------- 2. kit files
  counts.kit_files = { match: 0, of: Object.keys(frozen.kit).length };
  for (const [name, want] of Object.entries(frozen.kit)) if (checkFile(name, want, `kit file ${name}`)) counts.kit_files.match++;
  say(`kit files     ${counts.kit_files.match} of ${counts.kit_files.of} match FROZEN.json (${Object.keys(frozen.kit).join(', ')})`);

  // ---------------------------------------------------------------- 3. sets
  counts.sets = { match: 0, of: names.length, files_hashed: 0 };
  for (const [name, rec] of Object.entries(frozen.sets)) {
    const dir = path.join(kit, 'out', name);
    const before = problems.length;
    if (!isObject(rec)) { bad(`set ${name}: its entry in FROZEN.json is not a list of fields`); continue; }
    if (!fs.existsSync(path.join(dir, 'manifest.json'))) { bad(`set ${name}: folder or manifest.json is missing`); continue; }
    for (const [field, rel] of Object.entries(ENTRY_FILES)) checkFile(`out/${name}/${rel}`, rec[field], `set ${name} ${rel}`);
    const manifest = readJson(path.join(dir, 'manifest.json'));
    if (!isObject(manifest) || !isObject(manifest.files)) { bad(`set ${name}: manifest.json cannot be read as a list of files`); continue; }

    // every file the manifest lists, against the manifest
    const listed = Object.keys(manifest.files);
    const onDisk = {};
    const changed = [], lineEndings = [], missing = [];
    for (const rel of listed) {
      covered.add(`out/${name}/${rel}`);
      const p = path.join(dir, rel);
      if (!fs.existsSync(p)) { missing.push(rel); continue; }
      const buf = fs.readFileSync(p);
      onDisk[rel] = sha256(buf);
      counts.sets.files_hashed++;
      if (onDisk[rel] === manifest.files[rel]) continue;
      if (onlyLineEndingsDiffer(buf, manifest.files[rel])) { lineEndings.push(rel); lineEndingFiles.add(`lcc01/out/${name}/${rel}`); } else changed.push(rel);
    }
    const of = `of the ${listed.length} files its manifest lists`;
    if (changed.length) bad(`set ${name}: ${changed.length} ${of} ${changed.length === 1 ? 'differs' : 'differ'} from the manifest: ${listNames(changed)}`);
    if (lineEndings.length) bad(`set ${name}: ${lineEndings.length} ${of} ${lineEndings.length === 1 ? 'differs' : 'differ'} from the manifest by line endings only (CRLF where the record has LF): ${listNames(lineEndings)}`);
    if (missing.length) bad(`set ${name}: ${missing.length} ${of} ${missing.length === 1 ? 'is' : 'are'} missing: ${listNames(missing)}`);

    // the corpus hash as generate.js defines it: one line "<path>:<sha256 of the file>" per corpus file, sorted.
    // Not reported when a corpus file is already named above: the hash then differs for that reason.
    const corpusFiles = listed.filter((f) => f.startsWith('public/corpus/')).sort();
    const named = [...changed, ...lineEndings, ...missing].some((f) => f.startsWith('public/corpus/'));
    const corpus = sha256(Buffer.from(corpusFiles.map((f) => `${f}:${onDisk[f]}\n`).join('')));
    if (!named && (corpus !== rec.corpus_sha256 || manifest.corpus_sha256 !== rec.corpus_sha256)) bad(`set ${name}: the corpus hash of its files, the one in its manifest and the one in FROZEN.json are not the same`);

    // docs, lines and est_tokens
    const stats = readJson(path.join(dir, 'hidden', 'stats.json'));
    const off = Object.entries(ENTRY_STATS).filter(([field, key]) => !isObject(stats) || stats[key] !== rec[field]).map(([field]) => field);
    if (off.length) bad(`set ${name}: ${off.join(', ')} in FROZEN.json ${off.length === 1 ? 'is' : 'are'} not what its hidden/stats.json says`);

    const extra = listFiles(dir).filter((f) => f !== 'manifest.json' && !(f in manifest.files) && !isSystemFile(f)).sort();
    if (extra.length) bad(`set ${name}: ${plural(extra.length, 'file is', 'files are')} not in its manifest: ${listNames(extra)}`);
    if (problems.length === before) counts.sets.match++;
  }
  say(`sets          ${counts.sets.match} of ${counts.sets.of} match FROZEN.json and their own manifests (${counts.sets.files_hashed} files hashed)`);
  const outDir = path.join(kit, 'out');
  const unlisted = fs.existsSync(outDir) ? fs.readdirSync(outDir, { withFileTypes: true }).filter((e) => e.isDirectory() && !(e.name in frozen.sets)).map((e) => e.name).sort() : [];
  for (const d of unlisted) note(`out/${d} is not listed in FROZEN.json, so its files are not checked here${SET_NAME.test(d) ? `. To list it: node tools/add-set.js --set lcc01/out/${d}` : ''}`);

  // ---------------------------------------------------------------- 4. harness files
  if (harnessRecord) {
    counts.harness_files = { match: 0, of: Object.keys(harnessRecord.files).length, record: newest };
    for (const [name, want] of Object.entries(harnessRecord.files)) if (checkFile(`harness/${name}`, want, `harness file ${name}`)) counts.harness_files.match++;
    say(`harness files ${counts.harness_files.match} of ${counts.harness_files.of} match harness/${newest} (${Object.keys(harnessRecord.files).join(', ')})`);
    if (records.length > 1) note(`older records ${records.slice(0, -1).join(', ')} describe earlier versions and are not checked`);
  }

  // ---------------------------------------------------------------- 5. saved runs
  // FROZEN.json grew: each set added after the first three was appended to it. When a run ends, the
  // harness writes the sha256 of the file, as it is then, into the run's summary.json. An earlier
  // state can be rebuilt from the present file by cutting "sets" back to its first n entries. The
  // states with 3, 4 and 5 sets were written without a final newline and the state with 7 sets with
  // one, so both forms count as the state with n sets.
  const states = new Map();
  for (let n = 1; n <= names.length; n++) {
    const text = JSON.stringify(cutBack(frozen, n), null, 2);
    states.set(sha256(Buffer.from(text)), n);
    states.set(sha256(Buffer.from(`${text}\n`)), n);
  }
  const runsDir = path.join(harness, 'runs');
  const runFolders = fs.existsSync(runsDir) ? fs.readdirSync(runsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : [];
  const runs = runFolders.filter((d) => fs.existsSync(path.join(runsDir, d, 'summary.json')));
  const named = runList || {};
  const isNamed = (d) => Object.prototype.hasOwnProperty.call(named, d);
  const bySets = new Map();
  // a run that tools/expected.json names counts as a saved run, also when its summary.json is gone
  counts.saved_runs = { match: 0, of: new Set([...runs, ...Object.keys(named)]).size, corpus_hash_match: 0, frozen_state_match: 0, named_in_expected: 0, sets_listed: {} };
  for (const d of runs) {
    const before = problems.length;
    const s = readJson(path.join(runsDir, d, 'summary.json'));
    if (!isObject(s)) { bad(`saved run ${d}: its summary.json cannot be read as JSON`); continue; }
    if (!isObject(frozen.sets[s.set])) { bad(`saved run ${d}: its set ${s.set} is not listed in FROZEN.json. A set must be listed before a run on it ends (node tools/add-set.js --help)`); continue; }
    if (frozen.sets[s.set].corpus_sha256 === s.corpus_sha256) counts.saved_runs.corpus_hash_match++;
    else bad(`saved run ${d}: its corpus hash is not the hash of set ${s.set} in FROZEN.json`);
    const n = states.get(s.kit_frozen_sha256);
    if (!isHash(s.kit_frozen_sha256)) bad(`saved run ${d}: its summary.json has no usable kit_frozen_sha256 (the hash of lcc01/FROZEN.json that the harness writes when a run ends). Compare the file with the published repository`);
    else if (n === undefined) bad(`saved run ${d}: the hash of FROZEN.json it recorded (kit_frozen_sha256 in its summary.json) is not the hash of the present FROZEN.json cut back to any number of its sets. So that value, or a line of lcc01/FROZEN.json, is not as it was when the run ended. Compare both with the published repository`);
    else if (isNamed(d) && n !== named[d]) bad(`saved run ${d}: it recorded FROZEN.json as it was with its first ${plural(n, 'set')}; ${expectedName} says ${named[d]} for this run`);
    else if (!names.slice(0, n).includes(s.set)) bad(`saved run ${d}: it records a FROZEN.json that did not yet list its own set ${s.set}. A run that ended before its set was listed has to be made again`);
    else {
      counts.saved_runs.frozen_state_match++;
      if (isNamed(d)) counts.saved_runs.named_in_expected++;
      bySets.set(n, (bySets.get(n) || 0) + 1);
    }
    if (problems.length === before) counts.saved_runs.match++;
  }
  for (const d of Object.keys(named)) if (!runs.includes(d)) bad(`saved run ${d}: ${expectedName} names it, but lcc01/harness/runs/${d}/summary.json is missing`);
  for (const [n, c] of [...bySets].sort((a, b) => a[0] - b[0])) counts.saved_runs.sets_listed[n] = c;
  const r = counts.saved_runs;
  say(`saved runs    ${r.corpus_hash_match} of ${r.of} name a corpus hash that equals their set's hash in FROZEN.json`);
  const parts = Object.entries(r.sets_listed).map(([n, c]) => `${plural(c, 'run')} with n = ${n}`);
  say(`              ${r.frozen_state_match} of ${r.of} record a hash of FROZEN.json that the present file gives when cut back to its first n sets${parts.length ? `: ${parts.join(', ')}` : ''}`);
  const others = r.frozen_state_match - r.named_in_expected;
  say(`              ${r.named_in_expected} of ${r.of} are named in ${expectedName} and record the n it gives for them${others ? `; ${plural(others, 'run is', 'runs are')} not named there and ${others === 1 ? 'records' : 'record'} a state that lists ${others === 1 ? 'its' : 'their'} own set` : ''} (docs/PROVENANCE.md explains)`);
  const noSummary = runFolders.filter((d) => !runs.includes(d) && !isNamed(d));
  if (noSummary.length) note(`${listNames(noSummary)}: no summary.json in ${noSummary.length === 1 ? 'this folder' : 'these folders'} under harness/runs/, so nothing was checked there`);

  // ---------------------------------------------------------------- what no hash record covers
  const all = fs.existsSync(kit) ? listFiles(kit).sort() : [];
  const system = all.filter(isSystemFile);
  if (system.length) note(`${plural(system.length, 'system file was', 'system files were')} not looked at: ${listNames(system)}`);
  const bare = all.filter((f) => !covered.has(f) && !isSystemFile(f));
  // a file up to two folders deep is named; deeper files are counted under their first two folders
  const where = new Map();
  for (const f of bare) { const p = f.split('/'); const key = p.length <= 2 ? f : `${p[0]}/${p[1]}/`; where.set(key, (where.get(key) || 0) + 1); }
  counts.no_hash_record = { files: bare.length, where: [...where].map(([k, c]) => (k.endsWith('/') ? `${k} (${plural(c, 'file')})` : k)) };
  say(`no record     ${plural(bare.length, 'file')} under lcc01/ ${bare.length === 1 ? 'has' : 'have'} no hash record${bare.length ? `: ${listNames(counts.no_hash_record.where)}` : ''}`);
  if (bare.length) say('              nothing in them is checked here, except the two values in each harness/runs/<run>/summary.json');

  return finish();
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    // the comment at the top of this file is the help text
    const head = /\/\*\n([\s\S]*?)\n \*\//.exec(fs.readFileSync(__filename, 'utf8').replace(/\r\n/g, '\n'))[1];
    console.log(head.split('\n').map((l) => l.replace(/^ \* ?/, '')).join('\n'));
    process.exit(0);
  }
  if (args.length) { console.error(`unknown option ${args[0]}\nusage: node tools/verify-frozen.js [--help]`); process.exit(2); }
  const r = verify();
  console.log(r.lines.join('\n'));
  process.exit(r.ok ? 0 : 1);
}

module.exports = { verify, KIT, EXPECTED, deriveSetEntry, recordText, cutBack, sha256, SET_NAME, SYSTEM_FILES };
