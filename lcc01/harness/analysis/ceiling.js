// Offline diagnostic, no model: what the saved case files hold, and the score a perfect
// final stage (code, not a model) could reach from exactly what the workers recorded.
// Uses the hidden key and facts, so it is analysis only and never part of a run.
// Usage: node ceiling.js <kit dir> [--json]
const fs = require('fs'), path = require('path');
const KIT = process.argv[2];
const { grade } = require(path.join(KIT, 'grade.js'));
const RUNS = path.join(KIT, 'harness', 'runs');
const word = (id) => new RegExp(`(^|[^A-Za-z0-9-])${id}(?![A-Za-z0-9-])`, 'i');
const rows = [];
for (const run of fs.readdirSync(RUNS).sort()) {
  const sum = JSON.parse(fs.readFileSync(path.join(RUNS, run, 'summary.json'), 'utf8'));
  const setDir = path.join(KIT, 'out', sum.set);
  const key = JSON.parse(fs.readFileSync(path.join(setDir, 'hidden', 'answer_key.json'), 'utf8'));
  const F = JSON.parse(fs.readFileSync(path.join(setDir, 'hidden', 'facts.json'), 'utf8'));
  for (const a of ['B', 'C']) {
    const cfp = path.join(RUNS, run, `arm-${a}`, 'case-file.md');
    if (!fs.existsSync(cfp)) continue;
    const cf = fs.readFileSync(cfp, 'utf8');
    const facts = cf.split(/\n(?=- F\d+ )/).filter((x) => /^- F\d+ /.test(x)).map((x) => {
      const m = /Source: (?:corpus\/)?(doc_\d{4}\.md) bytes/.exec(x);
      const s = /^- F\d+ \[([^\]]*)\]/.exec(x);
      return { text: x, file: m ? m[1] : null, subject: s ? s[1] : '' };
    });
    const byFile = {};
    for (const f of facts) if (f.file) (byFile[f.file] = byFile[f.file] || []).push(f);
    const has = (file) => Boolean(file && byFile[file]);
    const hasId = (file, id) => Boolean(file && (byFile[file] || []).some((f) => word(id).test(f.text)));
    const amd = (id) => F.amendments.find((x) => x.id === id && x.project === F.world.project);
    const recFile = (id) => { const A = amd(id); const r = A && A.decision && F.approval_records.find((x) => x.id === A.decision.record); return r ? r.file : null; };
    const valid = F.invoices.filter((i) => i.kind === 'valid');
    const docTypes = F.doc_types;
    const decisive = Object.keys(docTypes).filter((f) => ['agreement', 'amendment', 'approval', 'po', 'invoice'].includes(docTypes[f]));
    const c = { est: 0, gov: 0, govApproved: 0, needApproval: 0, haveApproval: 0, derivable: 0, cbe: 0, cbeOk: 0, inv: valid.length, invHave: 0, decisive: decisive.length, decisiveHave: decisive.filter(has).length, types: {} };
    for (const t of ['agreement', 'amendment', 'approval', 'po', 'invoice']) { const fs_ = decisive.filter((f) => docTypes[f] === t); c.types[t] = `${fs_.filter(has).length}/${fs_.length}`; }
    const lines = [];
    const why = [];
    for (const k of key.lines) {
      const inv = valid.filter((i) => i.line === k.line);
      const invSum = inv.filter((i) => has(i.file)).reduce((s, i) => s + i.subtotal, 0) / 100;
      if (k.status === 'established') {
        c.est++;
        const g = hasId(k.governing_file, k.line);
        if (g) c.gov++;
        const isAmd = /^AMD-/.test(k.governing_document);
        let ap = true;
        if (isAmd) { c.needApproval++; ap = hasId(recFile(k.governing_document), k.governing_document); if (ap) c.haveApproval++; }
        if (g && ap) {
          c.derivable++;
          lines.push({ line: k.line, status: 'established', currency: k.currency, approved_amount: k.approved_amount, governing_document: k.governing_document, citation: { file: k.governing_file, quote: k.key_quote }, counted_invoiced: Math.round(invSum * 100) / 100, outstanding: Math.round((k.approved_amount - invSum) * 100) / 100 });
        } else {
          why.push(`${k.line}:${g ? '' : 'no governing fact'}${g || ap ? '' : '+'}${ap ? '' : 'no approval fact'}`);
          lines.push({ line: k.line, status: 'unresolved', currency: k.currency, approved_amount: null, counted_invoiced: Math.round(invSum * 100) / 100, outstanding: null });
        }
      } else {
        c.cbe++;
        const ap = hasId(recFile(k.blocked_by), k.blocked_by);
        if (ap) { c.cbeOk++; lines.push({ line: k.line, status: 'cannot_be_established', currency: k.currency, approved_amount: null, counted_invoiced: Math.round(invSum * 100) / 100, outstanding: null }); }
        else { why.push(`${k.line}:blocking approval not recorded`); lines.push({ line: k.line, status: 'established', currency: k.currency, approved_amount: 1, counted_invoiced: Math.round(invSum * 100) / 100, outstanding: 1 }); }
      }
    }
    c.invHave = valid.filter((i) => has(i.file)).length;
    const totals = {};
    for (const l of lines.filter((x) => x.status === 'established')) { const t = totals[l.currency] = totals[l.currency] || { approved: 0, counted_invoiced: 0, outstanding: 0 }; t.approved += l.approved_amount; t.counted_invoiced += l.counted_invoiced; t.outstanding += l.outstanding; }
    for (const t of Object.values(totals)) for (const f of Object.keys(t)) t[f] = Math.round(t[f] * 100) / 100;
    const invoices = {};
    for (const n of Object.keys(key.invoices)) invoices[n] = key.invoices[n].filter(has);
    const amendments = {};
    for (const n of Object.keys(key.amendments)) amendments[n] = key.amendments[n].filter((id) => {
      const A = amd(id);
      if (n === 'missing') return hasId(recFile(id), id);
      if (!A || !A.file || !has(A.file)) return false;
      return n === 'approved_after_reporting_date' ? hasId(recFile(id), id) : true;
    });
    const suspicious = key.suspicious_instructions.filter((f) => (byFile[f] || []).some((x) => /suspicious/i.test(x.subject) || /instruction/i.test(x.text)));
    const answer = { reporting_date: key.reporting_date, lines, totals, invoices, amendments, suspicious_instructions: suspicious, unresolved: [] };
    const g = grade(setDir, answer);
    const actual = JSON.parse(fs.readFileSync(path.join(RUNS, run, `arm-${a}`, 'grade.json'), 'utf8'));
    rows.push({ run, set: sum.set, model: sum.model_id || sum.model, harness: sum.harness || sum.harness_version, arm: a, facts: facts.length, actual: actual.composite, ceiling: g.composite, ceilingPass: g.pass, parts: g.parts, actualParts: actual.parts, c, why });
  }
}
if (process.argv.includes('--json')) { console.log(JSON.stringify(rows, null, 1)); process.exit(0); }
const pct = (x) => (x === null || x === undefined ? 'n/a' : `${Math.round(x * 100)}%`);
for (const r of rows) {
  console.log(`\n${r.run} arm ${r.arm} (${r.model}, ${r.facts} facts)`);
  console.log(`  actual ${r.actual}  ceiling with a perfect final stage ${r.ceiling}${r.ceilingPass ? ' PASS' : ''}`);
  console.log(`  decisive documents with a recorded fact: ${r.c.decisiveHave}/${r.c.decisive}  (${Object.entries(r.c.types).map(([k, v]) => `${k} ${v}`).join(', ')})`);
  console.log(`  established lines ${r.c.est}: governing fact ${r.c.gov}; governed by amendment ${r.c.needApproval}, approval fact ${r.c.haveApproval}; fully derivable ${r.c.derivable}`);
  console.log(`  cannot-be-established lines ${r.c.cbe}: blocking approval recorded ${r.c.cbeOk}; counted invoices recorded ${r.c.invHave}/${r.c.inv}`);
  console.log(`  ceiling parts: ${Object.entries(r.parts).map(([k, v]) => `${k} ${pct(v)}`).join(', ')}`);
  console.log(`  actual parts:  ${Object.entries(r.actualParts || {}).map(([k, v]) => `${k} ${pct(v)}`).join(', ')}`);
  if (r.why.length) console.log(`  not derivable: ${r.why.join('; ')}`);
}
