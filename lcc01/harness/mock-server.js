'use strict';
/*
 * Local stand-in for an OpenAI-compatible chat endpoint, for testing the harness's HTTP path
 * without a paid model. It answers with the fake model over server-sent events, the way the
 * Nous endpoint does, and can misbehave on purpose:
 *   omitUsage            never send a usage block
 *   failFirst: n         answer the first n requests with HTTP 503
 *   rateLimitFirst: n    answer the first n requests with HTTP 429 and "Retry-After: 1", as a busy
 *                        free model does
 *   cutOnce              cut the first stream before it finishes (connection dropped)
 *   endEarlyOnce         end the first stream cleanly but without a finish reason or usage
 *   lengthOnce           stop the first reply part-way with finish reason "length", as when a
 *                        model reaches its output limit
 *   lengthFirst: n       the same for the first n replies
 *   rejectStreamOptions  answer HTTP 400 to any request that carries stream_options
 * Every request body is kept in `requests` so tests can check what the model was shown.
 *
 *   node harness/mock-server.js [--port 8787]     (prints its URL; Ctrl+C to stop)
 */
const http = require('http');
const fake = require('./fake-model');

function startMock(opts = {}) {
  const requests = [];
  const stats = { served: 0, failed: 0, cut: 0, rejected: 0, length: 0, limited: 0 };
  let cutDone = false;
  let endDone = false;
  let lengthLeft = opts.lengthFirst || (opts.lengthOnce ? 1 : 0);
  const server = http.createServer((req, res) => {
    if (req.method !== 'POST' || !req.url.endsWith('/chat/completions')) { res.writeHead(404).end(); return; }
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      let j;
      try { j = JSON.parse(body); } catch { res.writeHead(400).end('bad json'); return; }
      requests.push({ auth: Boolean(req.headers.authorization), body: j, at: Date.now() });
      if (requests.length <= (opts.rateLimitFirst || 0)) { stats.limited++; res.writeHead(429, { 'Retry-After': '1' }).end('rate limited'); return; }
      if (requests.length <= (opts.failFirst || 0)) { stats.failed++; res.writeHead(503).end('busy'); return; }
      if (opts.rejectStreamOptions && j.stream_options) { stats.rejected++; res.writeHead(400, { 'Content-Type': 'application/json' }).end('{"error":{"message":"Unrecognized request argument supplied: stream_options"}}'); return; }
      const text = fake.reply(j.messages, { sloppy: Boolean(opts.sloppy) });
      const prompt = Math.ceil(j.messages.map((m) => `${m.role}\n${m.content}`).join('\n').length / 4);
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
      const send = (o) => res.write(`data: ${JSON.stringify(o)}\n\n`);
      const parts = text.match(/[\s\S]{1,2000}/g) || [''];
      if (opts.cutOnce && !cutDone) {
        cutDone = true;
        stats.cut++;
        send({ choices: [{ index: 0, delta: { role: 'assistant', content: parts[0].slice(0, 200) } }] });
        setTimeout(() => res.destroy(), 20);
        return;
      }
      if (lengthLeft > 0) {
        lengthLeft--;
        stats.length++;
        send({ choices: [{ index: 0, delta: { role: 'assistant', content: parts[0].slice(0, 200) } }] });
        send({ choices: [{ index: 0, delta: {}, finish_reason: 'length' }] });
        if (j.stream_options && j.stream_options.include_usage) send({ choices: [], usage: { prompt_tokens: prompt, completion_tokens: j.max_tokens || 16384 } });
        res.end('data: [DONE]\n\n');
        return;
      }
      if (opts.endEarlyOnce && !endDone) {
        endDone = true;
        stats.cut++;
        send({ choices: [{ index: 0, delta: { role: 'assistant', content: parts[0].slice(0, 200) } }] });
        res.end();
        return;
      }
      for (const p of parts) send({ choices: [{ index: 0, delta: { content: p } }] });
      send({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] });
      if (!opts.omitUsage && j.stream_options && j.stream_options.include_usage) {
        send({ choices: [], usage: { prompt_tokens: prompt, completion_tokens: Math.ceil(text.length / 4), prompt_tokens_details: { cached_tokens: prompt > 8000 ? 4096 : 0 } } });
      }
      res.end('data: [DONE]\n\n');
      stats.served++;
    });
  });
  return new Promise((resolve) => {
    server.listen(opts.port || 0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ url: `http://127.0.0.1:${port}/v1/chat/completions`, requests, stats, close: () => new Promise((r) => server.close(r)) });
    });
  });
}

if (require.main === module) {
  const i = process.argv.indexOf('--port');
  startMock({ port: i > 0 ? Number(process.argv[i + 1]) : 8787 }).then((m) => console.log(`mock model at ${m.url}`));
}

module.exports = { startMock };
