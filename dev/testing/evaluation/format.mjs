// Formats a collected evaluation as Markdown (see collect.mjs for the data, evaluate.mjs for the CLI).

const percent = (value) => (value === null ? "—" : `${(value * 100).toFixed(1)}%`);

/** Render the evaluation report as a Markdown table with metric definitions. */
export function formatEvaluationMarkdown(evaluation) {
  const lines = [
    "# Project evaluation",
    "",
    `Generated: ${evaluation.generatedAt}`,
    `Completed runs included: ${evaluation.scope.completedRunsIncluded}; unfinished runs excluded: ${evaluation.scope.unfinishedRunsExcluded}.`,
    "",
    evaluation.scope.note,
    "",
    "| Task | Model | Mode | Temp. | Chain pass | Step pass | Mean completion | Attempt pass | Mean learn (min) | Turn errors | Mean turn (s) | Rounds to pass |",
    "| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];
  for (const row of evaluation.groups) {
    const temp = row.temperature === null ? "—" : String(row.temperature);
    const learningMinutes = row.meanLearningTimeMs === null ? "—" : (row.meanLearningTimeMs / 60000).toFixed(2);
    const turnSeconds = row.meanTurnDurationMs === null ? "—" : (row.meanTurnDurationMs / 1000).toFixed(2);
    const rounds = row.meanRoundsToPass === null ? "—" : row.meanRoundsToPass.toFixed(2);
    lines.push(`| ${row.task} | ${row.model} | ${row.mode} | ${temp} | ${percent(row.chainSuccessRate)} | ${percent(row.stepSuccessRate)} | ${percent(row.meanRunCompletionRate)} | ${percent(row.attemptSuccessRate)} | ${learningMinutes} | ${percent(row.turnErrorRate)} | ${turnSeconds} | ${rounds} |`);
  }
  if (evaluation.groups.length === 0) lines.push("| (no completed runs) | — | — | — | — | — | — | — | — | — | — | — |");
  lines.push("", "## Metric definitions", "");
  for (const [name, definition] of Object.entries(evaluation.definitions)) lines.push(`- **${name}:** ${definition}.`);
  lines.push("");
  return lines.join("\n");
}
