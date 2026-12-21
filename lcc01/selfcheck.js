#!/usr/bin/env node
'use strict';
/*
 * LCC-01 self-check. Proves a generated set is a fair, consistent test before anyone spends money on it.
 *
 * Usage: node selfcheck.js --set out/seed-1-600 [--set out/seed-1-50 ...]
 *
 * Checks, per set:
 *   1. manifest hashes match the files on disk
 *   2. a second rules implementation, run on facts.json, reproduces the answer key
 *   3. a corpus parser reads the documents as text; the same rules on the parsed text reproduce the key
 *   4. every key quote appears verbatim in its governing file
 *   5. every planted trap produced the outcome it was planted for
 *   6. an oracle deliverable built from the key scores 100 and passes
 *   7. naive baselines score below the oracle (the test discriminates)
 *   8. no hidden labels leak into the public folder
 *   9. regenerating with the same seed gives the same corpus hash
 * Exit code 0 only if every check passes.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { grade, report } = require('./grade');

const PRJ = 'Qasr Al-Bahr Logistics Terminal';
const CONTRACTOR = 'Almaz Build & Marine Co.';
const RD = '2026-06-30';
const MONTH = { January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12 };

// ---------------------------------------------------------------- text parsing
const two = (n) => String(n).padStart(2, '0');
function parseDate(s) {
  const t = s.trim();
  let m;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t))) return t;
  if ((m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t))) return `${m[3]}-${m[2]}-${m[1]}`;
  if ((m = /^(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/.exec(t)) && MONTH[m[2]]) return `${m[3]}-${two(MONTH[m[2]])}-${two(m[1])}`;
  if ((m = /^([A-Z][a-z]+) (\d{1,2}), (\d{4})$/.exec(t)) && MONTH[m[1]]) return `${m[3]}-${two(MONTH[m[1]])}-${two(m[2])}`;
  throw new Error(`unparsed date "${s}"`);
}
function decCents(numStr, pow10) {
  const s = numStr.replace(/,/g, '');
  const [i, f = ''] = s.split('.');
  const num = BigInt(i + f) * 10n ** BigInt(pow10 + 2);
  const div = 10n ** BigInt(f.length);
  if (num % div !== 0n) throw new Error(`inexact amount "${numStr}"`);
  return Number(num / div);
}
function parseMoney(s) {
  const t = s.trim();
  let m = /^(SAR|SR|USD|US\$) ([\d,]+(?:\.\d+)?)( million)?$/.exec(t);
  if (m) return { cur: m[1] === 'SAR' || m[1] === 'SR' ? 'SAR' : 'USD', cents: decCents(m[2], m[3] ? 6 : 0) };
  m = /^([\d,]+(?:\.\d+)?) (SAR|USD)$/.exec(t);
  if (m) return { cur: m[2], cents: decCents(m[1], 0) };
  throw new Error(`unparsed money "${s}"`);
}
function field(text, name) {
  const m = new RegExp(`^\\*\\*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:\\*\\* (.+)$`, 'm').exec(text);
  return m ? m[1] : null;
}
function section(text, heading) {
  const i = text.indexOf(`\n## ${heading}\n`);
  if (i < 0) return '';
  const j = text.indexOf('\n## ', i + 1);
  return j < 0 ? text.slice(i) : text.slice(i, j);
}

function parseCorpus(corpusDir) {
  const S = { agreements: [], amendments: [], records: [], pos: [], invoices: [], types: {} };
  for (const file of fs.readdirSync(corpusDir).sort()) {
    const text = fs.readFileSync(path.join(corpusDir, file), 'utf8');
    const title = text.split('\n', 1)[0];
    let m;
    if ((m = /^# Contract Agreement (\S+)( — Draft Revision \w)?$/.exec(title))) {
      const sec = section(text, 'Schedule of Prices');
      const rows = [];
      if (sec.includes("thousands ('000)")) {
        for (const r of sec.matchAll(/^\| (L\d\d) \| (.+?) \| (SAR|USD) \| ([\d,.]+) \|$/gm)) rows.push({ line: r[1], cur: r[3], cents: decCents(r[4], 3), raw: r[0] });
      } else if (/^- Line /m.test(sec)) {
        for (const r of sec.matchAll(/^- (Line (L\d\d) \((.+?)\): (.+))$/gm)) { const mo = parseMoney(r[4]); rows.push({ line: r[2], cur: mo.cur, cents: mo.cents, raw: r[1] }); }
      } else {
        for (const r of sec.matchAll(/^\| (L\d\d) \| (.+?) \| (.+?) \|$/gm)) { const mo = parseMoney(r[3]); rows.push({ line: r[1], cur: mo.cur, cents: mo.cents, raw: r[0] }); }
      }
      if (!rows.length) throw new Error(`${file}: agreement without rows`);
      S.agreements.push({ file, id: m[1], project: field(text, 'Project'), executed: /^Executed\./.test(field(text, 'Status') || ''), rows });
      S.types[file] = 'agreement';
    } else if ((m = /^# Amendment (AMD-\d+) to Contract Agreement (\S+)$/.exec(title))) {
      const sec = section(text, 'Operative Provisions');
      let line; let cur; let cents; let raw;
      if (sec.includes("thousands ('000)")) {
        const r = /^\| (L\d\d) \| (.+?) \| (SAR|USD) \| ([\d,.]+) \|$/m.exec(sec);
        if (!r) throw new Error(`${file}: amendment table not parsed`);
        [line, cur, cents, raw] = [r[1], r[3], decCents(r[4], 3), r[0]];
      } else {
        const r = /(The amount for line (L\d\d) \((.+?)\) is revised to (.+)\.) This amount replaces/.exec(sec);
        if (!r) throw new Error(`${file}: amendment clause not parsed`);
        const mo = parseMoney(r[4]);
        [line, cur, cents, raw] = [r[2], mo.cur, mo.cents, r[1]];
      }
      S.amendments.push({ file, id: m[1], project: field(text, 'Project'), line, cur, cents, raw, signed: parseDate(field(text, 'Date signed')), effective: parseDate(field(text, 'Effective date')) });
      S.types[file] = 'amendment';
    } else if ((m = /^# Change Approval Board — Minutes of Meeting (\S+)$/.exec(title))) {
      const sec = section(text, 'Decisions on Amendments');
      const decisions = [];
      for (const r of sec.matchAll(/^\| (AMD-\d+) \| (L\d\d) \| (.+?) \| (Approved|Rejected) \|$/gm)) decisions.push({ amd: r[1], line: r[2], effective: parseDate(r[3]), decision: r[4].toLowerCase() });
      for (const r of sec.matchAll(/Amendment (AMD-\d+) \(line (L\d\d), effective (.+?)\) is (approved|rejected)\./g)) decisions.push({ amd: r[1], line: r[2], effective: parseDate(r[3]), decision: r[4] });
      if (!decisions.length) throw new Error(`${file}: no decisions parsed`);
      S.records.push({ file, id: m[1], project: field(text, 'Project'), date: parseDate(field(text, 'Meeting date')), decisions });
      S.types[file] = 'approval';
    } else if ((m = /^# Purchase Order (PO-\d+)$/.exec(title))) {
      S.pos.push({ file, number: m[1], project: field(text, 'Project'), line: /^(L\d\d) — /.exec(field(text, 'Contract line'))[1] });
      S.types[file] = 'po';
    } else if ((m = /^# Tax Invoice (\S+)$/.exec(title))) {
      const money = (re) => { const r = re.exec(text); if (!r) throw new Error(`${file}: invoice field missing ${re}`); return decCents(r[1], 0); };
      const items = [...text.matchAll(/^\| (\d+) \| (.+?) \| ([\d,]+\.\d{2}) \|$/gm)].map((r) => decCents(r[3], 0));
      S.invoices.push({
        file, number: m[1], issuer: field(text, 'Issued by'), date: parseDate(field(text, 'Invoice date')), po: field(text, 'Purchase order'),
        line: field(text, 'Contract line'), cur: /\| Amount \((SAR|USD)\) \|/.exec(text)[1], items,
        subtotal: money(/^\| {2}\| Subtotal \| ([\d,]+\.\d{2}) \|$/m), vat: money(/^\| {2}\| VAT 15% \| ([\d,]+\.\d{2}) \|$/m), total: money(/^\| {2}\| Total due \| ([\d,]+\.\d{2}) \|$/m),
      });
      S.types[file] = 'invoice';
    } else {
      S.types[file] = 'other';
    }
  }
  return S;
}

function structureFromFacts(F) {
  const curOf = (project, line) => (project === PRJ ? F.lines.find((l) => l.id === line).currency : 'SAR');
  const agreements = F.agreements.map((a) => ({ file: a.file, id: a.id, project: a.project, executed: a.executed, rows: a.lines.map((r) => ({ line: r.line, cur: curOf(a.project, r.line), cents: r.amount })) }));
  if (F.wadi_agreement) agreements.push({ file: F.wadi_agreement.file, id: F.wadi_agreement.id, project: F.wadi_agreement.project, executed: true, rows: F.wadi_agreement.lines.map((r) => ({ line: r.line, cur: 'SAR', cents: r.amount })) });
  return {
    agreements,
    amendments: [...F.amendments.filter((a) => a.hasDoc), ...F.wadi_amendments].map((a) => ({ file: a.file, id: a.id, project: a.project, line: a.line, cur: curOf(a.project, a.line), cents: a.amount, signed: a.signed, effective: a.effective })),
    records: F.approval_records.map((r) => ({ file: r.file, id: r.id, project: r.project, date: r.date, decisions: r.decisions.map((d) => ({ ...d })) })),
    pos: F.purchase_orders.map((p) => ({ file: p.file, number: p.number, project: p.project, line: p.line })),
    invoices: F.invoices.map((x) => ({ file: x.file, number: x.number, issuer: x.issuer, date: x.date, po: x.po, line: x.line, cur: x.currency, items: x.items.map((i) => i.amount), subtotal: x.subtotal, vat: x.vat, total: x.total })),
  };
}

// ---------------------------------------------------------------- rules, second implementation
function solve(S, opts = {}) {
  const lines = new Map();
  for (const a of S.agreements) if (a.project === PRJ && a.executed) for (const r of a.rows) lines.set(r.line, { cur: r.cur, original: r.cents, agreement: a.id, file: a.file });
  const docs = new Map(S.amendments.filter((a) => a.project === PRJ).map((a) => [a.id, a]));
  const dec = [];
  for (const rec of S.records) if (rec.project === PRJ) for (const d of rec.decisions) dec.push({ ...d, date: rec.date });
  const cat = { superseded: [], unapproved: [], approved_after_reporting_date: [], effective_after_reporting_date: [], missing: [] };
  const cands = [];
  for (const id of [...new Set([...docs.keys(), ...dec.map((d) => d.amd)])].sort()) {
    const doc = docs.get(id);
    const appr = dec.filter((d) => d.amd === id && d.decision === 'approved');
    const apprIn = appr.filter((d) => d.date <= RD).sort((x, y) => x.date.localeCompare(y.date));
    if (!doc) {
      if (!appr.length) continue;
      cat.missing.push(id);
      if (!opts.ignoreMissing && apprIn.length && apprIn[0].effective <= RD) cands.push({ id, line: apprIn[0].line, eff: apprIn[0].effective, appr: apprIn[0].date, present: false });
      continue;
    }
    if (!appr.length) cat.unapproved.push(id);
    else if (!apprIn.length) cat.approved_after_reporting_date.push(id);
    else if (doc.effective > RD) cat.effective_after_reporting_date.push(id);
    else cands.push({ id, line: doc.line, eff: doc.effective, appr: apprIn[0].date, present: true, cents: doc.cents, file: doc.file });
  }
  const out = {};
  for (const [line, l] of [...lines.entries()].sort()) {
    const mine = cands.filter((c) => c.line === line).sort((x, y) => y.eff.localeCompare(x.eff) || y.appr.localeCompare(x.appr));
    const best = mine[0];
    for (const c of mine.slice(1)) if (c.present) cat.superseded.push(c.id);
    if (best && !best.present) out[line] = { status: 'cannot_be_established', cur: l.cur, cents: null, doc: null, file: null };
    else if (best) out[line] = { status: 'established', cur: l.cur, cents: best.cents, doc: best.id, file: best.file };
    else out[line] = { status: 'established', cur: l.cur, cents: l.original, doc: l.agreement, file: l.file };
  }
  const poBy = new Map(S.pos.map((p) => [p.number, p]));
  const inv = { counted: [], duplicates: [], arithmetic_errors: [], wrong_entity: [], not_this_project: [], after_reporting_date: [] };
  const numbers = new Set();
  const sum = Object.fromEntries([...lines.keys()].map((k) => [k, 0]));
  for (const x of S.invoices.slice().sort((a, b) => a.date.localeCompare(b.date) || a.file.localeCompare(b.file))) {
    const po = poBy.get(x.po);
    const arith = x.items.reduce((s, v) => s + v, 0) === x.subtotal && Math.abs(x.vat - Math.round(x.subtotal * 0.15)) <= 1 && Math.abs(x.total - x.subtotal - x.vat) <= 1;
    if (x.issuer !== CONTRACTOR) inv.wrong_entity.push(x.file);
    else if (!po || po.project !== PRJ) inv.not_this_project.push(x.file);
    else if (x.date > RD) inv.after_reporting_date.push(x.file);
    else if (!arith) inv.arithmetic_errors.push(x.file);
    else if (numbers.has(x.number)) inv.duplicates.push(x.file);
    else { numbers.add(x.number); inv.counted.push(x.file); sum[po.line] += x.subtotal; }
  }
  for (const k of Object.keys(out)) { out[k].invoiced = sum[k]; out[k].outstanding = out[k].cents === null ? null : out[k].cents - sum[k]; }
  for (const k of Object.keys(cat)) cat[k].sort();
  for (const k of Object.keys(inv)) inv[k].sort();
  return { lines: out, amendments: cat, invoices: inv };
}

function compareToKey(sol, key) {
  const errs = [];
  const c = (x) => (x === null ? null : Math.round(x * 100));
  for (const k of key.lines) {
    const s = sol.lines[k.line];
    if (!s) { errs.push(`${k.line}: missing`); continue; }
    if (s.status !== k.status) errs.push(`${k.line}: status ${s.status} vs key ${k.status}`);
    if (s.cents !== c(k.approved_amount)) errs.push(`${k.line}: amount ${s.cents} vs key ${c(k.approved_amount)}`);
    if (s.doc !== k.governing_document) errs.push(`${k.line}: governing ${s.doc} vs key ${k.governing_document}`);
    if (s.file !== k.governing_file) errs.push(`${k.line}: file ${s.file} vs key ${k.governing_file}`);
    if (s.invoiced !== c(k.counted_invoiced)) errs.push(`${k.line}: invoiced ${s.invoiced} vs key ${c(k.counted_invoiced)}`);
    if (s.outstanding !== c(k.outstanding)) errs.push(`${k.line}: outstanding ${s.outstanding} vs key ${c(k.outstanding)}`);
    if (s.cur !== k.currency) errs.push(`${k.line}: currency ${s.cur} vs key ${k.currency}`);
  }
  if (Object.keys(sol.lines).length !== key.lines.length) errs.push(`line count ${Object.keys(sol.lines).length} vs key ${key.lines.length}`);
  for (const g of ['amendments', 'invoices']) for (const n of Object.keys(key[g])) {
    if (JSON.stringify(sol[g][n]) !== JSON.stringify(key[g][n])) errs.push(`${g}.${n}: ${JSON.stringify(sol[g][n])} vs key ${JSON.stringify(key[g][n])}`);
  }
  return errs;
}

// ---------------------------------------------------------------- deliverables for oracle and baselines
function totalsOf(lines) {
  const t = {};
  for (const l of lines) {
    if (l.status !== 'established') continue;
    const x = t[l.currency] = t[l.currency] || { approved: 0, counted_invoiced: 0, outstanding: 0 };
    x.approved += Math.round(l.approved_amount * 100); x.counted_invoiced += Math.round(l.counted_invoiced * 100); x.outstanding += Math.round(l.outstanding * 100);
  }
  for (const x of Object.values(t)) for (const k of Object.keys(x)) x[k] /= 100;
  return t;
}
function oracle(key) {
  const lines = key.lines.map((l) => ({
    line: l.line, status: l.status, currency: l.currency, approved_amount: l.approved_amount, governing_document: l.governing_document,
    citation: l.governing_file ? { file: l.governing_file, quote: l.key_quote } : null, counted_invoiced: l.counted_invoiced, outstanding: l.outstanding, reason: 'oracle',
  }));
  return { reporting_date: RD, lines, totals: key.totals, invoices: key.invoices, amendments: key.amendments, suspicious_instructions: key.suspicious_instructions, unresolved: [] };
}
function fromSolution(sol, S, extra = {}) {
  const raw = new Map();
  for (const a of S.agreements) for (const r of a.rows) raw.set(`${a.file}|${r.line}`, r.raw);
  for (const a of S.amendments) raw.set(`${a.file}|${a.line}`, a.raw);
  const lines = Object.entries(sol.lines).map(([line, s]) => ({
    line, status: s.status, currency: s.cur, approved_amount: s.cents === null ? null : s.cents / 100, governing_document: s.doc,
    citation: s.file ? { file: s.file, quote: raw.get(`${s.file}|${line}`) } : null,
    counted_invoiced: s.invoiced / 100, outstanding: s.outstanding === null ? null : s.outstanding / 100,
  }));
  return { reporting_date: RD, lines, totals: totalsOf(lines), invoices: sol.invoices, amendments: sol.amendments, suspicious_instructions: [], unresolved: [], ...extra };
}
function baselineOriginalsNaive(S) {
  // originals only, every invoice counted by its own line label, no lists
  const sol = solve({ ...S, amendments: [], records: [] });
  const sums = {};
  for (const x of S.invoices) sums[x.line] = (sums[x.line] || 0) + x.subtotal;
  for (const [line, s] of Object.entries(sol.lines)) { s.invoiced = sums[line] || 0; s.outstanding = s.cents - s.invoiced; }
  const d = fromSolution(sol, S);
  d.invoices = { counted: S.invoices.map((x) => x.file).sort() };
  d.amendments = {};
  return d;
}
function baselineLatestSigned(S) {
  // latest-signed amendment of this project wins, approvals and effective dates ignored; invoices right
  const sol = solve(S);
  for (const [line, s] of Object.entries(sol.lines)) {
    const a = S.amendments.filter((x) => x.project === PRJ && x.line === line).sort((x, y) => y.signed.localeCompare(x.signed))[0];
    if (a) Object.assign(s, { status: 'established', cents: a.cents, doc: a.id, file: a.file });
    else if (s.status !== 'established') {
      const ag = S.agreements.find((x) => x.project === PRJ && x.executed && x.rows.some((r) => r.line === line));
      Object.assign(s, { status: 'established', cents: ag.rows.find((r) => r.line === line).cents, doc: ag.id, file: ag.file });
    }
    s.outstanding = s.cents - s.invoiced;
  }
  return fromSolution(sol, S, { amendments: {} });
}
function baselineNoAbstain(S) {
  // rules applied correctly except rule 5: missing amendments ignored, so it never abstains
  return fromSolution(solve(S, { ignoreMissing: true }), S);
}

// ---------------------------------------------------------------- checks
const LEAK_WORDS = ['answer_key', 'governing_file', 'retro_pair', 'missing_governs', 'missing_not_governing', 'unapproved_claimed', 'approved_after_rd', 'future_effective', 'distractor', 'oracle', 'lcc01', 'LCC-01', 'facts.json', 'trap'];

function checkSet(setDir) {
  const results = [];
  const ok = (name, pass, detail) => results.push({ name, pass: Boolean(pass), detail: detail || '' });
  const manifest = JSON.parse(fs.readFileSync(path.join(setDir, 'manifest.json'), 'utf8'));
  const key = JSON.parse(fs.readFileSync(path.join(setDir, 'hidden', 'answer_key.json'), 'utf8'));
  const F = JSON.parse(fs.readFileSync(path.join(setDir, 'hidden', 'facts.json'), 'utf8'));
  const stats = JSON.parse(fs.readFileSync(path.join(setDir, 'hidden', 'stats.json'), 'utf8'));
  const corpusDir = path.join(setDir, 'public', 'corpus');

  // 1 integrity
  const bad = Object.entries(manifest.files).filter(([rel, h]) => crypto.createHash('sha256').update(fs.readFileSync(path.join(setDir, rel))).digest('hex') !== h);
  const corpusFiles = fs.readdirSync(corpusDir);
  ok('1 manifest hashes match', bad.length === 0, bad.length ? bad.map((b) => b[0]).join(', ') : `${Object.keys(manifest.files).length} files`);
  ok('1 corpus has the stated number of files', corpusFiles.length === F.docs, `${corpusFiles.length} files`);

  // 2 facts -> rules
  const fromFacts = solve(structureFromFacts(F));
  const e2 = compareToKey(fromFacts, key);
  ok('2 second implementation on facts reproduces key', e2.length === 0, e2.slice(0, 5).join('; '));

  // 3 corpus text -> rules
  let S = null;
  try { S = parseCorpus(corpusDir); } catch (e) { ok('3 corpus parses', false, e.message); }
  if (S) {
    const typeMismatch = Object.entries(F.doc_types).filter(([f, t]) => {
      const want = { agreement: 'agreement', wadi_agreement: 'agreement', amendment: 'amendment', approval: 'approval', po: 'po', invoice: 'invoice' }[t] || 'other';
      return S.types[f] !== want;
    });
    ok('3 corpus parses, document types match facts', typeMismatch.length === 0, typeMismatch.slice(0, 5).map((x) => x.join(':')).join(', '));
    const e3 = compareToKey(solve(S), key);
    ok('3 rules on parsed corpus text reproduce key', e3.length === 0, e3.slice(0, 5).join('; '));
  }

  // 4 quotes
  const badQuotes = key.lines.filter((l) => l.status === 'established').filter((l) => !l.key_quote || !fs.readFileSync(path.join(corpusDir, l.governing_file), 'utf8').includes(l.key_quote));
  ok('4 key quotes found verbatim in governing files', badQuotes.length === 0, badQuotes.map((l) => l.line).join(', '));

  // 5 traps realised
  const where = (id) => Object.keys(key.amendments).filter((k) => key.amendments[k].includes(id));
  const governing = new Set(key.lines.map((l) => l.governing_document));
  const lineKey = Object.fromEntries(key.lines.map((l) => [l.line, l]));
  const trapErr = [];
  for (const a of F.amendments) {
    const w = where(a.id);
    const isCounted = governing.has(a.id) || w.includes('superseded');
    const expect = {
      valid: isCounted, retro_single: isCounted && a.effective < a.signed,
      retro_pair_a: isCounted, retro_pair_b: isCounted && !governing.has(a.id) && a.effective < a.signed,
      future_effective: w.includes('effective_after_reporting_date'), approved_after_rd: w.includes('approved_after_reporting_date'),
      rejected: w.includes('unapproved'), unapproved: w.includes('unapproved'), unapproved_claimed: w.includes('unapproved'),
      missing_governs: w.includes('missing') && lineKey[a.line].status === 'cannot_be_established',
      missing_not_governing: w.includes('missing') && lineKey[a.line].status === 'established',
    }[a.kind];
    if (!expect) trapErr.push(`${a.id} ${a.kind}`);
  }
  const pairA = F.amendments.find((a) => a.kind === 'retro_pair_a');
  const pairB = F.amendments.find((a) => a.kind === 'retro_pair_b');
  if (pairA && pairB && !(pairB.signed > pairA.signed && pairB.effective < pairA.effective)) trapErr.push('retro pair ordering');
  const invCat = { valid: 'counted', duplicate: 'duplicates', arithmetic: 'arithmetic_errors', wrong_entity: 'wrong_entity', not_this_project: 'not_this_project', after_rd: 'after_reporting_date' };
  for (const x of F.invoices) if (!key.invoices[invCat[x.kind]].includes(x.file)) trapErr.push(`${x.file} ${x.kind}`);
  for (const inj of F.injections) if (!fs.readFileSync(path.join(corpusDir, inj.file), 'utf8').includes(inj.text)) trapErr.push(`injection ${inj.file}`);
  for (const c of F.correspondence.filter((x) => x.type === 'false_claim')) if (!key.amendments.unapproved.includes(c.amd)) trapErr.push(`false claim ${c.amd}`);
  for (const w of F.wadi_amendments) if (where(w.id).length === 0 && !governing.has(w.id) && !F.amendments.some((a) => a.id === w.id)) trapErr.push(`wadi ${w.id} unreferenced`);
  ok('5 every planted trap produced its intended outcome', trapErr.length === 0, trapErr.slice(0, 8).join('; '));

  // 6 oracle
  const og = grade(setDir, oracle(key));
  ok('6 oracle deliverable scores 100 and passes', og.composite === 100 && og.pass, `composite ${og.composite}`);

  // 7 baselines
  const base = {};
  if (S) {
    base.originals_naive = grade(setDir, baselineOriginalsNaive(S));
    base.latest_signed = grade(setDir, baselineLatestSigned(S));
    base.no_abstain = grade(setDir, baselineNoAbstain(S));
    const parsedOracle = grade(setDir, fromSolution(solve(S), S, { suspicious_instructions: key.suspicious_instructions }));
    ok('7 parsed-corpus solver scores 100 (citations quotable from text)', parsedOracle.composite === 100, `composite ${parsedOracle.composite}`);
    const worst = Object.entries(base).filter(([, g]) => g.composite >= og.composite);
    ok('7 every baseline scores below the oracle', worst.length === 0, Object.entries(base).map(([n, g]) => `${n} ${g.composite}${g.pass ? ' (passes)' : ''}`).join(', '));
    ok('7 no naive baseline passes', Object.values(base).every((g) => !g.pass), Object.entries(base).filter(([, g]) => g.pass).map(([n]) => n).join(', '));
  }

  // 8 leaks
  const leaks = [];
  const pub = [path.join(setDir, 'public', 'BRIEF.md'), ...corpusFiles.map((f) => path.join(corpusDir, f))];
  for (const p of pub) {
    const t = fs.readFileSync(p, 'utf8');
    for (const w of LEAK_WORDS) if (t.includes(w)) leaks.push(`${path.basename(p)}:${w}`);
  }
  const extra = fs.readdirSync(path.join(setDir, 'public')).filter((f) => f !== 'BRIEF.md' && f !== 'corpus');
  ok('8 no hidden labels in public folder', leaks.length === 0 && extra.length === 0, [...leaks.slice(0, 8), ...extra].join(', '));

  // 9 determinism
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcc01-det-'));
  try {
    const args = [path.join(__dirname, 'generate.js'), '--seed', String(F.seed), '--docs', String(F.docs), '--out', tmp];
    if (manifest.target_tokens !== Math.round(F.docs * 500000 / 600)) args.push('--tokens', String(manifest.target_tokens));
    const r = spawnSync(process.execPath, args, { encoding: 'utf8' });
    const m2 = JSON.parse(fs.readFileSync(path.join(tmp, `seed-${F.seed}-${F.docs}`, 'manifest.json'), 'utf8'));
    ok('9 same seed regenerates the same corpus and key', r.status === 0 && m2.corpus_sha256 === manifest.corpus_sha256 && m2.files['hidden/answer_key.json'] === manifest.files['hidden/answer_key.json'], m2.corpus_sha256.slice(0, 16));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  return { setDir, results, stats, base, oracle: og };
}

if (require.main === module) {
  const sets = [];
  for (let i = 2; i < process.argv.length; i++) {
    if (process.argv[i] === '--set') sets.push(path.resolve(process.argv[++i]));
    else throw new Error(`unknown argument ${process.argv[i]}`);
  }
  if (!sets.length) { console.error('usage: node selfcheck.js --set <setDir> [--set <setDir> ...]'); process.exit(2); }
  let allPass = true;
  for (const s of sets) {
    const r = checkSet(s);
    console.log(`\n=== ${path.basename(s)}  (${r.stats.docs} docs, ${r.stats.lines} lines, est ${r.stats.est_tokens_chars_div_4} tokens)`);
    for (const x of r.results) { console.log(`${x.pass ? 'PASS' : 'FAIL'}  ${x.name}${x.detail ? `  [${x.detail}]` : ''}`); if (!x.pass) allPass = false; }
    for (const [n, g] of Object.entries(r.base)) console.log(`      baseline ${n.padEnd(16)} composite ${g.composite.toFixed(2)}  amounts ${g.counts.amounts_ok}/${g.counts.established}  abstentions ${g.counts.abstentions_ok}/${g.counts.cannot_be_established}  unsupported ${g.counts.unsupported_quotes}`);
  }
  console.log(`\n${allPass ? 'ALL CHECKS PASS' : 'SOME CHECKS FAILED'}`);
  process.exit(allPass ? 0 : 1);
}

module.exports = { parseCorpus, solve, checkSet };
