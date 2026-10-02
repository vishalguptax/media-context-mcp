#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";
import { runSetup } from "./setup.js";
import { killAllChildren } from "./system/exec.js";
import { sweepStaleWorkspaces } from "./system/workspace.js";

async function main(): Promise<void> {
  const argv = process.argv.slice(2);

  if (argv[0] === "setup") {
    process.exit(await runSetup(argv.slice(1)));
  }

  // Clear temp dirs orphaned by a previously hard-killed run. Best effort and
  // non-blocking — we don't hold up startup for filesystem cleanup.
  void sweepStaleWorkspaces();

  const server = createServer();
  const transport = new StdioServerTransport();

  // When the client disconnects (stdin closes) or the process is asked to stop,
  // kill any ffmpeg/whisper/yt-dlp still running so they don't linger and starve
  // the next connection, then exit promptly.
  let closing = false;
  const shutdown = (code: number): void => {
    if (closing) return;
    closing = true;
    killAllChildren();
    process.exit(code);
  };

  server.server.onclose = () => shutdown(0);
  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));
  process.stdin.on("end", () => shutdown(0));
  process.stdin.on("close", () => shutdown(0));

  await server.connect(transport);
  process.stderr.write("media-context-mcp running on stdio\n");
}

main().catch((err) => {
  process.stderr.write(`fatal: ${err?.stack ?? err}\n`);
  killAllChildren();
  process.exit(1);
});
