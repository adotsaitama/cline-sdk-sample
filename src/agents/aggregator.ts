import { createAgent } from "@cline/agents";
import type { AgentRunResult, AgentRuntimeEvent } from "@cline/agents";
import type { TaskBoard } from "../taskboard/board.js";
import { createAggregatorTools } from "../taskboard/tools.js";
import { PromptLoader } from "../prompts/loader.js";
import type { OutputManager } from "../output/manager.js";

const loader = new PromptLoader();

export async function runAggregator(
  board: TaskBoard,
  apiKey: string,
  output: OutputManager
): Promise<AgentRunResult> {
  console.log("\n=== Aggregator: producing final output ===");

  const agent = createAgent({
    providerId: "anthropic",
    modelId: "claude-haiku-4-5-20251001",
    apiKey,
    systemPrompt: loader.buildSystemPrompt("aggregator"),
    tools: createAggregatorTools(board, output),
    maxIterations: 20,
  });

  agent.subscribe((event: AgentRuntimeEvent) => {
    if (event.type === "assistant-text-delta") {
      process.stdout.write(event.text);
    } else if (event.type === "tool-started") {
      console.log(`\n[aggregator] >> ${event.toolCall.toolName}`);
    }
  });

  const result = await agent.run("Collect all analyst results from the task board and produce the final output.");
  console.log(`\n[aggregator] done (${result.iterations} iterations)`);
  return result;
}
