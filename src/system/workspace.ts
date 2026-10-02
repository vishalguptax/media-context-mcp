import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/**
 * A single throwaway directory that owns every temp artifact produced for one
 * tool call: downloaded media, extracted frames, transcript output. Disposing
 * it removes everything at once, so no caller has to track individual paths or
 * write into the user's own directories.
 */
export interface Workspace {
  readonly dir: string;
  /** Absolute path to a named subdirectory, created on demand. */
  sub(name: string): Promise<string>;
  /** Remove the whole workspace. Best effort; never throws. */
  dispose(): Promise<void>;
}

const WORKSPACE_PREFIX = "video-context-";

export async function createWorkspace(): Promise<Workspace> {
  const dir = await fs.mkdtemp(path.join(tmpdir(), WORKSPACE_PREFIX));
  return {
    dir,
    async sub(name: string): Promise<string> {
      const p = path.join(dir, name);
      await fs.mkdir(p, { recursive: true });
      return p;
    },
    async dispose(): Promise<void> {
      try {
        await fs.rm(dir, { recursive: true, force: true });
      } catch {
        /* best effort */
      }
    },
  };
}

/**
 * Remove workspaces left behind by a previous run that was hard-killed before
 * its `finally` could dispose them (e.g. the process tree was terminated on a
 * client disconnect). Only directories older than `maxAgeMs` are touched, so a
 * concurrently running instance's live workspace is never removed. Best effort.
 */
export async function sweepStaleWorkspaces(maxAgeMs = 60 * 60 * 1000): Promise<void> {
  const root = tmpdir();
  const cutoff = Date.now() - maxAgeMs;
  let entries: string[];
  try {
    entries = await fs.readdir(root);
  } catch {
    return;
  }
  await Promise.all(
    entries
      .filter((name) => name.startsWith(WORKSPACE_PREFIX))
      .map(async (name) => {
        const full = path.join(root, name);
        try {
          const stat = await fs.stat(full);
          if (stat.mtimeMs < cutoff) await fs.rm(full, { recursive: true, force: true });
        } catch {
          /* best effort */
        }
      })
  );
}
