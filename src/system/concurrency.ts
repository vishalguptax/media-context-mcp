import { cpus } from "node:os";

/**
 * A sensible ceiling for concurrent external-tool invocations (tesseract/ffmpeg
 * preprocessing). Each tool is itself multi-threaded, so oversubscribing the CPU
 * thrashes rather than helps — we cap at 4 and never exceed the core count.
 */
export function ioPoolLimit(): number {
  const cores = cpus()?.length ?? 4;
  return Math.max(1, Math.min(4, cores));
}

function abortError(): Error {
  const err = new Error("operation was cancelled");
  err.name = "AbortError";
  return err;
}

/**
 * Map `fn` over `items` with at most `limit` in flight, preserving input order
 * in the returned array. Rejects promptly if `signal` fires. A rejection from
 * any invocation propagates (matching `Promise.all` semantics).
 */
export async function mapPool<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
  signal?: AbortSignal
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  const worker = async (): Promise<void> => {
    while (true) {
      if (signal?.aborted) throw abortError();
      const index = cursor++;
      if (index >= items.length) return;
      results[index] = await fn(items[index], index);
    }
  };

  const width = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: width }, worker));
  return results;
}
