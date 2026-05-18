import { readFileSync, writeFileSync, existsSync, unlinkSync } from "fs";
import type { Task, TaskStatus } from "./types.js";

interface BoardSnapshot {
  counter: number;
  tasks: Task[];
}

export class TaskBoard {
  private tasks = new Map<string, Task>();
  private counter = 0;
  private readonly savePath: string | undefined;

  constructor(savePath?: string) {
    this.savePath = savePath;
  }

  /**
   * Load board state from file if it exists, otherwise create a fresh board.
   * Tasks that were in_progress are reset to pending because their agents are gone.
   */
  static loadOrCreate(filePath: string): { board: TaskBoard; restored: boolean } {
    if (!existsSync(filePath)) {
      return { board: new TaskBoard(filePath), restored: false };
    }

    const snapshot: BoardSnapshot = JSON.parse(readFileSync(filePath, "utf-8"));
    const board = new TaskBoard(filePath);
    board.counter = snapshot.counter;

    for (const raw of snapshot.tasks) {
      const task: Task = {
        ...raw,
        createdAt: new Date(raw.createdAt),
        updatedAt: new Date(raw.updatedAt),
        // Reset in_progress to pending — the agent that claimed it no longer exists
        status: raw.status === "in_progress" ? "pending" : raw.status,
        assignedTo: raw.status === "in_progress" ? undefined : raw.assignedTo,
      };
      board.tasks.set(task.id, task);
    }

    return { board, restored: true };
  }

  createTask(title: string, description: string): Task {
    const id = `task-${String(++this.counter).padStart(3, "0")}`;
    const now = new Date();
    const task: Task = { id, title, description, status: "pending", createdAt: now, updatedAt: now };
    this.tasks.set(id, task);
    this.log(`[BOARD] created: [${id}] ${title}`);
    this.save();
    return task;
  }

  claimNextPendingTask(agentId: string): Task | null {
    for (const task of this.tasks.values()) {
      if (task.status === "pending") {
        task.status = "in_progress";
        task.assignedTo = agentId;
        task.updatedAt = new Date();
        this.log(`[BOARD] claimed: [${task.id}] ${task.title} → ${agentId}`);
        this.save();
        return task;
      }
    }
    return null;
  }

  completeTask(taskId: string, result: string): Task {
    const task = this.requireTask(taskId);
    task.status = "completed";
    task.result = result;
    task.updatedAt = new Date();
    this.log(`[BOARD] completed: [${taskId}] ${task.title}`);
    this.save();
    return task;
  }

  failTask(taskId: string, reason: string): Task {
    const task = this.requireTask(taskId);
    task.status = "failed";
    task.result = reason;
    task.updatedAt = new Date();
    this.log(`[BOARD] failed: [${taskId}] ${task.title}`);
    this.save();
    return task;
  }

  getTask(taskId: string): Task | undefined {
    return this.tasks.get(taskId);
  }

  listTasks(status?: TaskStatus): Task[] {
    const all = Array.from(this.tasks.values());
    return status ? all.filter((t) => t.status === status) : all;
  }

  allDone(): boolean {
    return Array.from(this.tasks.values()).every(
      (t) => t.status === "completed" || t.status === "failed"
    );
  }

  summary(): string {
    const tasks = Array.from(this.tasks.values());
    const lines = tasks.map(
      (t) => `  [${t.id}] (${t.status}) ${t.title}${t.assignedTo ? ` <- ${t.assignedTo}` : ""}`
    );
    return `Task board (${tasks.length} tasks):\n${lines.join("\n")}`;
  }

  /** Delete the save file after a successful run. */
  cleanup(): void {
    if (this.savePath && existsSync(this.savePath)) {
      unlinkSync(this.savePath);
      this.log(`[BOARD] save file deleted: ${this.savePath}`);
    }
  }

  private save(): void {
    if (!this.savePath) return;
    const snapshot: BoardSnapshot = {
      counter: this.counter,
      tasks: Array.from(this.tasks.values()),
    };
    writeFileSync(this.savePath, JSON.stringify(snapshot, null, 2), "utf-8");
  }

  private requireTask(taskId: string): Task {
    const task = this.tasks.get(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    return task;
  }

  private log(message: string): void {
    console.log(message);
  }
}
