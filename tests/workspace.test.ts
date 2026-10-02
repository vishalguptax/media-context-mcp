import { describe, it, expect } from "vitest";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createWorkspace, sweepStaleWorkspaces } from "../dist/system/workspace.js";

describe("createWorkspace", () => {
  it("creates an isolated directory and removes it on dispose", async () => {
    const ws = await createWorkspace();
    const stat = await fs.stat(ws.dir);
    expect(stat.isDirectory()).toBe(true);

    await ws.dispose();
    await expect(fs.stat(ws.dir)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("creates named subdirectories on demand", async () => {
    const ws = await createWorkspace();
    try {
      const sub = await ws.sub("frames");
      expect(sub).toBe(path.join(ws.dir, "frames"));
      const stat = await fs.stat(sub);
      expect(stat.isDirectory()).toBe(true);

      await fs.writeFile(path.join(sub, "a.txt"), "x");
      await ws.sub("frames");
      expect(await fs.readFile(path.join(sub, "a.txt"), "utf8")).toBe("x");
    } finally {
      await ws.dispose();
    }
  });

  it("dispose never throws even when called twice", async () => {
    const ws = await createWorkspace();
    await ws.dispose();
    await expect(ws.dispose()).resolves.toBeUndefined();
  });
});

describe("sweepStaleWorkspaces", () => {
  it("removes aged workspaces but leaves fresh ones intact", async () => {
    const fresh = await createWorkspace();
    const stale = await createWorkspace();
    try {
      // Backdate the stale one two hours so it falls outside any sane cutoff.
      const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
      await fs.utimes(stale.dir, old, old);

      await sweepStaleWorkspaces(60 * 60 * 1000);

      await expect(fs.stat(fresh.dir)).resolves.toBeTruthy();
      await expect(fs.stat(stale.dir)).rejects.toMatchObject({ code: "ENOENT" });
    } finally {
      await fresh.dispose();
      await stale.dispose();
    }
  });

  it("does not touch unrelated temp directories", async () => {
    const other = await fs.mkdtemp(path.join(tmpdir(), "unrelated-"));
    try {
      const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
      await fs.utimes(other, old, old);
      await sweepStaleWorkspaces(60 * 60 * 1000);
      await expect(fs.stat(other)).resolves.toBeTruthy();
    } finally {
      await fs.rm(other, { recursive: true, force: true });
    }
  });
});
