// CLI: prints the consolidated evaluation of a knowledge DB as Markdown or JSON.
// Usage: node dev/testing/evaluation/evaluate.mjs [path/to/knowledge.db] [--format json|markdown]
import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { collectEvaluation } from "./collect.mjs";
import { formatEvaluationMarkdown } from "./format.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const DEFAULT_DB = join(root, "data", "knowledge.db");

function parseArgs(args) {
  let file;
  let format = "markdown";
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--format") {
      format = args[++i] ?? "";
    } else if (args[i].startsWith("--")) {
      throw new Error(`Unknown option: ${args[i]}`);
    } else if (file === undefined) {
      file = args[i];
    } else {
      throw new Error("Usage: node dev/testing/evaluation/evaluate.mjs [path/to/knowledge.db] [--format json|markdown]");
    }
  }
  if (format !== "json" && format !== "markdown") throw new Error("--format must be json or markdown.");
  return { file: file ?? DEFAULT_DB, format };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { file, format } = parseArgs(process.argv.slice(2));
  if (!existsSync(file)) throw new Error(`No knowledge DB at ${file}. Run dev/testing/run-sample.mjs first.`);
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const evaluation = collectEvaluation(db);
    process.stdout.write(format === "json"
      ? `${JSON.stringify(evaluation, null, 2)}\n`
      : formatEvaluationMarkdown(evaluation));
  } finally {
    db.close();
  }
}
