import { createAgent } from "@cline/agents";
import type { AgentRunResult, AgentRuntimeEvent } from "@cline/agents";
import type { TaskBoard } from "../taskboard/board.js";
import { createOrchestratorTools } from "../taskboard/tools.js";
import { PromptLoader } from "../prompts/loader.js";

const loader = new PromptLoader();

export async function runOrchestrator(
  board: TaskBoard,
  userPrompt: string,
  apiKey: string
): Promise<AgentRunResult> {
  console.log("\n=== Orchestrator: planning tasks ===");

  const agent = createAgent({
    providerId: "anthropic",
    modelId: "claude-haiku-4-5-20251001",
    apiKey,
    systemPrompt: loader.buildSystemPrompt("orchestrator"),
    tools: createOrchestratorTools(board),
    maxIterations: 20,
  });

  agent.subscribe((event: AgentRuntimeEvent) => {
    if (event.type === "assistant-text-delta") {
      process.stdout.write(event.text);
    } else if (event.type === "tool-started") {
      console.log(`\n[orchestrator] >> ${event.toolCall.toolName}`);
    }
  });

  const result = await agent.run(userPrompt);
  console.log(`\n[orchestrator] done (${result.iterations} iterations)`);
  return result;
}
