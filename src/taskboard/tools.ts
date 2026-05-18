import { createTool } from "@cline/agents";
import { execSync } from "child_process";
import type { TaskBoard } from "./board.js";
import type { OutputManager } from "../output/manager.js";

export function createOrchestratorTools(board: TaskBoard) {
  const createTaskTool = createTool({
    name: "create_task",
    description:
      "Create a new task on the task board. Register each sub-task that analysts will execute in parallel.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Short task title" },
        description: {
          type: "string",
          description: "Full task description including target URLs, analysis objectives, and expected output.",
        },
      },
      required: ["title", "description"],
    },
    execute: async (input: { title: string; description: string }) => {
      const task = board.createTask(input.title, input.description);
      return { taskId: task.id, title: task.title, status: task.status };
    },
  });

  const planningDoneTool = createTool({
    name: "planning_done",
    description: "Declare that task planning is complete. Call this after all tasks have been registered.",
    inputSchema: {
      type: "object",
      properties: {
        summary: { type: "string", description: "Brief summary of the created task plan" },
      },
      required: ["summary"],
    },
    execute: async (input: { summary: string }) => {
      const tasks = board.listTasks();
      return {
        status: "planning_complete",
        summary: input.summary,
        taskCount: tasks.length,
        tasks: tasks.map((t) => ({ id: t.id, title: t.title })),
      };
    },
    lifecycle: { completesRun: true },
  });

  return [createTaskTool, planningDoneTool];
}

export function createAnalystTools(board: TaskBoard, agentId: string, output: OutputManager) {
  const claimNextTaskTool = createTool({
    name: "claim_next_task",
    description:
      "Claim the next pending task from the task board. Returns found: false when no tasks remain.",
    inputSchema: {
      type: "object",
      properties: {},
    },
    execute: async (_input: Record<string, never>) => {
      const task = board.claimNextPendingTask(agentId);
      if (!task) {
        return { found: false };
      }
      return { found: true, taskId: task.id, title: task.title, description: task.description };
    },
  });

  const fetchWebpageTool = createTool({
    name: "fetch_webpage",
    description: "Fetch a web page and return its content as Markdown.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "URL to fetch" },
      },
      required: ["url"],
    },
    execute: async (input: { url: string }) => {
      try {
        const result = execSync(`markitdown "${input.url}"`, {
          encoding: "utf-8",
          timeout: 30000,
          maxBuffer: 1024 * 1024 * 5,
        });
        return { success: true, content: result.slice(0, 8000) };
      } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
    timeoutMs: 35000,
  });

  const completeTaskTool = createTool({
    name: "complete_task",
    description: "Mark a task as completed and record the analysis result.",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string", description: "ID of the task to complete" },
        result: { type: "string", description: "Analysis result to record" },
      },
      required: ["taskId", "result"],
    },
    execute: async (input: { taskId: string; result: string }) => {
      const task = board.completeTask(input.taskId, input.result);
      output.saveTaskResult(task.id, task.title, agentId, input.result);
      return { taskId: task.id, title: task.title, status: task.status };
    },
  });

  const submitDoneTool = createTool({
    name: "submit_done",
    description: "Declare that this analyst has finished all work. Call after completing the last task or when no tasks remain.",
    inputSchema: {
      type: "object",
      properties: {
        summary: { type: "string", description: "Brief summary of completed work" },
      },
      required: ["summary"],
    },
    execute: async (input: { summary: string }) => {
      return { agentId, status: "done", summary: input.summary };
    },
    lifecycle: { completesRun: true },
  });

  return [claimNextTaskTool, fetchWebpageTool, completeTaskTool, submitDoneTool];
}

export function createAggregatorTools(board: TaskBoard, output: OutputManager) {
  const listCompletedTasksTool = createTool({
    name: "list_completed_tasks",
    description: "Retrieve all completed and failed tasks with their results from the task board.",
    inputSchema: {
      type: "object",
      properties: {},
    },
    execute: async (_input: Record<string, never>) => {
      const completed = board.listTasks("completed");
      const failed = board.listTasks("failed");
      return {
        completedCount: completed.length,
        failedCount: failed.length,
        completedTasks: completed.map((t) => ({
          id: t.id,
          title: t.title,
          result: t.result ?? "(no result)",
        })),
        failedTasks: failed.map((t) => ({
          id: t.id,
          title: t.title,
          reason: t.result ?? "(no reason)",
        })),
      };
    },
  });

  const saveOutputFileTool = createTool({
    name: "save_output_file",
    description:
      "Save a final output file to the output/final/ directory. " +
      "Can be called multiple times to produce multiple files. " +
      "Filenames are defined by the prompt instructions.",
    inputSchema: {
      type: "object",
      properties: {
        filename: {
          type: "string",
          description: "File name to save (e.g. summary.md, report.md)",
        },
        content: {
          type: "string",
          description: "File content",
        },
      },
      required: ["filename", "content"],
    },
    execute: async (input: { filename: string; content: string }) => {
      output.saveFinalFile(input.filename, input.content);
      return { status: "saved", filename: input.filename };
    },
  });

  const aggregationDoneTool = createTool({
    name: "aggregation_done",
    description: "Declare that all final output files have been saved. Call after all save_output_file calls are complete.",
    inputSchema: {
      type: "object",
      properties: {
        savedFiles: {
          type: "array",
          items: { type: "string" },
          description: "List of saved file names",
        },
      },
      required: ["savedFiles"],
    },
    execute: async (input: { savedFiles: string[] }) => {
      return { status: "aggregation_complete", savedFiles: input.savedFiles, outputDir: output.finalDir };
    },
    lifecycle: { completesRun: true },
  });

  return [listCompletedTasksTool, saveOutputFileTool, aggregationDoneTool];
}
