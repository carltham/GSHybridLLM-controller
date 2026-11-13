// Run metrics: groups completed runs by task/model/mode/temperature and sums their outcomes.
// Part of the consolidated evaluation (see collect.mjs).
const groupKey = (row) => JSON.stringify([
  row.task,
  row.model,
  row.mode ?? "unknown",
  row.temperature,
]);

/** Build one group per task/model/condition from completed runs; returns maps shared by the other metrics. */
export function collectRunGroups(db) {
  const runs = db.prepare(`
    SELECT r.id, t.name AS task, r.model, r.mode, r.temperature, r.result,
           r.steps_passed, r.steps_total
    FROM runs r JOIN tasks t ON t.id = r.task_id
    WHERE r.finished IS NOT NULL
    ORDER BY t.name, r.model, r.mode, r.temperature, r.id
  `).all();
  const groups = new Map();
  for (const run of runs) {
    const key = groupKey(run);
    let group = groups.get(key);
    if (!group) {
      group = {
        task: run.task,
        model: run.model,
        mode: run.mode ?? "unknown",
        temperature: run.temperature,
        runs: 0,
        passedRuns: 0,
        stepsPassed: 0,
        stepsTotal: 0,
        completionRateTotal: 0,
        attempts: 0,
        passedAttempts: 0,
        attemptDurationMsTotal: 0,
        timedAttempts: 0,
        turns: 0,
        failedTurns: 0,
        turnDurationMsTotal: 0,
        timedTurns: 0,
        creditedRoundsTotal: 0,
        creditedSteps: 0,
        runIds: [],
      };
      groups.set(key, group);
    }
    group.runs++;
    group.passedRuns += Number(run.result === "PASS");
    group.stepsPassed += run.steps_passed;
    group.stepsTotal += run.steps_total;
    group.completionRateTotal += run.steps_total ? run.steps_passed / run.steps_total : 0;
    group.runIds.push(run.id);
  }
  const groupFor = new Map();
  for (const group of groups.values()) for (const id of group.runIds) groupFor.set(id, group);
  return { runs, groups, groupFor };
}
