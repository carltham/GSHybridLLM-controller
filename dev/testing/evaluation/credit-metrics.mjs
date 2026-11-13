// Credit metrics: how many rounds solved steps needed (attempts_to_pass). Part of the
// consolidated evaluation (see collect.mjs).

/** Add credited rounds to each run group. */
export function addCreditMetrics(db, { groupFor }) {
  const credits = db.prepare(`
    SELECT c.run_id, c.attempts_to_pass
    FROM credit c JOIN runs r ON r.id = c.run_id
    WHERE r.finished IS NOT NULL
  `).all();
  for (const credit of credits) {
    const group = groupFor.get(credit.run_id);
    if (!group) continue;
    group.creditedRoundsTotal += credit.attempts_to_pass;
    group.creditedSteps++;
  }
}
