import { exists } from "./exec.js";
import { bin } from "./bins.js";
import type { DepStatus } from "../types.js";

export type { DepStatus } from "../types.js";

/**
 * Probing five binaries costs a handful of process spawns, so the result is
 * cached — but only briefly. A permanent cache would pin a false "missing" for
 * the whole life of a long-running server, so a user who installs a tool (or
 * runs `setup`) mid-session would never be seen to have it. The short TTL keeps
 * repeated calls within one analysis cheap while letting a fresh install take.
 */
const CACHE_TTL_MS = 60 * 1000;

let cached: DepStatus | null = null;
let cachedAt = 0;
let inFlight: Promise<DepStatus> | null = null;

export async function checkDeps(): Promise<DepStatus> {
  const now = Date.now();
  if (cached && now - cachedAt < CACHE_TTL_MS) return cached;
  if (inFlight) return inFlight;

  inFlight = (async () => {
    const [ffmpeg, ffprobe, ytdlp, whisper, tesseract] = await Promise.all([
      exists(bin("ffmpeg"), "-version"),
      exists(bin("ffprobe"), "-version"),
      exists(bin("ytdlp"), "--version"),
      exists(bin("whisper"), "--help"),
      exists(bin("tesseract"), "--version"),
    ]);
    cached = { ffmpeg, ffprobe, ytdlp, whisper, tesseract };
    cachedAt = Date.now();
    inFlight = null;
    return cached;
  })();
  return inFlight;
}

/** Drop the cached probe so the next {@link checkDeps} re-detects binaries. */
export function resetDepsCache(): void {
  cached = null;
  cachedAt = 0;
  inFlight = null;
}

export function installHint(dep: "ffmpeg" | "ffprobe" | "ytdlp" | "whisper" | "tesseract"): string {
  switch (dep) {
    case "ffmpeg":
    case "ffprobe":
      return "Install ffmpeg (bundles ffprobe): https://ffmpeg.org/download.html — winget install Gyan.FFmpeg | brew install ffmpeg | apt install ffmpeg";
    case "ytdlp":
      return "Install yt-dlp to analyze URLs: https://github.com/yt-dlp/yt-dlp — pip install -U yt-dlp | winget install yt-dlp.yt-dlp | brew install yt-dlp";
    case "whisper":
      return "Install OpenAI Whisper for transcripts: pip install -U openai-whisper (requires ffmpeg)";
    case "tesseract":
      return "Install Tesseract for OCR: https://github.com/tesseract-ocr/tesseract — winget install UB-Mannheim.TesseractOCR | brew install tesseract | apt install tesseract-ocr";
  }
}
