import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allLines, dropAllLines, dropLine, getLine, keepLine, watchLines } from "@/lib/kept-lines";

const DAY = 24 * 60 * 60 * 1000;
const line = (jamId: string, text: string) => ({ jamId, text, position: 2, state: "draft" as const });

function fakeStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
    removeItem: (k: string) => void items.delete(k),
    key: (i: number) => [...items.keys()][i] ?? null,
    get length() {
      return items.size;
    },
  };
}
const refuse = () => {
  throw new Error("denied");
};
const noStorage = { getItem: refuse, setItem: refuse, removeItem: refuse, key: refuse, get length() { return refuse(); } };

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  dropAllLines();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe.each([["with storage", fakeStorage], ["when the browser refuses storage", () => noStorage]])("kept lines %s", (_, storage) => {
  beforeEach(() => void vi.stubGlobal("localStorage", storage()));

  it("keeps, changes and drops a line, one per jam", () => {
    keepLine("asha", line("a", "half a li"));
    keepLine("asha", line("a", "half a line"));
    keepLine("asha", line("b", "other"));
    expect(getLine("asha", "a")).toMatchObject({ text: "half a line", position: 2, state: "draft" });
    expect(allLines("asha").map((l) => l.jamId)).toEqual(["a", "b"]);
    dropLine("asha", "a");
    expect(getLine("asha", "a")).toBeNull();
    keepLine("asha", line("b", ""));
    expect(allLines("asha")).toEqual([]);
  });

  it("never shows one poet's words to another, and forgets all of them on sign-out", () => {
    keepLine("asha", line("a", "mine"));
    expect(getLine("ravi", "a")).toBeNull();
    expect(allLines("ravi")).toEqual([]);
    dropAllLines();
    expect(getLine("asha", "a")).toBeNull();
  });

  it("forgets a line after 7 days", () => {
    keepLine("asha", line("a", "old"));
    vi.advanceTimersByTime(7 * DAY - 1);
    expect(getLine("asha", "a")?.text).toBe("old");
    vi.advanceTimersByTime(1);
    expect(getLine("asha", "a")).toBeNull();
    expect(allLines("asha")).toEqual([]);
  });

  it("tells the screen when a line changes", () => {
    vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });
    const changed = vi.fn();
    const stop = watchLines(changed);
    keepLine("asha", line("a", "x"));
    dropLine("asha", "a");
    stop();
    keepLine("asha", line("a", "y"));
    expect(changed).toHaveBeenCalledTimes(2);
  });
});

it("leaves other things in storage alone, and survives broken ones", () => {
  const store = fakeStorage();
  vi.stubGlobal("localStorage", store);
  store.setItem("theme", "dark");
  store.setItem("kavijam-line:asha:a", "{broken");
  expect(getLine("asha", "a")).toBeNull();
  expect(allLines("asha")).toEqual([]);
  dropAllLines();
  expect(store.getItem("theme")).toBe("dark");
});
