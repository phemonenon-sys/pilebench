# LCC-01 run paid-2026-12-14-seed-3-600-deepseek-perline

Set seed-3-600, model deepseek/deepseek-v4-flash, cap 0.6 per arm, final stage of arms B and C: per-line.

| Arm | Score | Pass | Answer | Cost USD | Calls | Prompt tokens | Cached | Output tokens | Largest prompt | Facts kept / refused | Unusable replies (cut at limit) | Stop |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| B | 28.68 | no | draft, not submitted | 0.2774 | 380 | 5100003 | 3774720 | 500886 | 62398 | 485 / 114 | 5 (2) | closing used all its replies without submitting |
| C | 59.89 | no | submitted | 0.2821 | 343 | 5307232 | 3903232 | 474737 | 70974 | 608 / 93 | 3 (2) | - |

Cost is measured.
