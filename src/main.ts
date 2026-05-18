import { readFileSync, existsSync } from "fs";
import { TaskBoard } from "./taskboard/board.js";
import { runOrchestrator } from "./agents/orchestrator.js";
import { runAnalyst } from "./agents/analyst.js";
import { runAggregator } from "./agents/aggregator.js";
import { OutputManager } from "./output/manager.js";

const WORKER_COUNT = 3;
const OUTPUT_DIR = "output";

async function main() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error("Error: ANTHROPIC_API_KEY environment variable is not set");
    process.exit(1);
  }

  const missionFile = process.argv[2] ?? "prompts/mission.md";
  if (!existsSync(missionFile)) {
    console.error(`Error: mission file not found: ${missionFile}`);
    process.exit(1);
  }
  const userPrompt = readFileSync(missionFile, "utf-8").trim();

  const output = new OutputManager(OUTPUT_DIR);

  console.log("=".repeat(60));
  console.log("Multi-Agent System");
  console.log(`Output: ${OUTPUT_DIR}/`);
  console.log("=".repeat(60));

  const { board, restored } = TaskBoard.loadOrCreate(output.boardFile);

  if (restored) {
    const all = board.listTasks();
    const pending = board.listTasks("pending");
    const completed = board.listTasks("completed");
    console.log(`\nRestored previous session (total: ${all.length}, completed: ${completed.length}, pending: ${pending.length})`);
    console.log(board.summary());
  }

  // Phase 1: run orchestrator only if no tasks exist yet
  if (board.listTasks().length === 0) {
    await runOrchestrator(board, userPrompt, apiKey);
    console.log(`\n${board.summary()}\n`);

    if (board.listTasks("pending").length === 0) {
      console.error("Error: orchestrator created no tasks");
      process.exit(1);
    }
  }

  // Phase 2: run worker pool if pending tasks exist
  const pendingTasks = board.listTasks("pending");
  if (pendingTasks.length > 0) {
    console.log(`\n=== Analysts x${WORKER_COUNT} (worker pool) ===`);
    console.log(`Pending: ${pendingTasks.length} tasks / Workers: ${WORKER_COUNT}\n`);

    const workers = Array.from({ length: WORKER_COUNT }, (_, i) =>
      runAnalyst(board, `analyst-${String(i + 1).padStart(2, "0")}`, apiKey, output)
    );
    await Promise.allSettled(workers);

    console.log(`\n${board.summary()}\n`);
  } else {
    console.log("\nAll tasks already completed. Skipping analysts.");
  }

  // Phase 3: aggregator produces final output
  await runAggregator(board, apiKey, output);

  console.log(`\nFinal output saved to: ${output.finalDir}/`);
  console.log("=".repeat(60));

  board.cleanup();
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
