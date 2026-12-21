## What this changes

<!-- One or two sentences. Link the issue it answers, if there is one. -->

## Checklist

See `CONTRIBUTING.md` for each point.

- [ ] `node tools/check.js` printed a line that begins "all 9 steps hold" and ended with exit
  code 0.
- [ ] Nothing under `lcc01/` changed, except what `CONTRIBUTING.md` allows: a set's folder in
  `lcc01/out/` with its entry added at the end of `lcc01/FROZEN.json` by `node tools/add-set.js`,
  a new run folder in `lcc01/harness/runs/`, or a new harness version recorded as rule 1 says (a
  new version string in the code and a new `lcc01/harness/FROZEN-x.y.z.json` beside the old one).
- [ ] No saved run was edited (rule 2).
- [ ] Before I committed a run folder, I read it for text the provider sent back. When a call
  fails, the harness keeps the first 300 characters of the provider's error message.
- [ ] No API key, no `.env` file and no document that is not synthetic (rule 3).
- [ ] If this changes `tools/expected.json`, a published line of a hash record, or
  `kit_frozen_sha256` in a run summary, the reason is given below. A person has to read that
  change.

## If this adds a result

<!-- Delete this part if the pull request adds no run. -->

- Model, and where it ran:
- Exact command:
- How many times you ran it, and whether this is every run or a selection:
- Whether the set existed before you touched the code:

## If this changes a harness file

<!-- Delete this part if no harness file changed. -->

- Which saved results the change could affect:
