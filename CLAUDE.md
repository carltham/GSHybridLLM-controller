# CLAUDE.md

Guidance for AI assistants working in this repository. See [README.md](./README.md)
for the full workflow and [WHAT_IS_THIS_GOOD_FOR.md](./WHAT_IS_THIS_GOOD_FOR.md)
for scope and current status.

## Project

Lets local Ollama models do supervised work on this machine and measures how well they
do it. Two parts: the local agent (`scripts/agent.mjs`, the main part, no cloud
dependency) with a test-first sample runner and knowledge DB; and a Copilot controller
prototype (`src/`) where Copilot proposes a short, bounded plan and Ollama drafts text
suggestions. Not a merged model; separate from GSAccount. It prototypes the learning
logic for GS-EBS-Brain (see `dev/architecture/`).

## Working style

- Follow [dev/checks/WORKING-RULES.md](dev/checks/WORKING-RULES.md): it applies to every
  session and overrides defaults. The consistency checks are in `dev/checks/`; the dev
  overview is [dev/README.md](dev/README.md).
- Proceed one step at a time: give one small, clearly explained action, wait for
  the result, then decide the next. Do not provide long command sequences.
- Do not install models, change the Ollama service, or start a cloud session
  without the user's explicit go-ahead.
- Check current state (`ollama list`, `ollama ps`) before relying on the notes
  below.

## Commands

```bash
npm ci               # install
npm run build        # strict tsc build to dist/
npm test             # build + all tests (controller, DB unit, acceptance), ≈ 8 s
npm start -- --help  # run CLI (dist/src/cli/index.js)
npm audit
```

## Layout

- `src/core/controller.ts`: approval gates, Copilot planning, Ollama calls, limits
- `src/cli/index.ts`: terminal interface
- `scripts/agent.mjs`: local agent (broad tools, or TDD mode with atomic tools)
- `dev/testing/run-sample.mjs`: sample runner (steps × rounds, records to the knowledge DB)
- `dev/testing/knowledge-db.mjs`, `dev/testing/report.mjs`: knowledge DB and its report
- `dev/testing/evaluation/evaluate.mjs`: consolidated evaluation over the knowledge DB (unit test in `dev/testing/unit/`)
- `dev/testing/unit/`: controller tests (mocked) and knowledge-DB tests
- `dev/testing/acceptance/`: outer-layer tests with a fake loopback model
- `dev/testing/specs/<name>/`: freestanding sample-game specs for the local agent
- `data/`: knowledge DB and snapshots (git-ignored, never exported to GitHub)
- `docs/reports/external/`: reports about this project written for readers outside it
- `dev/architecture/`: architecture docs (start at `README.md`; ✅ implemented, 📐 planned)

## Local agent (`scripts/agent.mjs`)

The user wants Ollama to be a local tool for whichever cloud AI is in use, with
no Copilot dependency. The agent has file read/write and command execution:
writes and commands need approval; commands are allow-listed by exact string in
`.ollama/allowlist.json`; paths are confined to the project root. The model can
never write `scripts/agent.mjs`, `.ollama/`, `data/`, `dev/testing/` or paths in
`AGENT_READONLY`. With `AGENT_VERIFY` a final answer counts only once that command
passes. TDD mode (`AGENT_TARGET` + `AGENT_TESTS`) offers only atomic tools bound to one
source file; a write that makes a passing test fail is undone (`regression`). Do not
weaken these checks. Details: `dev/architecture/local-agent.md`.
The invariants below describe `src/` (the Copilot controller) only.

## Invariants to preserve

- Explicit `SEND` approval before anything goes to Copilot; separate `RUN`
  approval before Ollama is called.
- Optional local context goes to Ollama only; local results and context are never
  passed to Copilot.
- No file access, code edits, shell execution, model downloads, or automatic
  cloud escalation. Errors propagate; never fall back from local to cloud.
- Copilot sessions run with no tools, permissions denied, and
  discovery/hooks/skills/git/session-store/telemetry disabled.
- Ollama endpoint stays loopback (`http://127.0.0.1:11434`); keep input/response
  size bounds, inference timeout, `keep_alive: 0`, 16384 context, max 2048 tokens.
- TypeScript stays strict (exact optional property types). `skipLibCheck` is
  intentional (SDK 1.0.28 declaration issue); the `zod` override (4.6.6) in
  `package.json` fixes GHSA-mrhx-c7xc-m3w5 and must remain.

## Security

- Never ask for, paste, or save tokens in chat or in the project.
- Approval is not a sensitive-data detector; do not put secrets or source code in
  cloud requests.

## Known gaps

Copilot controller (`src/`): live Copilot authentication, cloud planning and live
Ollama inference are untested; only mocks, build and CLI help are validated.
Local agent: run live in TDD mode with `qwen2.5-coder:3b` and `qwen3.5:4b` (runs 5–11;
results in `dev/architecture/measurable-architecture.md`). Only the guess-game starter is
checked by an acceptance test; the hangman and tictactoe starters are not.

## Local environment (Hydra)

As of 2026-12-20: 62 GiB RAM; GPU 0 is an RTX 3060 (12 GiB VRAM), GPU 1 a GTX 980
(4 GiB VRAM), driver 580. Ollama (0.40.17) runs on the RTX 3060 through CUDA: `gpu.conf`
sets `CUDA_VISIBLE_DEVICES` to its UUID only. Vulkan is on by default and also detects the
GTX 980 (Ollama reports 15.9 GiB total), but Ollama does not split a model across CUDA and
Vulkan: a model too big for the 3060 overflows to the CPU, and the 980 stays idle. With both
cards on CUDA, the machine lost power twice under load (2026-12-20, likely the power supply);
do not load both cards together without a power cap. Models are stored in
`/mnt/DATA/ollama/models`.

Ollama's systemd environment sets `OLLAMA_MODELS=/mnt/DATA/ollama/models`,
`OLLAMA_CONTEXT_LENGTH=16384`, `OLLAMA_FLASH_ATTENTION=1` and
`OLLAMA_KV_CACHE_TYPE=q8_0`; verify with `systemctl show ollama`. Do not change the
service without explicit go-ahead.

Installed models include `qwen3-coder:30b`, `qwen2.5-coder:3b`/`7b`/`14b`, `qwen3.5:2b`/`4b`,
`qwen3:4b`/`14b`, `gemma3:4b`/`12b`, `mistral:7b`, `llama3.2:3b`, `phi4-mini` and some vision
models (`ollama list` is authoritative). Measured at 16384 context: `qwen2.5-coder:14b` fits
100% on the 3060 (10.2 GB); `qwen3-coder:30b` runs 98% GPU / 2% CPU (MoE experts overflow),
~33 tokens/s, and passed all 6 guess-game steps (run 17). Runs 5–11 were made on the
previous setup (GTX 1050, 4 GiB), where `qwen2.5-coder:3b` ran 100% on the GPU and
`qwen3.5:4b` about 68% GPU / 32% CPU (~12 tokens/s); timings recorded from those runs are
not comparable with new runs.

Runtime validation's test parser does not recognize Node's test-count format; confirm
the 9 controller tests with a direct `node --test`.

Top-down TDD sample games: each game is freestanding (own folder, `package.json`,
tests, dependencies), never sharing the root `package.json`; this project is only the
creator. Spec layout: `dev/testing/specs/<name>/{task.txt,verify.txt,target.txt,game/,steps/}`, where
`game/` is the scaffold and `steps/` holds ordered step tests (`01-….test.mjs`).
`node dev/testing/run-sample.mjs <name>` deletes `dist/games/<name>/` (git-ignored), copies
`game/`, runs `npm ci` if there is a lockfile, then adds one step test at a time (earlier
ones stay). Each failing step gets up to `SAMPLE_ROUNDS` (default 3) fresh agent runs of
12 steps, each given the current test output. Summary and agent logs: `logs/sample-<name>.log`.
Besides the agent's fixed protections, the model cannot write the game's `test/` or anything
copied from the scaffold except `src/` (`AGENT_READONLY`); in TDD mode it can only change
the one target file. `AGENT_VERIFY` (= `verify.txt`, must be allow-listed) must exit 0
before a final answer is accepted. `AGENT_ANSWERS=<file>` gives pre-written approvals
(`write: y`, `run: n`; missing → no). Runs are recorded in `data/knowledge.db` (SQLite,
git-ignored, never exported to GitHub, snapshots in `data/backups/`); `node
dev/testing/report.mjs` summarizes run details; `node dev/testing/evaluation/evaluate.mjs` produces a consolidated, read-only Markdown evaluation (`--format json` for machine-readable output). `npm test` also runs `dev/testing/unit/*.test.mjs` and the acceptance tests
`dev/testing/acceptance/*.test.mjs` (fake model via `OLLAMA_PORT`, temp DB via
`SAMPLE_DATA_DIR`), in parallel: each acceptance file has its own game folder
(`SAMPLE_OUT_DIR=dist/acceptance/<file>`) and temp logs (`SAMPLE_LOG_DIR`); verify commands
run inside the game folder (`AGENT_WORKDIR`), e.g. `npm test`. Work strictly top-down TDD: failing
acceptance test first. The runner uses the agent's TDD mode: `target.txt` names the one
source file (starter in `game/src/`); tools `read_test`, `read_source`, `replace_in_file`,
`write_source`, `run_tests`; temperature 0.2. Writes starting with a ``` fence are rejected.
Commands get SIGTERM on timeout, then SIGKILL. tictactoe (React + Vite) uses Playwright
1.63.0 (matches the cached Chromium) with Vite started in-process by
`playwright.global-setup.mjs`, so no server outlives a killed test run.
There is no CI; tests are run locally.
