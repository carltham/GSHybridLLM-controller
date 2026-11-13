// Consolidated evaluation: turns the knowledge DB's raw records into comparable metrics,
// grouped by task/model/mode/temperature. Read-only; never runs models.
// CLI entry point: evaluate.mjs in this folder.
import { collectRunGroups } from "./run-metrics.mjs";
import { addAttemptMetrics } from "./attempt-metrics.mjs";
import { addCreditMetrics } from "./credit-metrics.mjs";

const definitions = {
  chainSuccessRate: "passing completed runs / completed runs",
  stepSuccessRate: "sum of steps passed / sum of steps required",
  meanRunCompletionRate: "mean per-run steps passed / steps required",
  attemptSuccessRate: "passing recorded LLM attempts (round >= 1) / recorded LLM attempts",
  meanLearningTimeMs: "mean duration of recorded LLM attempts (round >= 1)",
  turnErrorRate: "tool/model turns whose outcome is not 'ok' / recorded turns",
  meanTurnDurationMs: "mean recorded event duration",
  meanRoundsToPass: "mean credited attempts_to_pass for solved steps",
};

/** Turn accumulated counts into rates per group and assemble the evaluation report. */
function toReport(groups) {
  return [...groups.values()].map((group) => {
    const {
      runIds, completionRateTotal, attemptDurationMsTotal, timedAttempts,
      turnDurationMsTotal, timedTurns, creditedRoundsTotal, creditedSteps, failedTurns,
      ...row
    } = group;
    return {
      ...row,
      chainSuccessRate: row.runs ? row.passedRuns / row.runs : null,
      stepSuccessRate: row.stepsTotal ? row.stepsPassed / row.stepsTotal : null,
      meanRunCompletionRate: row.runs ? completionRateTotal / row.runs : null,
      attemptSuccessRate: row.attempts ? row.passedAttempts / row.attempts : null,
      meanLearningTimeMs: timedAttempts ? attemptDurationMsTotal / timedAttempts : null,
      turnErrorRate: row.turns ? failedTurns / row.turns : null,
      meanTurnDurationMs: timedTurns ? turnDurationMsTotal / timedTurns : null,
      meanRoundsToPass: creditedSteps ? creditedRoundsTotal / creditedSteps : null,
    };
  });
}

/** Build the evaluation report from an already-open SQLite database. */
export function collectEvaluation(db) {
  const { runs, groups, groupFor } = collectRunGroups(db);
  addAttemptMetrics(db, { groups, groupFor });
  addCreditMetrics(db, { groups, groupFor });
  const totalRuns = db.prepare("SELECT COUNT(*) AS count FROM runs").get().count;
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    source: "knowledge database",
    scope: {
      completedRunsIncluded: runs.length,
      unfinishedRunsExcluded: totalRuns - runs.length,
      note: "Rates are descriptive, grouped by task/model/mode/temperature. They are not a single project-quality score.",
    },
    groups: toReport(groups),
    definitions,
  };
}
