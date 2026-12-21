#!/usr/bin/env node
'use strict';
/*
 * Runs arm D or arm A against a model of your choice, over any OpenAI-compatible
 * chat-completions endpoint, a local server included.
 *
 *   node tools/run-model.js --set lcc01/out/seed-1-50 \
 *        --url http://localhost:8080/v1/chat/completions --model-id my-model --window 32768
 *
 * Why this tool exists: the harness itself (lcc01/harness/run.js, frozen) accepts three model
 * names at one provider and reads its key from one fixed variable. This tool changes no frozen
 * file. It adds your model's context window and prices to the model table the harness exports,
 * for the length of this process, and then calls the harness's own runArms().
 *
 * Options (node tools/run-model.js --help prints one line for each)
 *   --set <folder>          a generated set, for example lcc01/out/seed-1-50            (required)
 *   --url <url>             the full chat-completions address of your server or provider (required)
 *   --model-id <name>       the model name your endpoint expects                        (required)
 *   --window <tokens>       the model's context window (required for a model the harness does not know)
 *   --arms D | A | A,D      default D. Arms B and C need an engine that is not in this repository.
 *   --price-in <usd> --price-cached <usd> --price-out <usd>
 *                           USD per million tokens. A model the harness knows has its prices in
 *                           the harness; a price you leave out is taken from there. For any other
 *                           model: --price-in and --price-out default to 0 on a local host and are
 *                           required on any other host, because the spending cap can only work
 *                           with true prices; --price-cached defaults to the input price.
 *   --price-override        for a model the harness knows: accept a typed price that is lower than
 *                           the harness's. Without it the tool stops and shows both prices.
 *   --live --cap <usd>      both required for any host other than localhost or 127.0.0.1
 *   --key-env <NAME>        environment variable holding the API key (default LCC01_API_KEY).
 *                           A local host needs no key: it is sent the word "local", whatever is in
 *                           your environment, unless you pass this option. There is no option that
 *                           takes the key itself.
 *   --min-interval-ms <n>   least time between two requests, for a rate-limited endpoint
 *   --body <json>           extra fields to add to every request body
 *   --out <folder>          where the run folder goes (default runs-local/ at the repository root).
 *                           A run folder that is lcc01/ or inside it is refused.
 *   --run-id <name>         name of the run folder (default: time, set and model)
 *   --resume-ledger <file>  arm D: reuse the accepted rows of an interrupted run's ledger.jsonl
 *   --stall-ms <n> --timeout-ms <n>   as in the harness
 *   --help                  print the options and stop
 *
 * What the harness sends: streaming requests with max_tokens (4,096 in arm D, 16,384 in arm A),
 * response_format {"type":"json_object"} and stream_options {"include_usage":true}, and the header
 * "Authorization: Bearer <key>". A server that rejects streaming, max_tokens or response_format
 * cannot be used without a change to the harness. A server that answers HTTP 400 with a message
 * that names stream_options is sent the request again without that field, and the run goes on.
 * When a server sends no token counts, with or without that field, the harness books a worst case
 * for the call in place of a measurement: one token for every three characters of the prompt,
 * and the full max_tokens as output. The run's usage.jsonl marks such calls "worst_case", and
 * this tool counts them at the end, but the harness's summary still says "Cost is measured".
 *
 * The window: arm A needs a far larger window than arm D. The harness asks for max_tokens 16,384
 * in every arm A request and keeps the arm A conversation under 75% of the window less those
 * 16,384 tokens, by removing file contents, oldest first. It does not send a request when 1.1 x
 * the prompt plus max_tokens is more than the window. From these rules and the documents of the
 * set the tool works out a smallest window for each arm. For arm D it is the window at which the
 * largest document is still sent. For arm A it is a lower limit: below it, the largest document,
 * read alone, is removed before the model sees it. At the limit itself the document can still be
 * removed, because the model's read request and the lines the harness puts around the file add a
 * few dozen tokens that the tool does not count. The tool stops before any request if your window
 * is below the limit of an arm you asked for. A model that reads many documents in one step needs
 * far more, and the tool prints a note when one full read (up to 30,000 tokens) does not fit.
 *
 * The key: when a key is sent (any host that is not local, or --key-env), its value is taken out
 * of a server's error text before the harness stores it, the run folder is searched for it after
 * the run, and every occurrence is replaced with "[key removed]". Only the exact value is looked
 * for, not a part of it and not an encoded form, and a key of fewer than 8 characters is not
 * looked for at all: look through a run folder before you publish it.
 *
 * A redirect is not followed. The tool names the address the server pointed to, and nothing is
 * sent there. At the first check, before the run, that ends the tool; during a run the harness
 * counts it as a failed call.
 *
 * When no call of a run succeeds, the tool says that this is not a result and ends with code 1.
 *
 * Exit code 0: the run finished. 1: nothing answered, the server redirected, no call of the run
 * succeeded (that is not a result), or an error. 2: the command was refused. Every refusal
 * happens before any request is sent.
 *
 * Tested on Node 22 against the kit's own mock server (node lcc01/harness/mock-server.js) and
 * small test servers on 127.0.0.1 only. No real provider and no other server software was tried.
 * Written for Node 18 or later, no packages.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const HARNESS_DIR = path.join(ROOT, 'lcc01', 'harness');
const harness = require(path.join(HARNESS_DIR, 'run.js'));
const forms = require(path.join(HARNESS_DIR, 'forms.js'));

const LOCAL_KEY = 'local'; // sent to a local host in place of a key: the harness wants some text
const KEY_MARK = '[key removed]';
const MIN_KEY_LENGTH = 8; // a shorter key is not searched for: it could match ordinary words
const REDIRECTS = [301, 302, 303, 307, 308];

let secret = null; // the key value to keep out of files and output, once it is known
const clean = (text) => (secret ? String(text).split(secret).join(KEY_MARK) : String(text));
const say = (text) => console.log(clean(text));
const warn = (text) => console.error(clean(text));
function fail(msg, code = 2) { warn(`error: ${msg}`); process.exit(code); }
const n = (x) => x.toLocaleString('en-US');
const listAnd = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

const USAGE = 'usage: node tools/run-model.js --set <folder> --url <chat-completions URL> --model-id <name> [options]\nnode tools/run-model.js --help prints one line for each option.';
const OPTIONS = [
  ['--set <folder>', 'required. A generated set, for example lcc01/out/seed-1-50.'],
  ['--url <url>', 'required. The full chat-completions address, for example http://localhost:8080/v1/chat/completions.'],
  ['--model-id <name>', 'required. The model name your server or provider expects.'],
  ['--window <tokens>', "the model's context window. Required unless the harness knows the model."],
  ['--arms D | A | A,D', 'which arms to run. Default D. Arm A needs a far larger window than arm D.'],
  ['--price-in <usd>', 'price of input tokens, USD per million. Required for a model the harness does not know on a host that is not local.'],
  ['--price-cached <usd>', "price of cached input tokens, USD per million. Default: the harness's own cached price for a model it knows; the input price for any other model."],
  ['--price-out <usd>', 'price of output tokens, USD per million. Required like --price-in.'],
  ['--price-override', "accept a typed price that is lower than the harness's own price for a model it knows."],
  ['--live', 'required for any host other than localhost or 127.0.0.1: such a host may cost money.'],
  ['--cap <usd>', 'the most one arm may spend, in USD. Required with --live.'],
  ['--key-env <NAME>', 'send the key held in this environment variable. Default LCC01_API_KEY. Without this option a local host is sent the word "local".'],
  ['--min-interval-ms <n>', 'least time between two requests, for a rate-limited endpoint.'],
  ['--body <json>', 'extra fields to add to every request body, as one JSON object.'],
  ['--out <folder>', 'where the run folder goes. Default: runs-local at the repository root. A run folder inside lcc01 is refused.'],
  ['--run-id <name>', 'name of the run folder. Default: time, set and model. A folder that exists is refused.'],
  ['--resume-ledger <file>', "arm D: reuse the accepted rows of an interrupted run's ledger.jsonl."],
  ['--stall-ms <n>', 'longest silence inside one reply before the harness gives it up.'],
  ['--timeout-ms <n>', 'longest time for one request.'],
  ['--help', 'print this list and stop.'],
];

function help() {
  const lines = ['Runs arm D or arm A of the LCC-01 harness against a model of your choice.', '', USAGE.split('\n')[0], '', ...OPTIONS.map(([flag, text]) => `  ${flag.padEnd(24)}${text}`), ''];
  try {
    const lim = harnessLimits();
    lines.push(`The harness asks for max_tokens ${n(lim.armD)} per reply in arm D and ${n(lim.armA)} in arm A.`,
      `Arm A keeps those ${n(lim.armA)} tokens free and holds its conversation under ${pct(lim.share)}% of the window less that amount.`,
      'The tool works out a lower limit of the window for your set and stops before any request if yours is below it.',
      'For arm A that limit may not be enough: at it, the largest document, read alone, can still be removed before the model sees it.');
  } catch (e) {
    lines.push(`The max_tokens values are not shown: ${e.message}`);
  }
  lines.push('Exit code 0: the run finished. 1: nothing answered, the server redirected, no call of the run succeeded, or an error. 2: the command was refused.',
    'The comment at the top of tools/run-model.js says more.');
  return lines.join('\n');
}

function parse(argv) {
  const o = { arms: ['D'], keyEnv: 'LCC01_API_KEY', out: path.join(ROOT, 'runs-local'), price: {} };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = () => { if (i + 1 >= argv.length) fail(`${k} needs a value\n${USAGE}`); return argv[++i]; };
    const num = () => { const x = Number(v()); if (!Number.isFinite(x) || x < 0) fail(`${k} needs a number that is not negative`); return x; };
    if (k === '--set') o.set = path.resolve(v());
    else if (k === '--url') o.url = v();
    else if (k === '--model-id') o.modelId = v();
    else if (k === '--window') o.window = num();
    else if (k === '--arms') o.arms = [...new Set(v().split(',').map((x) => x.trim().toUpperCase()).filter(Boolean))]; // an arm named twice runs once
    else if (k === '--price-in') o.price.input = num();
    else if (k === '--price-cached') o.price.cached = num();
    else if (k === '--price-out') o.price.output = num();
    else if (k === '--price-override') o.priceOverride = true;
    else if (k === '--live') o.live = true;
    else if (k === '--cap') o.cap = num();
    else if (k === '--key-env') { o.keyEnv = v(); o.keyEnvGiven = true; }
    else if (k === '--min-interval-ms') o.minIntervalMs = num();
    else if (k === '--body') { try { o.body = JSON.parse(v()); } catch (e) { fail('--body must be a JSON object'); } }
    else if (k === '--out') o.out = path.resolve(v());
    else if (k === '--run-id') o.runId = v();
    else if (k === '--resume-ledger') o.resumeLedger = path.resolve(v());
    else if (k === '--stall-ms') o.stallMs = num();
    else if (k === '--timeout-ms') o.timeoutMs = num();
    else if (k === '--help' || k === '-h') { console.log(help()); process.exit(0); }
    else fail(`unknown argument ${k}\n${USAGE}`);
  }
  return o;
}

const pct = (share) => Number((share * 100).toFixed(2));

/*
 * The harness's limits. It exports one of them; the others are plain numbers in its source, so
 * they are read from the text of the frozen files. If one is not found the tool stops: it does
 * not guess.
 */
function harnessLimits() {
  const text = {};
  const find = (file, what, re) => {
    if (!text[file]) text[file] = fs.readFileSync(path.join(HARNESS_DIR, file), 'utf8');
    const all = [...text[file].matchAll(re)];
    const nums = all.length === 1 ? all[0].slice(1).map(Number) : [];
    if (!nums.length || nums.some((x) => !(x > 0))) throw new Error(`cannot find ${what} in lcc01/harness/${file}. This tool reads the harness's limits from its source and does not guess them. The harness here calls itself ${harness.HARNESS_VERSION}.`);
    return nums;
  };
  const armA = harness.KIMI && harness.KIMI.maxTokens; // max_tokens of every arm A request, whatever the model
  if (!(armA > 0)) throw new Error('the harness does not export the arm A reply limit (KIMI.maxTokens). This tool does not guess it.');
  const [armD] = find('forms.js', 'the arm D reply limit (FORM_MAX_TOKENS)', /const FORM_MAX_TOKENS = (\d+);/g);
  const [margin] = find('run.js', 'the rule for a prompt that does not fit the window', /est \* ([\d.]+) \+ maxTokens > MODEL\.window/g);
  const [share] = find('run.js', "arm A's share of the window", /windowManager\(ctx, Math\.floor\(MODEL\.window \* ([\d.]+)\) - MODEL\.maxTokens\)/g);
  const [readCap] = find('run.js', 'the size of one read (READ_TOKENS_PER_ACTION)', /const READ_TOKENS_PER_ACTION = (\d+);/g);
  const [soloTurns] = find('run.js', "arm A's number of replies (MAX_TURNS)", /const MAX_TURNS = \{ solo: (\d+),/g);
  const [msMin, msMax] = find('run.js', 'the limits of --stall-ms and --timeout-ms', /o\[k\] >= (\d+) && o\[k\] <= (\d+)/g);
  return { armA, armD, margin, share, readCap, soloTurns, msMin, msMax };
}

/*
 * Is the window large enough for each arm on this set? Two rules of the harness decide:
 *   - it does not send a request when <margin> x the prompt plus max_tokens is more than the window;
 *   - in arm A it keeps the conversation under <share> of the window less max_tokens, by removing
 *     file contents, oldest first.
 * The smallest window for arm D is the one at which the largest document is still sent. For arm A
 * it is a lower limit: below it, the first request is not sent, or the largest document, read
 * alone, is removed before the model sees it. At the limit itself that document can still be
 * removed: the model's read request and the lines the harness puts around the file add a few
 * dozen tokens, and they are not counted here. A model may need far more.
 * Token counts are the harness's own estimate, four characters per token. Returns, per arm, the
 * smallest window and, if this window is smaller, the reason to refuse; for arm A also a note
 * when the window is allowed but one full read does not fit.
 */
function windowNeeds(set, window, lim) {
  const est = (chars) => Math.ceil(chars / 4);
  if (typeof forms.FORM_PROMPT !== 'string' || !harness._internals || !harness._internals.PROMPTS || typeof harness._internals.PROMPTS.solo !== 'function') throw new Error('the harness does not export its prompts (FORM_PROMPT, PROMPTS.solo), so the tool cannot work out the window an arm needs');
  const name = path.basename(set);
  const corpus = path.join(set, 'public', 'corpus');
  let largest = { file: '', text: '' };
  let corpusTokens = 0;
  for (const f of fs.readdirSync(corpus).filter((x) => /^doc_\d{4}\.md$/.test(x)).sort()) {
    const text = fs.readFileSync(path.join(corpus, f), 'utf8');
    corpusTokens += est(text.length);
    if (text.length > largest.text.length) largest = { file: f, text };
  }

  // arm D: one request per document; the largest document makes the largest first request
  const promptD = est(`system\n${forms.FORM_PROMPT}\nuser\nFile: ${largest.file}\n\n${largest.text}`.length);
  const D = { min: Math.ceil(promptD * lim.margin + lim.armD), refuse: null };
  if (promptD * lim.margin + lim.armD > window) {
    D.refuse = `arm D needs a window of at least ${n(D.min)} tokens on ${name}; the window is ${n(window)}. The harness asks for max_tokens ${n(lim.armD)} in every arm D request and does not send a request when ${lim.margin} x the prompt plus ${n(lim.armD)} is more than the window. The largest document here (${largest.file}) makes a prompt of about ${n(promptD)} tokens, so it would not be sent.`;
  }

  // arm A: one long conversation. The harness's prompt names the window, so put this one in.
  const system = harness._internals.PROMPTS.solo(lim.soloTurns).split(n(harness.KIMI.window)).join(n(window));
  const user = `${fs.readFileSync(path.join(set, 'public', 'BRIEF.md'), 'utf8')}\n\nStart when ready.`;
  const promptA = est(`system\n${system}\nuser\n${user}`.length);
  const room = Math.floor(window * lim.share) - lim.armA; // the conversation the harness keeps
  const first = est(`${system}\n${user}`.length); // the first message, as the harness measures the conversation
  const withLargest = est(system.length + user.length + largest.text.length + 2); // the least the conversation holds when the largest document is in it
  const A = { min: Math.max(Math.ceil(promptA * lim.margin + lim.armA), Math.ceil((lim.armA + withLargest) / lim.share)), refuse: null, note: null };
  const rules = `The harness asks for max_tokens ${n(lim.armA)} in every arm A request.`;
  if (promptA * lim.margin + lim.armA > window) {
    A.refuse = `arm A needs a window of at least ${n(A.min)} tokens on ${name}; the window is ${n(window)}. ${rules} It does not send a request when ${lim.margin} x the prompt plus ${n(lim.armA)} is more than the window, and the first prompt here is about ${n(promptA)} tokens, so no request would be sent. Arm D needs a window of ${n(D.min)} tokens for this set.`;
  } else if (withLargest > room) {
    A.refuse = `arm A needs a window of at least ${n(A.min)} tokens on ${name}; the window is ${n(window)}. ${rules} It keeps the conversation under ${pct(lim.share)}% of the window less those ${n(lim.armA)} tokens, by removing file contents; ${room > 0 ? `that is ${n(room)} tokens here` : 'at this window that leaves nothing'}. The first message and the largest document (${largest.file}) are about ${n(withLargest)} tokens together, so that document would be removed before the model is shown it. Arm D needs a window of ${n(D.min)} tokens for this set.`;
  } else {
    const read = Math.min(lim.readCap, corpusTokens); // the most one read action returns on this set
    if (first + read > room) {
      A.note = `arm A at this window: the harness keeps the conversation under ${n(room)} tokens (${pct(lim.share)}% of the window less ${n(lim.armA)} for the reply) and removes file contents beyond that, oldest first. The first message takes about ${n(first)} of them. One read action can return up to ${n(read)} tokens of documents here, and a read that does not fit in what is left is removed before the model sees it. A model has to read in smaller steps at this window.`;
    }
  }
  return { A, D };
}

// The true path of a folder that may not exist yet: links followed, and the spelling of what exists on disk.
function realPath(p) {
  let head = path.resolve(p);
  const tail = [];
  for (;;) {
    try { return path.join(fs.realpathSync.native(head), ...tail); } catch (e) { /* not there yet: try the folder above */ }
    const up = path.dirname(head);
    if (up === head) return path.resolve(p);
    tail.unshift(path.basename(head));
    head = up;
  }
}

// Is child the folder parent, or inside it? Letter case does not count where the file system ignores it.
function inside(child, parent) {
  const fold = (s) => (process.platform === 'win32' || process.platform === 'darwin' ? s.toLowerCase() : s);
  const c = fold(realPath(child));
  const p = fold(realPath(parent));
  return c === p || c.startsWith(p + path.sep);
}

/*
 * fetch, for this process only. A redirect is never followed: the harness is handed an error in
 * its place, so the documents stay with the host that was named. And the key is taken out of a
 * server's error text before the harness stores that text. Returns what was seen.
 */
function guardFetch() {
  const real = globalThis.fetch;
  const seen = { redirect: null, keyInErrors: 0 };
  globalThis.fetch = async (input, init = {}) => {
    const res = await real(input, { ...init, redirect: 'manual' });
    if (REDIRECTS.includes(res.status)) {
      const loc = res.headers.get('location');
      let to = 'an address the server did not name';
      if (loc) { try { to = new URL(loc, typeof input === 'string' ? input : input.url).href; } catch (e) { to = loc; } }
      if (!seen.redirect) seen.redirect = { status: res.status, to };
      if (res.body) res.body.cancel().catch(() => {});
      return new Response(clean(`redirect to ${to} not followed (tools/run-model.js)`), { status: res.status });
    }
    if (!res.ok && secret) {
      const text = await res.text();
      seen.keyInErrors += text.split(secret).length - 1;
      return new Response(res.status === 304 ? null : clean(text), { status: res.status, statusText: res.statusText, headers: res.headers });
    }
    return res;
  };
  return seen;
}

// Replaces the key value in every file under dir. Returns the files changed, the count, and the files that could not be read or written.
function cleanFolder(dir) {
  const bytes = (s) => Buffer.from(s, 'utf8').toString('latin1'); // one character per byte, so any file can be searched and written back unchanged
  const shapes = [...new Set([secret, JSON.stringify(secret).slice(1, -1)])].map(bytes); // as it is, and as JSON writes it
  const found = { files: [], hits: 0, failed: [] };
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (!e.isFile()) continue;
      try {
        let text = fs.readFileSync(p, 'latin1');
        let hits = 0;
        for (const s of shapes) { const parts = text.split(s); hits += parts.length - 1; text = parts.join(KEY_MARK); }
        if (hits) { fs.writeFileSync(p, text, 'latin1'); found.files.push(path.relative(dir, p).replace(/\\/g, '/')); found.hits += hits; }
      } catch (err) { found.failed.push(path.relative(dir, p).replace(/\\/g, '/')); }
    }
  };
  if (fs.existsSync(dir)) walk(dir);
  return found;
}

async function main() {
  const o = parse(process.argv.slice(2));
  if (!o.set || !o.url || !o.modelId) fail(`--set, --url and --model-id are required\n${USAGE}`);
  const missing = ['public/BRIEF.md', 'public/corpus', 'manifest.json', 'hidden/answer_key.json'].filter((f) => !fs.existsSync(path.join(o.set, f)));
  if (missing.length) fail(`${o.set} is not a generated set (no ${missing.join(', ')})`);
  if (!o.arms.length || o.arms.some((a) => a !== 'A' && a !== 'D')) fail('--arms takes A, D or A,D. Arms B and C need the case-file engine, which is not in this repository.');
  if (o.body !== undefined && (o.body === null || typeof o.body !== 'object' || Array.isArray(o.body))) fail('--body must be a JSON object');
  let url;
  try { url = new URL(o.url); } catch (e) { fail(`--url is not a URL: ${o.url}`); }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') fail('--url must start with http:// or https://');
  if (url.username || url.password || url.search) fail('--url must not carry a user name, a password or a query string: the harness writes the URL into the run summary');
  // the same rule as the harness: only these two names count as local
  const local = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
  if (!local) {
    if (url.protocol !== 'https:') fail('a host other than localhost or 127.0.0.1 must be reached over https, because the key is sent to it');
    if (!o.live || !(o.cap > 0)) fail('a host other than localhost or 127.0.0.1 may cost money: pass --live and --cap <USD per arm>');
  }
  // the harness would refuse these too, but only after the first request of this tool
  if (o.cap !== undefined && !(o.cap > 0)) fail('--cap must be a positive number of USD per arm');
  const limits = harnessLimits();
  for (const [flag, ms] of [['--stall-ms', o.stallMs], ['--timeout-ms', o.timeoutMs]]) {
    if (ms !== undefined && !(ms >= limits.msMin && ms <= limits.msMax)) fail(`${flag} must be between ${limits.msMin} and ${limits.msMax}, as in the harness`);
  }

  // the model. A name counts as known only if the harness's table itself holds it.
  const known = Object.prototype.hasOwnProperty.call(harness.MODELS, o.modelId) ? harness.MODELS[o.modelId] : null;
  const typed = ['input', 'cached', 'output'].filter((k) => o.price[k] !== undefined);
  const priceFlag = { input: '--price-in', cached: '--price-cached', output: '--price-out' };
  if (!known) {
    if (o.window === undefined) fail(`--window <tokens> is required: the harness does not know the model ${o.modelId}`);
    if (!local && (o.price.input === undefined || o.price.output === undefined)) fail(`for a host other than localhost or 127.0.0.1 give --price-in and --price-out (USD per million tokens; 0 if the model is free): the harness has no prices for ${o.modelId}, and the cap is checked against them`);
  } else {
    const lower = typed.filter((k) => o.price[k] < known.price[k]);
    if (lower.length && !o.priceOverride) fail(`the harness has its own prices for ${o.modelId}, and ${lower.map((k) => `your ${priceFlag[k]} ${o.price[k]} is lower than its ${known.price[k]}`).join(', ')} (USD per million tokens). The spending cap is counted with these prices, so a price that is too low lets a run spend more than the cap. Leave the price options out to use the harness's prices, or pass --price-override to use yours.`);
  }

  // the key: from the environment only, never from the command line. A local host gets none of it unless asked.
  let apiKey = LOCAL_KEY;
  const keySent = !local || Boolean(o.keyEnvGiven);
  if (keySent) {
    apiKey = process.env[o.keyEnv] || null;
    if (!apiKey) fail(`no API key: set the environment variable ${o.keyEnv} (or name another one with --key-env)`);
    if (apiKey.length >= MIN_KEY_LENGTH) secret = apiKey;
  }

  // window and prices go into the table the harness exports, for this process only
  const price = { input: 0, cached: 0, output: 0, ...(known ? known.price : {}), ...o.price };
  // a model the harness does not know, and no cache price given: book cached tokens at the input price.
  // For a model it knows, a price that was not typed stays the harness's own.
  if (!known && o.price.cached === undefined) price.cached = price.input;
  const profile = { window: o.window !== undefined ? o.window : known.window, price };
  const body = o.body !== undefined ? o.body : known && known.body;
  if (body) profile.body = body;
  const gap = o.minIntervalMs !== undefined ? o.minIntervalMs : known && known.minIntervalMs;
  if (gap) profile.minIntervalMs = gap;
  Object.defineProperty(harness.MODELS, o.modelId, { value: profile, enumerable: true, writable: true, configurable: true }); // a plain entry, whatever the name

  // is the window large enough for each arm on this set?
  const need = windowNeeds(o.set, profile.window, limits);
  for (const arm of o.arms) if (need[arm].refuse) fail(need[arm].refuse);

  // the run folder: new, and outside the kit (lcc01/), the saved runs included
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const tidy = (s) => s.replace(/[^A-Za-z0-9._-]+/g, '_');
  const runId = o.runId !== undefined ? o.runId : `${stamp}-${tidy(path.basename(o.set))}-${tidy(o.modelId)}`;
  if (!/^[A-Za-z0-9._-]+$/.test(runId) || /^\.+$/.test(runId)) fail('--run-id may hold letters, digits, dot, dash and underscore only');
  const runDir = path.join(o.out, runId);
  if (inside(runDir, path.join(HARNESS_DIR, 'runs'))) fail('the run folder must not be lcc01/harness/runs or inside it: that folder holds the saved runs. Choose another --out.');
  if (inside(runDir, path.join(ROOT, 'lcc01'))) fail('the run folder must not be lcc01 or inside it: that folder holds the kit, and this tool adds nothing to it. Choose another --out, for example the default, runs-local at the repository root.');
  if (fs.existsSync(runDir)) fail(`${runDir} already exists: choose another --run-id (the harness would delete its arm folders)`);
  if (o.resumeLedger && !fs.existsSync(o.resumeLedger)) fail(`--resume-ledger: ${o.resumeLedger} not found`);

  // From here on requests are sent. First: is anything listening, and at this address?
  // A dead address would otherwise cost three slow attempts per document.
  const guard = guardFetch();
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 10000);
    await fetch(o.url, { method: 'GET', signal: ctl.signal }).finally(() => clearTimeout(timer));
  } catch (e) {
    fail(`nothing answers at ${url.origin} (${(e.cause && (e.cause.code || e.cause.message)) || e.name}). Start the server or correct --url.`, 1);
  }
  const redirected = () => `a redirect (HTTP ${guard.redirect.status}) to ${guard.redirect.to}. This tool does not follow redirects, so nothing was sent there. If that address is the right one, give it with --url.`;
  if (guard.redirect) fail(`${o.url} answers with ${redirected()}`, 1);

  say(`model ${o.modelId}: window ${n(profile.window)} tokens; USD per million tokens: input ${price.input}, cached ${price.cached}, output ${price.output}${profile.minIntervalMs ? `; one request every ${profile.minIntervalMs} ms at most` : ''}`);
  const replaced = known ? typed.filter((k) => price[k] !== known.price[k]) : [];
  if (replaced.length) say(`note: the harness's own prices for this model are input ${known.price.input}, cached ${known.price.cached}, output ${known.price.output}. Your ${listAnd(replaced.map((k) => `${priceFlag[k]} ${price[k]}`))} ${replaced.length === 1 ? 'is' : 'are'} used in place of the harness's. A price you did not type is the harness's.`);
  say(`arms ${o.arms.join(',')} on ${path.basename(o.set)} at ${url.origin}${local ? ' (local)' : `, cap $${o.cap} per arm`}`);
  say(`max_tokens asked per reply: ${o.arms.map((a) => `arm ${a} ${n(a === 'A' ? limits.armA : limits.armD)}`).join(', ')}`);
  say(keySent ? `key: read from the environment variable ${o.keyEnv}` : `key: none. A local host is sent the word "${LOCAL_KEY}" in its place (pass --key-env to send a key).`);
  if (o.arms.includes('A') && need.A.note) say(`note: ${need.A.note}`);
  say('');

  const opts = { set: o.set, arms: o.arms, model: 'http', url: o.url, modelId: o.modelId, live: !!o.live, apiKey, out: o.out, runId };
  if (o.cap !== undefined) opts.cap = o.cap;
  if (o.resumeLedger) opts.resumeLedger = o.resumeLedger;
  if (o.stallMs !== undefined) opts.stallMs = o.stallMs;
  if (o.timeoutMs !== undefined) opts.timeoutMs = o.timeoutMs;
  let result = null;
  let crash = null;
  try { result = await harness.runArms(opts); } catch (e) { crash = e; }

  // the key must not stay in the run folder, whatever happened: clean first, report at the end
  const found = secret ? cleanFolder(runDir) : null;
  const keyReport = () => {
    if (!keySent) return;
    if (!found) { say(`The key in ${o.keyEnv} has fewer than ${MIN_KEY_LENGTH} characters, so the run folder was not searched for it.`); return; }
    if (guard.keyInErrors) warn(`warning: the server sent the key back in its error text, ${guard.keyInErrors} time(s). It was replaced with "${KEY_MARK}" before the text was stored.`);
    if (found.hits) warn(`warning: the key was found ${found.hits} time(s) in ${found.files.length} file(s) of the run folder and replaced with "${KEY_MARK}": ${found.files.slice(0, 5).join(', ')}${found.files.length > 5 ? ` and ${found.files.length - 5} more` : ''}`);
    if (found.failed.length) { warn(`warning: ${found.failed.length} file(s) of the run folder could not be searched for the key: ${found.failed.join(', ')}`); process.exitCode = 1; }
    if (guard.keyInErrors || found.hits || found.failed.length) warn('Only the exact key value is looked for. Look through the run folder yourself before you publish it.');
    else say('The run folder was searched for the key value: not found.');
  };
  if (crash) { keyReport(); throw crash; }

  const { runDir: made, summary } = result;
  if (summary.arms.length && summary.arms.every((a) => a.calls === 0 && a.stop)) {
    warn('No call succeeded. This is not a result.');
    for (const a of summary.arms) warn(`  arm ${a.arm} stopped: ${a.stop}`);
    if (guard.redirect) warn(`The server answered with ${redirected()}`);
    else warn(`Check --url: it must be the full chat-completions address, for example http://localhost:8080/v1/chat/completions. Check --model-id: it must be a name the server knows. ${keySent ? `Check the key in the environment variable ${o.keyEnv}.` : 'If the server wants a key, see --key-env.'}`);
    warn(`The files of this attempt are in ${made}. They are not a run to publish.`);
    keyReport();
    process.exitCode = 1;
    return;
  }

  say(fs.readFileSync(path.join(made, 'summary.md'), 'utf8'));
  say(`run folder: ${made}`);
  say('The cost shown is computed from the prices stated above, not read from your provider.');
  let calls = 0;
  let worst = 0;
  for (const a of summary.arms) {
    const file = path.join(made, `arm-${a.arm}`, 'usage.jsonl');
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, 'utf8').split('\n').filter(Boolean)) { calls++; if (JSON.parse(line).usage_kind === 'worst_case') worst++; }
  }
  if (worst) say(`note: ${worst} of ${calls} calls have no token counts from the server. For those calls the token and cost figures are the harness's worst case, not measurements, although the summary says "measured".`);
  for (const a of summary.arms) if (a.calls === 0 && a.stop) say(`note: arm ${a.arm} made no successful call (${a.stop}). Its row is not a result.`);
  if (guard.redirect) say(`note: during the run the server answered with ${redirected()}`);
  keyReport();
}

main().catch((e) => { warn(`error: ${e.message}`); process.exit(1); });
