// Attempt and turn metrics: how often recorded LLM attempts pass, how long they take and how
// error-prone the model's turns are. Part of the consolidated evaluation (see collect.mjs).

/** Add attempt (round >= 1) and tool-turn aggregates to each run group. */
export function addAttemptMetrics(db, { groups, groupFor }) {
  const attempts = db.prepare(`
    SELECT a.id, a.run_id, a.round, a.result, a.duration_ms
    FROM attempts a
    JOIN runs r ON r.id = a.run_id
    WHERE r.finished IS NOT NULL AND a.round >= 1 AND a.result IS NOT NULL
  `).all();
  const attemptGroups = new Map();
  for (const attempt of attempts) {
    const group = groupFor.get(attempt.run_id);
    if (!group) continue;
    group.attempts++;
    group.passedAttempts += Number(attempt.result === "PASS");
    if (attempt.duration_ms !== null) {
      group.attemptDurationMsTotal += attempt.duration_ms;
      group.timedAttempts++;
    }
    attemptGroups.set(attempt.id, group);
  }
  addTurnMetrics(db, attemptGroups);
}

/** Add tool/model-turn aggregates (error rate, duration) to each run group. */
export function addTurnMetrics(db, attemptGroups) {
  const events = db.prepare(`
    SELECT e.attempt_id, e.outcome, e.duration_ms
    FROM events e
    JOIN attempts a ON a.id = e.attempt_id
    JOIN runs r ON r.id = a.run_id
    WHERE r.finished IS NOT NULL
  `).all();
  for (const event of events) {
    const group = attemptGroups.get(event.attempt_id);
    if (!group) continue;
    group.turns++;
    group.failedTurns += Number(event.outcome !== "ok");
    if (event.duration_ms !== null) {
      group.turnDurationMsTotal += event.duration_ms;
      group.timedTurns++;
    }
  }
}
