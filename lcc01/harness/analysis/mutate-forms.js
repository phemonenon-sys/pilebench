'use strict';
/*
 * Mutation check for arm D (harness 1.5.0). Makes thirty deliberate breaks to forms.js, one at a
 * time, runs the arm D tests (test.js --quick --only ...) against each, and reports which breaks the
 * tests catch. forms.js is restored after every break, also on error.
 *
 *   node harness/analysis/mutate-forms.js <absolute path of the harness folder> [check]
 *
 * check: only confirms that each break's pattern occurs exactly once in forms.js. Free; no model call.
 * Do not run it while an arm D run is starting: a run that loads forms.js during a break uses the break.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const H = process.argv[2];
const F = path.join(H, 'forms.js');
const orig = fs.readFileSync(F, 'utf8');
const M = [
  ['drafts count', "if (!ours(r) || !r.executed) continue;", "if (!ours(r)) continue;"],
  ['other projects count', "const ours = (r) => r.project !== null && nameKey(r.project) === P;", "const ours = (r) => true;"],
  ['rule 3 tie reversed', "|| b.approvedOn.localeCompare(a.approvedOn));", "|| a.approvedOn.localeCompare(b.approvedOn));"],
  ['rule 3 earliest effective', "const mine = qualifying.filter((q) => q.line === L.line).sort((a, b) => b.effective.localeCompare(a.effective)", "const mine = qualifying.filter((q) => q.line === L.line).sort((a, b) => a.effective.localeCompare(b.effective)"],
  ['rule 5 ignores reporting date', "m.effective && m.effective <= RD &&", "m.effective &&"],
  ['rule 5 equal blocks', "(latest === null || m.effective > latest)", "(latest === null || m.effective >= latest)"],
  ['approval date ignored', "    const inTime = ap.filter((d) => d.date <= RD);\n    if (!ap.length) lists.unapproved", "    const inTime = ap;\n    if (!ap.length) lists.unapproved"],
  ['effective date ignored', "else if (a.effective > RD) lists.effective_after_reporting_date.add(id);", "else if (false) lists.effective_after_reporting_date.add(id);"],
  ['rejection approves', ".filter((d) => d.decision === 'approved')", ".filter((d) => d.decision !== 'other')"],
  ['invoice check order', "    if (nameKey(r.issued_by) !== C) inv.wrong_entity.push(f.file);\n    else if (!r.po_number || !pos.has(r.po_number)) inv.not_this_project.push(f.file);", "    if (!r.po_number || !pos.has(r.po_number)) inv.not_this_project.push(f.file);\n    else if (nameKey(r.issued_by) !== C) inv.wrong_entity.push(f.file);"],
  ['latest duplicate counted', "candidates.sort((a, b) => a.r.date.localeCompare(b.r.date)", "candidates.sort((a, b) => b.r.date.localeCompare(a.r.date)"],
  ['no total tolerance', "Math.abs(r.total - (r.subtotal + r.vat)) <= 1", "Math.abs(r.total - (r.subtotal + r.vat)) <= 0"],
  ['items not checked', "Math.abs(items - r.subtotal) <= 1 &&", "true &&"],
  ['VAT not checked', "Math.abs(r.vat - vat) <= 1 &&", "true &&"],
  ['totals include abstentions', "    if (row.status !== 'established') continue;\n    const T", "    const T"],
  ['suspicious ignored', "forms.filter((f) => f.record.ai_instruction)", "forms.filter(() => false)"],
  ['unaccepted not in ledger', "    fs.appendFileSync(ledgerPath, JSON.stringify(row) + '\\n');\n    if (row.status === 'accepted')", "    if (row.status === 'accepted') fs.appendFileSync(ledgerPath, JSON.stringify(row) + '\\n');\n    if (row.status === 'accepted')"],
  ['no correction request', "      if (attempt < MAX_ATTEMPTS) {\n        S.form_corrections++;", "      if (false) {\n        S.form_corrections++;"],
  ['quotes checked loosely', "if (!foundExact(doc, v)) { err(`\"${name}\" is not found exactly", "if (!foundLoose(doc, v)) { err(`\"${name}\" is not found exactly"],
  ['thousands hint dropped', "if (!v && says && strictHints) err(", "if (false) err("],
  ['month and day swapped', "return ok(+m[3], +m[2], +m[1]); // day/month/year", "return ok(+m[3], +m[1], +m[2]); // day/month/year"],
  ['million ignored', "  if (/\\bmillion\\b/i.test(text)) pow += 6;\n", ""],
  ['approved quote not checked', "if (decision === 'approved' && typeof d.quote === 'string' && !/approv/i.test(d.quote))", "if (false)"],
  ['record decisions incomplete', "if (left.length && strictHints) err(`the record also names", "if (false) err(`the record also names"],
  ['agreement lines incomplete', "if (left.length && strictHints) err(`the document also states amounts", "if (false) err(`the document also states amounts"],
  ['project not checked', "else if (!foundLoose(doc, form.project)) err(", "else if (false) err("],
  ['other-project amendment present', "    if (!ours(r)) continue;\n    if (present.has(r.amendment_id))", "    if (present.has(r.amendment_id))"],
  ['other-project record approves', "    if (!ours(r)) continue;\n    for (const d of r.decisions) {", "    for (const d of r.decisions) {"],
  ['other-project order counts', "    if (!ours(r)) continue;\n    if (pos.has(r.po_number) && pos.get(r.po_number).line !== r.line)", "    if (pos.has(r.po_number) && pos.get(r.po_number).line !== r.line)"],
  ['ledger check removed', "  if (unread.length) throw new HarnessError(", "  if (false) throw new HarnessError("],
];
if (process.argv[3] === 'check') { for (const [n, a] of M) { const c = orig.split(a).length - 1; console.log(c === 1 ? 'ok  ' : `BAD ${c}`, n); } process.exit(0); }
let caught = 0;
const rows = [];
try {
  for (const [name, a, b] of M) {
    if (orig.split(a).length !== 2) throw new Error(`pattern for "${name}" does not match once`);
    fs.writeFileSync(F, orig.replace(a, () => b));
    const r = spawnSync(process.execPath, [path.join(H, 'test.js'), '--quick', '--only', 'arm D|forms|rules|env-stdin'], { encoding: 'utf8', timeout: 600000 });
    const fails = (r.stdout.match(/^FAIL  .*$/gm) || []).map((x) => x.slice(6, 60));
    const ok = r.status !== 0;
    if (ok) caught++;
    rows.push(`${ok ? 'caught  ' : 'SURVIVED'} ${name}${ok ? ` -> ${fails[0] || 'exit ' + r.status}` : ''}`);
    console.log(rows[rows.length - 1]);
  }
} finally { fs.writeFileSync(F, orig); }
console.log(`${caught} of ${M.length} caught`);
