# LCC-01 run paid-2026-12-15-seed-4-600-deepseek-141

Set seed-4-600, model deepseek/deepseek-v4-flash, cap 0.6 per arm, final stage of arms B and C: per-line.

| Arm | Score | Pass | Answer | Cost USD | Calls | Prompt tokens | Cached | Output tokens | Largest prompt | Facts kept / refused | Unusable replies (cut at limit) | Stop |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| B | 61.96 | no | draft, not submitted | 0.3395 | 387 | 5894778 | 4335104 | 672815 | 69173 | 546 / 86 | 7 (4) | closing used all its replies without submitting |
| C | 32.04 | no | draft, not submitted | 0.2950 | 216 | 5181786 | 3835648 | 581985 | 81567 | 915 / 81 | 6 (3) | HTTP 402 (provider error text removed for publication) |

Cost is measured.
