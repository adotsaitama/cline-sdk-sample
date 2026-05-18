import { createAgent } from "@cline/agents";
import type { AgentRunResult, AgentRuntimeEvent } from "@cline/agents";
import type { TaskBoard } from "../taskboard/board.js";
import { createAnalystTools } from "../taskboard/tools.js";
import { PromptLoader } from "../prompts/loader.js";
import type { OutputManager } from "../output/manager.js";

const loader = new PromptLoader();

export async function runAnalyst(
  board: TaskBoard,
  agentId: string,
  apiKey: string,
  output: OutputManager
): Promise<AgentRunResult> {
  const agent = createAgent({
    providerId: "anthropic",
    modelId: "claude-haiku-4-5-20251001",
    apiKey,
    systemPrompt: loader.buildSystemPrompt("analyst"),
    tools: createAnalystTools(board, agentId, output),
    maxIterations: 60,
  });

  agent.subscribe((event: AgentRuntimeEvent) => {
    if (event.type === "tool-started") {
      console.log(`\n[${agentId}] >> ${event.toolCall.toolName}`);
    }
  });

  const result = await agent.run(`Start working on tasks from the task board. Your agent ID is ${agentId}.`);
  console.log(`\n[${agentId}] done (${result.iterations} iterations)`);
  return result;
}
