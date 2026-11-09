# Time spent per model

Taken from `data/knowledge.db` on 2026-11-09 at 10:12 (local time). All runs use TDD mode at
temperature 0.2, up to 3 rounds per failing step, on Hydra (GTX 1050, 4 GiB VRAM).
Run 1 (old schema) is left out; runs 2–4 were fake-model runs and have been deleted.

- **Wall time:** the whole run, from start to finish.
- **Average per round:** the total time of all finished agent rounds, divided by their number.

## Totals per model

| Model | GPU / CPU | Runs | Agent rounds | Wall time | Average per round | Steps passed |
|---|---|---|---|---|---|---|
| `qwen2.5-coder:3b` | 100% GPU | 5, 6, 7 | 11 | 37 min 40 s | 3 min 25 s | 1 of 15 |
| `qwen3.5:4b` | ≈68% / 32% | 8, 9, 10 | 12 | 2 h 13 min | 11 min 3 s | 10 of 15 |
| `qwen3.5:4b` (+ hangman micro-steps) | ≈68% / 32% | 8, 9, 10, 11 | 18 | 3 h 38 min | 12 min 3 s | 12 of 24 |
| `qwen3.5:2b` ⏳ | 100% GPU | 12 (stopped), 13 (running) | 7 finished | ≈ 1 h 7 min so far | 7 min 29 s | 2 of 5 (run 12), 1 of 6 so far (run 13) |

## Per run

| Run | Sample | Model | Result | Steps | Rounds | Wall time |
|---|---|---|---|---|---|---|
| 5 | guess-game | qwen2.5-coder:3b | FAIL | 1/5 | 5 | 2 min 33 s |
| 6 | hangman | qwen2.5-coder:3b | FAIL | 0/6 | 3 | 11 min 10 s |
| 7 | tictactoe | qwen2.5-coder:3b | FAIL | 0/4 | 3 | 23 min 57 s |
| 8 | guess-game | qwen3.5:4b | PASS | 5/5 | 4 | 9 min 41 s |
| 9 | hangman | qwen3.5:4b | FAIL | 1/6 | 4 | 1 h 38 min |
| 10 | tictactoe | qwen3.5:4b | PASS | 4/4 | 4 | 25 min 14 s |
| 11 | hangman (9 micro-steps) | qwen3.5:4b | FAIL | 2/9 | 6 | 1 h 24 min |
| 12 | guess-game | qwen3.5:2b | stopped by hand | 2/5 | 5 + 1 cut off | ≈ 42 min |
| 13 | guess-game (6 steps, step 3 split) | qwen3.5:2b | ⏳ running | 1/6 so far | 2 + 1 running | ≥ 24 min 43 s |

Run 12 was stopped during its last round on step 3. The DB still shows it with no finish
time or result.

## guess-game, step by step

Seconds per round; ✅ = tests pass after the round, ❌ = still failing.

| Step | qwen2.5-coder:3b (run 5) | qwen3.5:4b (run 8) | qwen3.5:2b (run 12) | qwen3.5:2b (run 13) |
|---|---|---|---|---|
| 01-start | 27 ❌ → 6 ✅ | 93 ✅ | 73 ✅ | 169 ✅ |
| 02-hints-and-win | 38 ❌ → 38 ❌ → 44 ❌ (stopped) | 214 ✅ | 545 ❌ → 145 ✅ | 770 ❌ → ⏳ |
| 03-singular-and-game-over | — | 104 ✅ | 491 ❌ → 949 ❌ → stopped | (split into 03a + 03b) |
| 03a-guess-or-guesses | — | — | — | — |
| 03b-game-over | — | — | — | — |
| 04-invalid-input | — | 168 ✅ | — | — |
| 05-after-win | — | already passing | — | — |
| **Total** | **153 s, 1/5** | **581 s, 5/5** | **≈ 42 min, 2/5** | **≥ 1484 s, 1/6 so far** |

## The step 3 split (Claude as decomposer)

In run 12, `qwen3.5:2b` tried to make "1 guess" pass by changing "guesses" to "guess"
everywhere. That broke the passing "3 guesses" test, and the regression guard undid the
edit. It did this 16 times across two rounds and never ran the tests. Claude split the step
into two micro-steps:

- `03a-guess-or-guesses`: "1 guess" and "2 guesses" in one test, so the word clearly
  depends on the count.
- `03b-game-over`: only the game-over line.

The 6 tests are the same as before; only the step count changed (5 → 6), and the
acceptance tests were updated to match.

## What the numbers show

- `qwen2.5-coder:3b` is fast but rarely gets the tests to pass: 1 of 15 steps.
- `qwen3.5:4b` passes most steps but takes about 3× longer per round than the 3b. Part of
  the model runs on the CPU. hangman is its slow, failing case, with rounds of 20–35 min.
- `qwen3.5:2b` runs fully on the GPU, yet on guess-game it is much slower than the 4b
  and passes less. Run 13 has taken about 25 min for 1 step; run 8 (4b) finished all 5 in
  under 10 min. Typical problems:
  - It repeats the same edit (16 undone writes on step 3 in run 12).
  - It keeps writing after the tests pass. Step 1 of run 13 passed, then it made 10 more
    writes until the step limit, without answering `final`.
- The split steps (03a, 03b) have not been reached yet, so it is too early to say whether
  splitting helps the 2b.
- The hangman runs are not directly comparable: runs 6 and 9 used 6 steps, and run 11
  used 9 smaller steps.
