// Consolidated evaluation metrics: aggregation logic only, no model or filesystem dependencies.
import { test } from "node:test";
import assert from "node:assert/strict";
import { openKnowledgeDb } from "../knowledge-db.mjs";
import { collectEvaluation } from "../evaluation/collect.mjs";
import { formatEvaluationMarkdown } from "../evaluation/format.mjs";

test("collects rates and effort metrics by task/model/run condition", () => {
  const kb = openKnowledgeDb(":memory:");
  try {
    const taskId = kb.upsertTask("sample", "spec");
    const stepId = kb.upsertStep(taskId, 1, "step", "test");
    const passingRun = kb.startRun({ taskId, model: "model:1b", roundsLimit: 3, stepsTotal: 1, mode: "tdd", temperature: 0.2 });
    const passingAttempt = kb.startAttempt({ runId: passingRun, stepId, round: 1 });
    kb.finishAttempt(passingAttempt, { result: "PASS", testsPassed: 2, testsTotal: 2, durationMs: 120000, agentExit: 0 });
    kb.addEvents(passingAttempt, [
      { seq: 1, step: 1, tool: "run_tests", outcome: "ok", ms: 4000 },
      { seq: 2, step: 2, tool: "final", outcome: "ok", ms: 1000 },
    ]);
    kb.recordSuccess(passingAttempt, { model: "model:1b", stepId, runId: passingRun, round: 1 });
    kb.finishRun(passingRun, { result: "PASS", stepsPassed: 1 });

    const failingRun = kb.startRun({ taskId, model: "model:1b", roundsLimit: 3, stepsTotal: 1, mode: "tdd", temperature: 0.2 });
    const failingAttempt = kb.startAttempt({ runId: failingRun, stepId, round: 1 });
    kb.finishAttempt(failingAttempt, { result: "FAIL", testsPassed: 1, testsTotal: 2, durationMs: 60000, agentExit: 1 });
    kb.addEvents(failingAttempt, [
      { seq: 1, step: 1, tool: "run_tests", outcome: "error", kind: "nonzero-exit", ms: 3000 },
    ]);
    kb.finishRun(failingRun, { result: "FAIL", stepsPassed: 0 });
    kb.startRun({ taskId, model: "model:1b", roundsLimit: 3, stepsTotal: 1, mode: "tdd", temperature: 0.2 });

    const result = collectEvaluation(kb.db);
    assert.equal(result.scope.completedRunsIncluded, 2);
    assert.equal(result.scope.unfinishedRunsExcluded, 1);
    assert.equal(result.groups.length, 1);
    const [group] = result.groups;
    assert.equal(group.chainSuccessRate, 0.5);
    assert.equal(group.stepSuccessRate, 0.5);
    assert.equal(group.meanRunCompletionRate, 0.5);
    assert.equal(group.attemptSuccessRate, 0.5);
    assert.equal(group.meanLearningTimeMs, 90000);
    assert.equal(group.turnErrorRate, 1 / 3);
    assert.equal(group.meanTurnDurationMs, 8000 / 3);
    assert.equal(group.meanRoundsToPass, 1);
    assert.match(formatEvaluationMarkdown(result), /\| sample \| model:1b \| tdd \| 0\.2 \| 50\.0%/);
  } finally {
    kb.close();
  }
});

test("empty database produces an explicit empty evaluation", () => {
  const kb = openKnowledgeDb(":memory:");
  try {
    const result = collectEvaluation(kb.db);
    assert.deepEqual(result.groups, []);
    assert.equal(result.scope.completedRunsIncluded, 0);
    assert.match(formatEvaluationMarkdown(result), /\(no completed runs\)/);
  } finally {
    kb.close();
  }
});
