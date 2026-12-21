# LCC-01 run paid-2026-12-14-seed-2-600-deepseek

Set seed-2-600, model deepseek/deepseek-v4-flash, cap $0.9 per arm.

| Arm | Score | Pass | Answer | Cost USD | Calls | Prompt tokens | Cached | Output tokens | Largest prompt | Facts kept / refused | Unusable replies (cut at limit) | Stop |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A | 8.74 | no | submitted | 0.2394 | 73 | 12168272 | 11911424 | 10279 | 247386 | 0 / 0 | 0 (0) | - |
| B | 1.96 | no | submitted | 0.2592 | 114 | 4816564 | 3593472 | 468985 | 87471 | 863 / 71 | 11 (6) | - |
| C | 13.16 | no | draft, not submitted | 0.2685 | 197 | 5846657 | 4634368 | 421919 | 69483 | 674 / 86 | 3 (3) | lead used all its replies without submitting |

Cost is measured.
