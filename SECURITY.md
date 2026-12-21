# Security policy

PileBench runs on your own machine, and most of its commands send nothing over the network. Two
pieces of code do:

- `tools/run-model.js`, which checks that something answers at the address you give, and then
  runs the harness against it. Unless you pass `--key-env`, it sends a local host (localhost or
  127.0.0.1) the word "local" in place of a key;
- the harness's model client in `lcc01/harness/run.js`, which sends each request to the
  chat-completions endpoint it was given, with the key in a header. Run directly, `run.js` sends
  the key to every host, a local one included.

The kit's mock server, `lcc01/harness/mock-server.js`, listens on 127.0.0.1 only; the harness
tests start it on your machine. No other file in the repository holds network code. Arms B and C
start a case-file engine that is not in this repository; this page cannot speak for it.

## What counts

A security problem is a way the kit could harm the person who runs it, or let out what it should
keep in. For example:

- a way the harness or a tool could send your key to a host other than the endpoint you named,
  or write it to a file or the screen in clear;
- a way content of a set's `hidden/` folder, which holds the answer key, could reach a model.
  The harness gives a model only what is under `public/`;
- a tool that writes, changes or deletes a file it is not meant to touch. The comment at the top
  of each file in `tools/` says what that tool writes;
- a way a document of a set, or the instructions planted in the documents for AI systems
  (`NOTICE.md`), could make the harness run a command, read a file outside the set's `public/`
  folder or send a request to another address;
- a way to make `tools/run-model.js` follow a redirect, which it is written not to do.

Some weaknesses are already documented. They are not new findings, but a way to make one of them
worse is. Among them (README, "Run it on your own model", "Check it yourself" and "Limits and
known problems"):

- when a call fails, the harness keeps the first 300 characters of the provider's error message in
  the run folder. `tools/run-model.js` replaces the exact key with `[key removed]`, but it does
  not look for a key of fewer than 8 characters, a part of the key or an encoded form of it, and
  it does not search a run stopped with Ctrl+C;
- `--resume-ledger` trusts the ledger file it is given;
- a frozen harness file, changed together with its line in the hash record and the pin in
  `tools/expected.json`, passes every step of the check.

A wrong score, a wrong statement in these pages or a check that fails on your system is a bug,
not a security problem: open an issue with the "Bug report" form.

## How to report

Do not open a public issue. Use the **Report a vulnerability** button on the repository's
**Security** tab. It opens a private security advisory that only you and the maintainers can see.
Say what you ran, what happened and what you expected, with the smallest example you can make.
Leave out any real key. If a key of yours was exposed, revoke it with its provider first.

There is no email address for reports. The maintainers answer in the advisory. When a fix is
ready, the advisory can be published with it, and you can be credited there if you wish.

## Supported versions

Only the newest state of the default branch is supported. The five harness files are frozen
(`CONTRIBUTING.md`, rule 1): a fix to one of them is a new harness version, recorded beside the
old one, and the saved runs stay as they are.
