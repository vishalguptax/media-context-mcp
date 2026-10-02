import { spawn, type ChildProcess } from "node:child_process";

export interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

export interface RunOptions {
  timeoutMs?: number;
  cwd?: string;
  maxBuffer?: number;
  /** Abort the child (and its whole process tree) when this signal fires. */
  signal?: AbortSignal;
}

const DEFAULT_TIMEOUT = 10 * 60 * 1000;
const DEFAULT_MAX_BUFFER = 16 * 1024 * 1024;
const IS_WIN = process.platform === "win32";

/**
 * Every child currently running through {@link run}. Tracked so a shutdown or a
 * cancelled request can tear down orphaned ffmpeg/whisper/yt-dlp processes that
 * would otherwise keep pegging the CPU and starve the next client connection.
 */
const live = new Set<ChildProcess>();

/** True once the process is exiting, so late `close` events don't re-arm work. */
let shuttingDown = false;

/**
 * Kill a child and every process it spawned. Whisper (Python) and yt-dlp both
 * fork ffmpeg, so killing only the direct child leaves grandchildren running —
 * we kill the whole tree (Windows: `taskkill /T`; POSIX: the process group).
 */
function killTree(child: ChildProcess): void {
  const pid = child.pid;
  if (pid === undefined || child.exitCode !== null || child.signalCode !== null) return;

  if (IS_WIN) {
    try {
      spawn("taskkill", ["/pid", String(pid), "/T", "/F"], { windowsHide: true });
      return;
    } catch {
      /* fall through to a direct kill */
    }
  } else {
    try {
      // Negative pid targets the whole group (children spawn detached below).
      process.kill(-pid, "SIGKILL");
      return;
    } catch {
      /* group may already be gone; fall through */
    }
  }
  try {
    child.kill("SIGKILL");
  } catch {
    /* already exited */
  }
}

/** Tear down every live child. Call on server shutdown so nothing is orphaned. */
export function killAllChildren(): void {
  shuttingDown = true;
  for (const child of live) killTree(child);
  live.clear();
}

function abortError(bin: string): Error {
  const err = new Error(`${bin} was cancelled`);
  err.name = "AbortError";
  return err;
}

/**
 * Spawn a binary and capture output. Never invokes a shell, so arguments are
 * passed verbatim and no shell injection is possible. Honors an {@link AbortSignal}
 * and a timeout, both of which kill the entire spawned process tree.
 */
export function run(bin: string, args: string[], opts: RunOptions = {}): Promise<RunResult> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT;
  const maxBuffer = opts.maxBuffer ?? DEFAULT_MAX_BUFFER;
  const signal = opts.signal;

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError(bin));
      return;
    }

    // `detached` on POSIX puts the child in its own process group so killTree
    // can signal the whole group; on Windows the group is handled by taskkill.
    const child = spawn(bin, args, {
      cwd: opts.cwd,
      windowsHide: true,
      detached: !IS_WIN,
    });
    live.add(child);

    let stdout = "";
    let stderr = "";
    let outLen = 0;
    let errLen = 0;
    let settled = false;

    const onAbort = (): void => {
      killTree(child);
      settle(() => reject(abortError(bin)));
    };

    const timer = setTimeout(() => {
      killTree(child);
      settle(() => reject(new Error(`${bin} timed out after ${timeoutMs}ms`)));
    }, timeoutMs);

    function settle(finish: () => void): void {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      live.delete(child);
      finish();
    }

    signal?.addEventListener("abort", onAbort, { once: true });

    // Cap accumulation so a runaway command can't exhaust memory; the child is
    // still drained (and killed by timeout/abort if it never exits).
    child.stdout?.on("data", (d: Buffer) => {
      outLen += d.length;
      if (outLen <= maxBuffer) stdout += d.toString();
    });
    child.stderr?.on("data", (d: Buffer) => {
      errLen += d.length;
      if (errLen <= maxBuffer) stderr += d.toString();
    });

    child.on("error", (err: NodeJS.ErrnoException) => {
      killTree(child);
      settle(() =>
        reject(err.code === "ENOENT" ? new Error(`binary not found: ${bin}`) : err)
      );
    });

    child.on("close", (code) => {
      settle(() => {
        if (shuttingDown) {
          reject(abortError(bin));
        } else {
          resolve({ code: code ?? -1, stdout, stderr });
        }
      });
    });
  });
}

/** True when a binary is resolvable and responds to a version probe. */
export async function exists(bin: string, versionArg = "-version"): Promise<boolean> {
  try {
    await run(bin, [versionArg], { timeoutMs: 15000 });
    return true;
  } catch {
    return false;
  }
}
