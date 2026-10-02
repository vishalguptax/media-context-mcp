import { describe, it, expect } from "vitest";
import { mapPool, ioPoolLimit } from "../dist/system/concurrency.js";

describe("mapPool", () => {
  it("preserves input order regardless of completion order", async () => {
    const out = await mapPool(
      [40, 10, 20, 0],
      2,
      (ms, i) => new Promise((r) => setTimeout(() => r(`${i}:${ms}`), ms))
    );
    expect(out).toEqual(["0:40", "1:10", "2:20", "3:0"]);
  });

  it("never runs more than `limit` tasks at once", async () => {
    let active = 0;
    let peak = 0;
    await mapPool(Array.from({ length: 12 }, (_, i) => i), 3, async () => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 20));
      active--;
    });
    expect(peak).toBeLessThanOrEqual(3);
  });

  it("rejects when a task throws", async () => {
    await expect(
      mapPool([1, 2, 3], 2, async (n) => {
        if (n === 2) throw new Error("boom");
        return n;
      })
    ).rejects.toThrow(/boom/);
  });

  it("stops early when the signal is aborted", async () => {
    const controller = new AbortController();
    let ran = 0;
    const p = mapPool(
      Array.from({ length: 20 }, (_, i) => i),
      2,
      async () => {
        ran++;
        await new Promise((r) => setTimeout(r, 30));
      },
      controller.signal
    );
    setTimeout(() => controller.abort(), 50);
    await expect(p).rejects.toThrow(/cancelled/);
    expect(ran).toBeLessThan(20);
  });

  it("returns an empty array for no items", async () => {
    expect(await mapPool([], 4, async (x) => x)).toEqual([]);
  });
});

describe("ioPoolLimit", () => {
  it("is a sane bounded positive integer", () => {
    const n = ioPoolLimit();
    expect(Number.isInteger(n)).toBe(true);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(4);
  });
});
