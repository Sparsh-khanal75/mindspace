import { describe, expect, it } from "vitest";
import { History } from "../src/core/history";

describe("History", () => {
  it("undoes and redoes", () => {
    const h = new History(1);
    h.push(2);
    h.push(3);
    expect(h.undo()).toBe(2);
    expect(h.undo()).toBe(1);
    expect(h.canUndo).toBe(false);
    expect(h.undo()).toBe(1);
    expect(h.redo()).toBe(2);
    expect(h.redo()).toBe(3);
    expect(h.canRedo).toBe(false);
  });

  it("clears redo on a new push and ignores identical values", () => {
    const h = new History("a");
    h.push("b");
    h.undo();
    h.push("c");
    expect(h.canRedo).toBe(false);
    const before = h.canUndo;
    h.push("c");
    expect(h.canUndo).toBe(before);
  });

  it("respects the limit", () => {
    const h = new History(0, 3);
    for (let i = 1; i <= 10; i++) h.push(i);
    let steps = 0;
    while (h.canUndo) {
      h.undo();
      steps++;
    }
    expect(steps).toBe(3);
    expect(h.value).toBe(7);
  });

  it("replace changes the value without an undo step", () => {
    const h = new History("x");
    h.replace("y");
    expect(h.value).toBe("y");
    expect(h.canUndo).toBe(false);
    h.reset("z");
    expect(h.value).toBe("z");
  });
});
