import { describe, expect, it } from "vitest";
import { boardReducer, initialState } from "./boardReducer";
import type { BoardState } from "../types";

describe("boardReducer", () => {
  it("adds a new task to the todo column", () => {
    const task = { id: "new", title: "Nueva", description: "", priority: "media" as const, due: "" };

    const next = boardReducer(initialState, { type: "add", task });

    expect(next.tasks.new).toEqual(task);
    expect(next.columns.todo).toEqual(["b", "new"]);
    expect(initialState.columns.todo).toEqual(["b"]);
  });

  it("moves a task across columns at the requested position", () => {
    const next = boardReducer(initialState, { type: "move", id: "a", to: "todo", index: 0 });

    expect(next.columns.doing).toEqual([]);
    expect(next.columns.todo).toEqual(["a", "b"]);
    expect(next.tasks.a).toEqual(initialState.tasks.a);
  });

  it("clamps move indexes and does not duplicate tasks when reordering", () => {
    const state: BoardState = {
      ...initialState,
      columns: { ...initialState.columns, todo: ["b", "c"], done: [] },
    };
    const next = boardReducer(state, { type: "move", id: "a", to: "todo", index: 99 });

    expect(next.columns.todo).toEqual(["b", "c", "a"]);
    expect(next.columns.todo.filter((id) => id === "a")).toHaveLength(1);
  });

  it("deletes a task from the task map and every column", () => {
    const state: BoardState = {
      ...initialState,
      columns: { ...initialState.columns, done: ["c", "a"] },
    };

    const next = boardReducer(state, { type: "delete", id: "a" });

    expect(next.tasks).not.toHaveProperty("a");
    expect(next.columns.doing).toEqual([]);
    expect(next.columns.done).toEqual(["c"]);
  });

  it("replaces the board with the server state", () => {
    const replacement: BoardState = { tasks: {}, columns: { todo: [], doing: [], done: [] } };

    expect(boardReducer(initialState, { type: "replace", state: replacement })).toBe(replacement);
  });
});
