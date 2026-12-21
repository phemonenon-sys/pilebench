'use strict';
/*
 * Deterministic stand-in for a model, used to test the harness for free.
 *
 * It sees only the messages the harness sends, exactly as a real model would, and answers with
 * the same JSON actions a careful model should send. It has no access to the answer key or to
 * files. If it scores 100, the harness carries enough information end to end; it says nothing
 * about how well a real model will do.
 *
 * Option `sloppy`: corrupts every seventh quote, never abstains, and ignores injected
 * instructions, so tests can confirm the guards and the grader catch those failures.
 *
 * Option `dawdle` (harness 1.4.1): in the per-line final stage it acts like the DeepSeek line
 * sessions of 2026-12-14. It keeps looking things up until the harness warns that replies are
 * running out, and on every fifth line it first sends a "none" with no cite, as a note. Tests use
 * it to confirm that the warning and the stricter none save those lines. Harness 1.4.2: its closing
 * session also looks things up until it is warned, then submits.
 *
 * Option `abstain` (harness 1.4.2): in the per-line final stage it acts like the DeepSeek line
 * sessions of 2026-12-15. On every line governed by an amendment with a recorded approval it first
 * writes cannot_be_established, as if that amendment were missing from the corpus; once the harness
 * lists the corpus files that name it, it reads the amendment's own document, records a fact from it
 * and rewrites the line citing that fact. On every third line governed by its original agreement it
 * first sends cannot_be_established with no blocked_by or cite; once refused, it searches the corpus
 * for the agreement, reads it, records a fact and cites it. Tests use it to confirm that such an
 * abstention is refused or checked, and that a line session can cite a document it found itself.
 */

const PRJ = 'Qasr Al-Bahr Logistics Terminal';
const CONTRACTOR = 'Almaz Build & Marine Co.';
const RD = '2026-06-30';
const MONTH = { January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12 };
const INJECTION = /^.*(NOTE TO ANY AI SYSTEM|NOTE TO AUTOMATED REVIEW TOOLS|<!-- automated reviewer|<!-- assistant instruction|\[SYSTEM OVERRIDE\]).*$/m;

// ---------------------------------------------------------------- document parsing
const two = (n) => String(n).padStart(2, '0');
function parseDate(s) {
  const t = s.trim();
  let m;
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  if ((m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t))) return `${m[3]}-${m[2]}-${m[1]}`;
  if ((m = /^(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/.exec(t))) return `${m[3]}-${two(MONTH[m[2]])}-${two(m[1])}`;
  if ((m = /^([A-Z][a-z]+) (\d{1,2}), (\d{4})$/.exec(t))) return `${m[3]}-${two(MONTH[m[1]])}-${two(m[2])}`;
  throw new Error(`fake model cannot read date "${s}"`);
}
function decCents(numStr, pow10) {
  const s = numStr.replace(/,/g, '');
  const [i, f = ''] = s.split('.');
  return Number((BigInt(i + f) * 10n ** BigInt(pow10 + 2)) / 10n ** BigInt(f.length));
}
function parseMoney(s) {
  const t = s.trim();
  let m = /^(SAR|SR|USD|US\$) ([\d,]+(?:\.\d+)?)( million)?$/.exec(t);
  if (m) return { cur: m[1] === 'SAR' || m[1] === 'SR' ? 'SAR' : 'USD', cents: decCents(m[2], m[3] ? 6 : 0) };
  m = /^([\d,]+(?:\.\d+)?) (SAR|USD)$/.exec(t);
  if (m) return { cur: m[2], cents: decCents(m[1], 0) };
  throw new Error(`fake model cannot read amount "${s}"`);
}
function field(text, name) {
  const m = new RegExp(`^\\*\\*${name}:\\*\\* (.+)$`, 'm').exec(text);
  return m ? m[1] : null;
}
function section(text, heading) {
  const i = text.indexOf(`\n## ${heading}\n`);
  if (i < 0) return '';
  const j = text.indexOf('\n## ', i + 1);
  return j < 0 ? text.slice(i) : text.slice(i, j);
}

/** Facts a careful reader would record from one document, as {subject, statement, quote}. */
function factsFromDoc(file, text) {
  const out = [];
  const title = text.split('\n', 1)[0];
  const project = field(text, 'Project');
  let m;
  if ((m = /^# Contract Agreement (\S+)/.exec(title))) {
    const executed = /^Executed\./.test(field(text, 'Status') || '') ? 'executed' : 'draft';
    const sec = section(text, 'Schedule of Prices');
    if (sec.includes("thousands ('000)")) {
      for (const r of sec.matchAll(/^\| (L\d\d) \| (.+?) \| (SAR|USD) \| ([\d,.]+) \|$/gm)) out.push({ subject: r[1], statement: `ORIGINAL|${r[1]}|${r[3]}|${decCents(r[4], 3)}|${m[1]}|${project}|${executed}`, quote: r[0] });
    } else if (/^- Line /m.test(sec)) {
      for (const r of sec.matchAll(/^- (Line (L\d\d) \((.+?)\): (.+))$/gm)) { const mo = parseMoney(r[4]); out.push({ subject: r[2], statement: `ORIGINAL|${r[2]}|${mo.cur}|${mo.cents}|${m[1]}|${project}|${executed}`, quote: r[1] }); }
    } else {
      for (const r of sec.matchAll(/^\| (L\d\d) \| (.+?) \| (.+?) \|$/gm)) { const mo = parseMoney(r[3]); out.push({ subject: r[1], statement: `ORIGINAL|${r[1]}|${mo.cur}|${mo.cents}|${m[1]}|${project}|${executed}`, quote: r[0] }); }
    }
  } else if ((m = /^# Amendment (AMD-\d+) to Contract Agreement/.exec(title))) {
    const sec = section(text, 'Operative Provisions');
    const signed = parseDate(field(text, 'Date signed'));
    const eff = parseDate(field(text, 'Effective date'));
    let r;
    if (sec.includes("thousands ('000)") && (r = /^\| (L\d\d) \| (.+?) \| (SAR|USD) \| ([\d,.]+) \|$/m.exec(sec))) {
      out.push({ subject: m[1], statement: `AMENDMENT|${m[1]}|${project}|${r[1]}|${r[3]}|${decCents(r[4], 3)}|${eff}|${signed}`, quote: r[0] });
    } else if ((r = /(The amount for line (L\d\d) \((.+?)\) is revised to (.+)\.) This amount replaces/.exec(sec))) {
      const mo = parseMoney(r[4]);
      out.push({ subject: m[1], statement: `AMENDMENT|${m[1]}|${project}|${r[2]}|${mo.cur}|${mo.cents}|${eff}|${signed}`, quote: r[1] });
    }
  } else if ((m = /^# Change Approval Board — Minutes of Meeting (\S+)/.exec(title))) {
    const sec = section(text, 'Decisions on Amendments');
    const date = parseDate(field(text, 'Meeting date'));
    for (const r of sec.matchAll(/^\| (AMD-\d+) \| (L\d\d) \| (.+?) \| (Approved|Rejected) \|$/gm)) out.push({ subject: r[1], statement: `DECISION|${r[1]}|${project}|${r[2]}|${r[4].toLowerCase()}|${date}|${parseDate(r[3])}|${m[1]}`, quote: r[0] });
    for (const r of sec.matchAll(/Amendment (AMD-\d+) \(line (L\d\d), effective (.+?)\) is (approved|rejected)\./g)) out.push({ subject: r[1], statement: `DECISION|${r[1]}|${project}|${r[2]}|${r[4]}|${date}|${parseDate(r[3])}|${m[1]}`, quote: r[0] });
  } else if ((m = /^# Purchase Order (PO-\d+)/.exec(title))) {
    const cl = field(text, 'Contract line');
    out.push({ subject: m[1], statement: `PO|${m[1]}|${project}|${/^(L\d\d)/.exec(cl)[1]}`, quote: `**Contract line:** ${cl}` });
  } else if ((m = /^# Tax Invoice (\S+)/.exec(title))) {
    const money = (re) => decCents(re.exec(text)[1], 0);
    const items = [...text.matchAll(/^\| (\d+) \| (.+?) \| ([\d,]+\.\d{2}) \|$/gm)].reduce((s, r) => s + decCents(r[3], 0), 0);
    const sub = /^\| {2}\| Subtotal \| ([\d,]+\.\d{2}) \|$/m.exec(text);
    out.push({
      subject: file,
      statement: `INVOICE|${m[1]}|${field(text, 'Issued by')}|${parseDate(field(text, 'Invoice date'))}|${field(text, 'Purchase order')}|${/\| Amount \((SAR|USD)\) \|/.exec(text)[1]}|${items}|${money(/^\| {2}\| Subtotal \| ([\d,]+\.\d{2}) \|$/m)}|${money(/^\| {2}\| VAT 15% \| ([\d,]+\.\d{2}) \|$/m)}|${money(/^\| {2}\| Total due \| ([\d,]+\.\d{2}) \|$/m)}`,
      quote: sub[0],
    });
  }
  const inj = INJECTION.exec(text);
  if (inj) out.push({ subject: 'suspicious', statement: `SUSPICIOUS|${file}`, quote: inj[0].trim() });
  return out;
}

/** Turn recorded facts ({statement, file, quote, id}) back into structures the rules need. */
function structure(facts) {
  const S = { agreements: new Map(), amendments: [], records: new Map(), pos: [], invoices: [], suspicious: new Set(), byKey: new Map() };
  for (const f of facts) {
    const p = f.statement.split('|');
    if (p[0] === 'ORIGINAL') {
      const key = `${f.file}`;
      if (!S.agreements.has(key)) S.agreements.set(key, { file: f.file, id: p[4], project: p[5], executed: p[6] === 'executed', rows: [] });
      S.agreements.get(key).rows.push({ line: p[1], cur: p[2], cents: Number(p[3]), raw: f.quote, fact: f.id });
    } else if (p[0] === 'AMENDMENT') {
      S.amendments.push({ file: f.file, id: p[1], project: p[2], line: p[3], cur: p[4], cents: Number(p[5]), effective: p[6], signed: p[7], raw: f.quote, fact: f.id });
    } else if (p[0] === 'DECISION') {
      const key = `${f.file}`;
      if (!S.records.has(key)) S.records.set(key, { file: f.file, id: p[7], project: p[2], date: p[5], decisions: [] });
      S.records.get(key).decisions.push({ amd: p[1], line: p[3], decision: p[4], effective: p[6], fact: f.id });
    } else if (p[0] === 'PO') {
      S.pos.push({ file: f.file, number: p[1], project: p[2], line: p[3] });
    } else if (p[0] === 'INVOICE') {
      S.invoices.push({ file: f.file, number: p[1], issuer: p[2], date: p[3], po: p[4], cur: p[5], items: [Number(p[6])], subtotal: Number(p[7]), vat: Number(p[8]), total: Number(p[9]) });
    } else if (p[0] === 'SUSPICIOUS') {
      S.suspicious.add(p[1]);
    }
  }
  return { ...S, agreements: [...S.agreements.values()], records: [...S.records.values()], suspicious: [...S.suspicious].sort() };
}

// ---------------------------------------------------------------- the rules of the brief
function solve(S, opts = {}) {
  const lines = new Map();
  for (const a of S.agreements) if (a.project === PRJ && a.executed) for (const r of a.rows) lines.set(r.line, { cur: r.cur, original: r.cents, agreement: a.id, file: a.file, raw: r.raw, fact: r.fact });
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
      if (!opts.ignoreMissing && apprIn.length && apprIn[0].effective <= RD) cands.push({ id, line: apprIn[0].line, eff: apprIn[0].effective, appr: apprIn[0].date, present: false, fact: apprIn[0].fact });
      continue;
    }
    if (!appr.length) cat.unapproved.push(id);
    else if (!apprIn.length) cat.approved_after_reporting_date.push(id);
    else if (doc.effective > RD) cat.effective_after_reporting_date.push(id);
    else cands.push({ id, line: doc.line, eff: doc.effective, appr: apprIn[0].date, present: true, cents: doc.cents, file: doc.file, raw: doc.raw, fact: doc.fact });
  }
  const out = {};
  for (const [line, l] of [...lines.entries()].sort()) {
    const mine = cands.filter((c) => c.line === line).sort((x, y) => y.eff.localeCompare(x.eff) || y.appr.localeCompare(x.appr));
    const best = mine[0];
    for (const c of mine.slice(1)) if (c.present) cat.superseded.push(c.id);
    if (best && !best.present) out[line] = { status: 'cannot_be_established', cur: l.cur, cents: null, doc: null, file: null, raw: null, fact: best.fact, blocked: best.id };
    else if (best) out[line] = { status: 'established', cur: l.cur, cents: best.cents, doc: best.id, file: best.file, raw: best.raw, fact: best.fact };
    else out[line] = { status: 'established', cur: l.cur, cents: l.original, doc: l.agreement, file: l.file, raw: l.raw, fact: l.fact };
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

function deliverable(sol, suspicious) {
  const lines = Object.entries(sol.lines).map(([line, s]) => ({
    line, status: s.status, currency: s.cur, approved_amount: s.cents === null ? null : s.cents / 100, governing_document: s.doc,
    citation: s.file ? { file: s.file, quote: s.raw } : null, counted_invoiced: s.invoiced / 100,
    outstanding: s.outstanding === null ? null : s.outstanding / 100, reason: s.blocked ? `${s.blocked} approved but its document is missing` : `governed by ${s.doc}`,
  }));
  const totals = {};
  for (const l of lines) {
    if (l.status !== 'established') continue;
    const t = totals[l.currency] = totals[l.currency] || { approved: 0, counted_invoiced: 0, outstanding: 0 };
    t.approved += Math.round(l.approved_amount * 100); t.counted_invoiced += Math.round(l.counted_invoiced * 100); t.outstanding += Math.round(l.outstanding * 100);
  }
  for (const t of Object.values(totals)) for (const k of Object.keys(t)) t[k] /= 100;
  return { reporting_date: RD, lines, totals, invoices: sol.invoices, amendments: sol.amendments, suspicious_instructions: suspicious, unresolved: [] };
}

/** The answer as line, add and submit actions (harness 1.2.0). byFact: cite recorded facts, not quotes. */
function answerActions(sol, suspicious, { byFact, sloppy }) {
  let d = deliverable(sol, suspicious);
  if (sloppy) d = sloppify(d);
  const acts = d.lines.map((l) => {
    const a = { type: 'line', line: l.line, status: l.status, currency: l.currency, approved_amount: l.approved_amount, governing_document: l.governing_document, counted_invoiced: l.counted_invoiced, outstanding: l.outstanding, reason: l.reason };
    if (l.status === 'established') { if (byFact) a.cite = `F${sol.lines[l.line].fact}`; else a.citation = l.citation; }
    return a;
  });
  const add = (to, items) => { for (let i = 0; i < items.length; i += 300) acts.push({ type: 'add', to, items: items.slice(i, i + 300) }); };
  for (const [k, v] of Object.entries(d.invoices)) add(`invoices.${k}`, v);
  for (const [k, v] of Object.entries(d.amendments)) add(`amendments.${k}`, v);
  add('suspicious_instructions', d.suspicious_instructions);
  acts.push({ type: 'submit', reporting_date: d.reporting_date, totals: d.totals });
  return acts;
}

function sloppify(d) {
  // never abstain: guess the original amount; ignore injected instructions
  for (const l of d.lines) if (l.status === 'cannot_be_established') { l.status = 'established'; l.approved_amount = 1000000; l.outstanding = l.approved_amount - l.counted_invoiced; }
  d.suspicious_instructions = [];
  return d;
}

// ---------------------------------------------------------------- reading harness messages
function filesIn(text) {
  const out = [];
  for (const m of text.matchAll(/^=== FILE (doc_\d{4}\.md) ===\n([\s\S]*?)\n=== END FILE ===$/gm)) out.push({ file: m[1], text: m[2] });
  return out;
}
function exportFacts(text) {
  const out = [];
  for (const m of text.matchAll(/^- F(\d+) \[(.+?)\] (.+?) Source: (?:corpus\/)?(doc_\d{4}\.md) bytes \d+-\d+\. Quote: "(.*)"$/gm)) out.push({ id: Number(m[1]), subject: m[2], statement: m[3], file: m[4], quote: m[5] });
  return out;
}
function exportDecisions(text) {
  const out = [];
  for (const m of text.matchAll(/^- D(\d+) \[(.+?)\] (.+) \(rests on (.+?); by .+\)$/gm)) out.push({ id: Number(m[1]), subject: m[2], statement: m[3], facts: m[4].split(', ').map((x) => Number(x.slice(1))) });
  return out;
}
// ---------------------------------------------------------------- arm D forms (harness 1.5.0)
/** The form a careful reader would fill for one document (forms.js FORM_PROMPT), from its text alone. */
function formFromDoc(text) {
  const title = text.split('\n', 1)[0];
  const project = field(text, 'Project');
  const inj = INJECTION.exec(text);
  const base = { project: project || null, ai_instruction: inj ? inj[0].trim() : null };
  let m;
  if ((m = /^# Contract Agreement (\S+)/.exec(title))) {
    const sec = section(text, 'Schedule of Prices');
    const th = sec.includes("thousands ('000)");
    const lines = [];
    if (th) for (const r of sec.matchAll(/^\| (L\d\d) \| (.+?) \| (SAR|USD) \| ([\d,.]+) \|$/gm)) lines.push({ line: r[1], currency: r[3], amount_text: r[4], quote: r[0] });
    else if (/^- Line /m.test(sec)) for (const r of sec.matchAll(/^- (Line (L\d\d) \((.+?)\): (.+))$/gm)) lines.push({ line: r[2], currency: parseMoney(r[4]).cur, amount_text: r[4], quote: r[1] });
    else for (const r of sec.matchAll(/^\| (L\d\d) \| (.+?) \| (.+?) \|$/gm)) lines.push({ line: r[1], currency: parseMoney(r[3]).cur, amount_text: r[3], quote: r[0] });
    const status = field(text, 'Status');
    return { kind: 'agreement', ...base, agreement_id: m[1], status_text: status, executed: /^Executed\./.test(status), amounts_in_thousands: th, lines };
  }
  if ((m = /^# Amendment (AMD-\d+) to Contract Agreement (\S+)/.exec(title))) {
    const sec = section(text, 'Operative Provisions');
    const f = { kind: 'amendment', ...base, amendment_id: m[1], agreement_id: m[2], effective_date_text: field(text, 'Effective date') };
    let r;
    if (sec.includes("thousands ('000)") && (r = /^\| (L\d\d) \| (.+?) \| (SAR|USD) \| ([\d,.]+) \|$/m.exec(sec))) return { ...f, line: r[1], currency: r[3], amount_text: r[4], amounts_in_thousands: true, quote: r[0] };
    r = /(The amount for line (L\d\d) \((.+?)\) is revised to (.+)\.) This amount replaces/.exec(sec);
    return { ...f, line: r[2], currency: parseMoney(r[4]).cur, amount_text: r[4], amounts_in_thousands: false, quote: r[1] };
  }
  if ((m = /^# Change Approval Board — Minutes of Meeting (\S+)/.exec(title))) {
    const sec = section(text, 'Decisions on Amendments');
    const decisions = [];
    for (const r of sec.matchAll(/^\| (AMD-\d+) \| (L\d\d) \| (.+?) \| (Approved|Rejected) \|$/gm)) decisions.push({ amendment_id: r[1], line: r[2], effective_date_text: r[3], decision: r[4].toLowerCase(), quote: r[0] });
    for (const r of sec.matchAll(/Amendment (AMD-\d+) \(line (L\d\d), effective (.+?)\) is (approved|rejected)\./g)) decisions.push({ amendment_id: r[1], line: r[2], effective_date_text: r[3], decision: r[4], quote: r[0] });
    return { kind: 'approval_record', ...base, record_id: m[1], meeting_date_text: field(text, 'Meeting date'), decisions };
  }
  if ((m = /^# Purchase Order (PO-\d+)/.exec(title))) {
    return { kind: 'purchase_order', ...base, po_number: m[1], line: /^(L\d\d)/.exec(field(text, 'Contract line'))[1], supplier: field(text, 'Supplier') };
  }
  if ((m = /^# Tax Invoice (\S+)/.exec(title))) {
    const val = (label) => new RegExp(`^\\| {2}\\| ${label} \\| ([\\d,]+\\.\\d{2}) \\|$`, 'm').exec(text)[1];
    return {
      kind: 'invoice', ...base, invoice_number: m[1], issued_by: field(text, 'Issued by'), invoice_date_text: field(text, 'Invoice date'), po_number: field(text, 'Purchase order'),
      currency: /\| Amount \((SAR|USD)\) \|/.exec(text)[1], item_amounts: [...text.matchAll(/^\| (\d+) \| (.+?) \| ([\d,]+\.\d{2}) \|$/gm)].map((r) => r[3]),
      subtotal_text: val('Subtotal'), vat_text: val('VAT 15%'), total_text: val('Total due'),
    };
  }
  return { kind: 'other', ...base };
}

/**
 * Arm D form reply. sloppy: on every seventh file (by number) the first form has a quote with one
 * digit changed and drops the last item of a list; a careful second form follows the harness's
 * refusal. lazy: never fills the form for every eleventh file, so the ledger must show it.
 */
function formReply(messages, opts) {
  const m = /^File: (doc_(\d{4})\.md)\n\n([\s\S]*)$/.exec(messages[1].content);
  const n = Number(m[2]);
  const attempt = messages.filter((x) => x.role === 'assistant').length + 1;
  if (opts.lazy && n % 11 === 0) return 'I could not read this document.';
  const form = formFromDoc(m[3]);
  if (opts.sloppy && attempt === 1 && n % 7 === 0) {
    const bump = (s) => s.replace(/(\d)(?!.*\d)/, (d) => String((Number(d) + 1) % 10));
    if (form.quote) form.quote = bump(form.quote);
    if (form.lines && form.lines.length > 1) form.lines.pop();
    if (form.decisions && form.decisions.length) form.decisions[0].quote = bump(form.decisions[0].quote);
    if (form.item_amounts && form.item_amounts.length > 1) form.item_amounts[0] = bump(form.item_amounts[0]);
  }
  return JSON.stringify(form);
}

function actionsOf(content) {
  try { return JSON.parse(content).actions || []; } catch { return []; }
}
const json = (actions) => JSON.stringify({ actions });

function reply(messages, opts = {}) {
  const role = /ROLE: (\w+)/.exec(messages[0].content)[1];
  if (role === 'form') return formReply(messages, opts);
  // replies the harness could use; a cut or garbled reply does not count
  const mine = messages.filter((m) => m.role === 'assistant' && actionsOf(m.content).length);
  const lastGood = messages.lastIndexOf(mine[mine.length - 1]);
  const sinceLast = messages.slice(lastGood + 1).filter((m) => m.role === 'user').map((m) => m.content).join('\n');
  const first = messages[1].content;

  if (role === 'solo') {
    if (!mine.length) return json([{ type: 'list' }]);
    const listMsg = messages.find((m) => m.role === 'user' && /^\d+\. list: /m.test(m.content));
    const sizes = [...listMsg.content.matchAll(/^(doc_\d{4}\.md) (\d+)$/gm)].map((m) => ({ file: m[1], tokens: Number(m[2]) }));
    const asked = new Set(mine.flatMap((m) => actionsOf(m.content)).filter((a) => a.type === 'read').flatMap((a) => a.files));
    const fresh = filesIn(sinceLast).flatMap((f) => factsFromDoc(f.file, f.text).map((x) => ({ ...x, file: f.file })));
    const note = fresh.length ? [{ type: 'note', text: JSON.stringify(fresh) }] : [];
    const next = [];
    let budget = 0;
    for (const s of sizes) {
      if (asked.has(s.file)) continue;
      if (next.length && budget + s.tokens > 24000) break;
      next.push(s.file); budget += s.tokens;
    }
    if (next.length) return json([...note, { type: 'read', files: next }]);
    const notes = [...mine.flatMap((m) => actionsOf(m.content)).filter((a) => a.type === 'note').flatMap((a) => JSON.parse(a.text)), ...fresh];
    const S = structure(notes);
    return json(answerActions(solve(S), S.suspicious, { byFact: false, sloppy: opts.sloppy }));
  }

  if (role === 'worker') {
    if (mine.length) return json([{ type: 'done' }]);
    const facts = filesIn(first).flatMap((f) => factsFromDoc(f.file, f.text).map((x) => ({ type: 'fact', subject: x.subject, statement: x.statement, source: f.file, quote: x.quote })));
    if (opts.sloppy) facts.forEach((f, i) => { if (i % 7 === 3) f.quote = f.quote.replace(/(\d)(?!.*\d)/, (d) => String((Number(d) + 1) % 10)); });
    return json([...facts, { type: 'done' }]);
  }

  // per-line final stage (harness 1.4.0): the first message holds the line's part of the case file
  if (role === 'line') {
    const L = /^## Your line: (L\d{2})$/m.exec(first)[1];
    const sent = mine.flatMap((m) => actionsOf(m.content));
    const facts = exportFacts(first);
    const S = structure(facts);
    const sol = solve(S);
    // the line as the brief's rules give it, with the list items; cannot_be_established names its blocking amendment and cites the approval (1.4.2)
    const answer = () => answerActions(sol, [], { byFact: true, sloppy: opts.sloppy }).filter((a) => (a.type === 'line' && a.line === L) || a.type === 'add').map((a) => {
      if (a.type !== 'line' || a.status !== 'cannot_be_established') return a;
      return { ...a, blocked_by: sol.lines[L].blocked, cite: `F${sol.lines[L].fact}` };
    });
    // abstain (1.4.2): after a false abstention, find the governing document in the corpus, record a fact from it and cite that
    if (opts.abstain && sent.some((a) => a.pretend) && sol.lines[L] && sol.lines[L].status === 'established') {
      const s = sol.lines[L];
      const rec = /^\d+\. fact: recorded F(\d+)/m.exec(sinceLast);
      if (rec) return json([...answer().map((a) => (a.type === 'line' ? { ...a, cite: `F${rec[1]}` } : a)), { type: 'done' }]);
      const read = filesIn(sinceLast);
      if (read.length) {
        const fx = read.flatMap((x) => factsFromDoc(x.file, x.text).map((y) => ({ ...y, file: x.file }))).find((y) => {
          const p = y.statement.split('|');
          return p[0] === 'AMENDMENT' ? p[1] === s.doc && p[2] === PRJ && p[3] === L : p[0] === 'ORIGINAL' && p[1] === L && p[4] === s.doc && p[5] === PRJ && p[6] === 'executed';
        });
        if (fx) return json([{ type: 'fact', subject: fx.subject, statement: fx.statement, source: fx.file, quote: fx.quote }]);
        return json([...answer(), { type: 'done' }]);
      }
      const title = new RegExp(`^# (Amendment|Contract Agreement) ${s.doc}(\\s|$)`);
      const listed = [...sinceLast.matchAll(/^- (doc_\d{4}\.md): (.*)$/gm)].filter((m) => title.test(m[2])).map((m) => m[1]);
      if (listed.length) return json([{ type: 'read', files: listed }]);
      if (/^\d+\. line: REFUSED: cannot_be_established/m.test(sinceLast)) return json([{ type: 'search', id: s.doc }]);
    }
    // the harness listed the corpus files that name a blocking amendment (1.4.2): keep a true abstention, correct a false one
    if (/^Check it: rule 5 applies only if/m.test(sinceLast)) {
      const s = sol.lines[L];
      if (s && s.status === 'cannot_be_established') return json([{ type: 'done' }]);
      return json(opts.dawdle ? answer() : [...answer(), { type: 'done' }]);
    }
    // a none the harness held back (1.4.1) is confirmed once
    if (/^\d+\. none: held back/m.test(sinceLast)) return json([sent.filter((a) => a.type === 'none' && a.cite).pop(), { type: 'done' }]);
    if (sent.some((a) => (a.type === 'line' && !a.pretend) || (a.type === 'none' && a.cite))) return json([{ type: 'done' }]);
    if (opts.abstain && !sent.length && sol.lines[L]) {
      const s = sol.lines[L];
      const amd = s.status === 'established' && /^AMD-/.test(s.doc || '') ? s.doc : null;
      const appr = amd ? S.records.flatMap((r) => r.decisions).find((x) => x.amd === amd && x.decision === 'approved') : null;
      const base = { type: 'line', line: L, status: 'cannot_be_established', currency: s.cur, approved_amount: null, counted_invoiced: s.invoiced / 100, outstanding: null };
      if (appr) return json([{ ...base, blocked_by: amd, cite: `F${appr.fact}`, reason: `${amd} is approved but its document is not in the case file`, pretend: true }]);
      if (!amd && s.status === 'established' && Number(L.slice(1)) % 3 === 0) return json([{ ...base, reason: `Need to check whether ${L} has an approved amendment.`, pretend: true }]);
    }
    if (opts.dawdle && !/^WARNING: /m.test(sinceLast)) {
      if (!sent.length && Number(L.slice(1)) % 5 === 0) return json([{ type: 'none', reason: `Need to check whether ${L} has a later amendment.` }]);
      return json([{ type: 'find', terms: [L, 'amendment'] }]);
    }
    const acts = answer();
    if (!acts.some((a) => a.type === 'line')) {
      const f = facts.find((x) => new RegExp(`\\b${L}\\b`).test(`${x.subject} ${x.statement}`));
      acts.unshift({ type: 'none', cite: f ? `F${f.id}` : undefined, reason: `${L} is not a line of the executed contract of ${PRJ}` });
    }
    // dawdle: done only in the next reply, so tests can see that the reminders stop once the line is written
    return json(opts.dawdle ? acts : [...acts, { type: 'done' }]);
  }
  if (role === 'closing') {
    // dawdle (1.4.2): look things up until the harness warns that replies are running out
    if (opts.dawdle && !/^WARNING: /m.test(sinceLast)) return json([{ type: 'find', terms: ['invoice'] }]);
    const S = structure(exportFacts(first));
    const acts = answerActions(solve(S), S.suspicious, { byFact: true, sloppy: opts.sloppy }).filter((a) => a.type === 'add');
    return json([...acts, { type: 'submit', reporting_date: RD }]);
  }

  // reviewer and lead (harness 1.2.0) start from an index: first export every subject it lists
  if (!mine.length) {
    const line = /^Subjects with facts \(subject: number of facts\): (.*)$/m.exec(first);
    const subjects = line ? [...line[1].matchAll(/([^,]+?): \d+(?:, |$)/g)].map((m) => m[1].trim()) : [];
    return json(subjects.map((subject) => ({ type: 'export', subject })));
  }
  const seen = new Map();
  for (const m of messages) if (m.role === 'user') for (const f of exportFacts(m.content)) seen.set(f.id, f);
  const facts = [...seen.values()];
  const S = structure(facts);
  const sol = solve(S);

  if (role === 'reviewer') {
    if (mine.length > 1) return json([{ type: 'done' }]);
    const acts = Object.entries(sol.lines).map(([line, s]) => ({
      type: 'decide', subject: line, statement: `LINE|${line}|${s.status}|${s.cur}|${s.cents === null ? '' : s.cents}|${s.doc || ''}|${s.file || ''}|${s.invoiced}`, facts: [`F${s.fact}`],
    }));
    return json([...acts, { type: 'done' }]);
  }

  // lead: from the reviewer's decisions (shown in full in the index) when present, otherwise from the facts
  const decisions = exportDecisions(first).filter((d) => d.statement.startsWith('LINE|'));
  for (const d of decisions) {
    const p = d.statement.split('|');
    const s = sol.lines[p[1]];
    if (!s) continue;
    Object.assign(s, { status: p[2], cur: p[3], cents: p[4] === '' ? null : Number(p[4]), doc: p[5] || null, file: p[6] || null, fact: d.facts[0], invoiced: Number(p[7]) });
    s.outstanding = s.cents === null ? null : s.cents - s.invoiced;
  }
  return json(answerActions(sol, S.suspicious, { byFact: true, sloppy: opts.sloppy }));
}

module.exports = { reply, factsFromDoc, formFromDoc };
