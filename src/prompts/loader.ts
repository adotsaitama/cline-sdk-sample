import { readFileSync, readdirSync, existsSync } from "fs";
import { join, resolve } from "path";
import { fileURLToPath } from "url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

export type AgentType = "orchestrator" | "analyst" | "aggregator";

/**
 * Builds a system prompt by concatenating Markdown files in alphabetical order:
 *   1. prompts/{type}/*.md  — agent-specific role and knowledge
 *   2. prompts/common/*.md  — shared rules appended after
 */
export class PromptLoader {
  private readonly promptsDir: string;

  constructor(promptsDir?: string) {
    this.promptsDir = promptsDir ?? resolve(__dirname, "../../prompts");
  }

  buildSystemPrompt(agentType: AgentType): string {
    const sections = [
      ...this.loadDir(join(this.promptsDir, agentType)),
      ...this.loadDir(join(this.promptsDir, "common")),
    ];
    return sections.join("\n\n---\n\n");
  }

  private loadDir(dir: string): string[] {
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .filter((f) => f.endsWith(".md"))
      .sort()
      .map((f) => readFileSync(join(dir, f), "utf-8").trim())
      .filter((content) => content.length > 0);
  }
}
