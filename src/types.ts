/**
 * Central contract definitions shared across the package. Behaviour lives in the
 * individual modules; the data shapes that cross module boundaries — and the
 * public library surface — are declared here so consumers have one import site.
 */

/** External binaries the server can drive. */
export type BinName = "ffmpeg" | "ffprobe" | "ytdlp" | "whisper" | "tesseract";

/** Availability of each external binary. */
export interface DepStatus {
  ffmpeg: boolean;
  ffprobe: boolean;
  ytdlp: boolean;
  whisper: boolean;
  tesseract: boolean;
}

/** Level of visual detail. high = readable stills (screen recordings); low = cheap montage. */
export type Detail = "low" | "high";

/**
 * Ambient controls for an analysis run, orthogonal to the media options: a
 * cancellation signal (kills every spawned tool when it fires) and a progress
 * sink (drives the MCP progress notifications that keep a client connected
 * during long ffmpeg/whisper stages).
 */
export interface AnalyzeContext {
  signal?: AbortSignal;
  onProgress?: (message: string) => void;
}

/** A user-supplied source resolved to a local file. */
export interface ResolvedSource {
  filePath: string;
  origin: string;
  downloaded: boolean;
}

/** Probed media metadata. */
export interface ProbeInfo {
  durationSec: number;
  width: number;
  height: number;
}

/** Kind of media a source resolves to. */
export type MediaType = "video" | "audio" | "image";

/** Frame-extraction strategy. */
export type Mode = "sheet" | "frames" | "scenes" | "filmstrip";

/** Pixel rectangle to crop before sampling (zoom into a UI region). */
export interface CropRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Encoded image format. webp is smallest (fewest tokens), png is lossless. */
export type ImageFormat = "webp" | "jpeg" | "png";

/** Low-level extraction request handed to ffmpeg. */
export interface ExtractParams {
  filePath: string;
  outDir: string;
  mode: Mode;
  format: ImageFormat;
  scale: number;
  maxFrames: number;
  grid: number;
  sceneThreshold: number;
  startSec?: number;
  endSec?: number;
  durationSec: number;
  /** Explicit sampling rate; overrides the auto rate for sheet/frames/filmstrip. */
  fps?: number;
  /** Crop applied before sampling, for all video modes. */
  crop?: CropRegion;
  /** Tiles per vertical strip in filmstrip mode. */
  stripRows?: number;
  /** Aborts the underlying ffmpeg process (and its tree) when it fires. */
  signal?: AbortSignal;
}

/** Result of a frame extraction. */
export interface ExtractResult {
  images: string[];
  frameCount: number;
  effectiveFps: number | null;
}

/** A produced speech transcript. */
export interface TranscriptResult {
  text: string;
  model: string;
}

/** Public options for {@link analyzeVideo}. All but `source` are optional. */
export interface AnalyzeOptions {
  source: string;
  context?: string;
  detail?: Detail;
  mode?: Mode;
  format?: ImageFormat;
  maxFrames?: number;
  grid?: number;
  scale?: number;
  sceneThreshold?: number;
  fps?: number;
  crop?: CropRegion;
  stripRows?: number;
  startSec?: number;
  endSec?: number;
  transcript?: boolean;
  whisperModel?: string;
  ocr?: boolean;
  ocrLang?: string;
  ocrPsm?: number;
  ocrMaxFrames?: number;
  detectJumps?: boolean;
  maxDurationSec?: number;
  maxFileSizeMb?: number;
}

/** A sampled on-screen numeric value at a point in time. */
export interface ValueSample {
  timeSec: number;
  value: number;
}

/** A detected non-monotonic blip in the tracked value (a "jump-back" glitch). */
export interface ValueAnomaly {
  timeSec: number;
  value: number;
  from: number;
  to: number;
}

/** A single returned image, encoded for transport-agnostic consumption. */
export interface AnalyzeImage {
  mimeType: string;
  base64: string;
}

/** Structured result of {@link analyzeMedia}, independent of any transport. */
export interface AnalyzeResult {
  summary: string;
  mediaType: MediaType;
  mode: Mode;
  durationSec: number;
  width: number;
  height: number;
  effectiveFps: number | null;
  images: AnalyzeImage[];
  totalImages: number;
  transcript?: TranscriptResult;
  /** On-screen text recovered via OCR, when `ocr` was requested. */
  ocrText?: string;
  /** Per-frame on-screen value over time, when `detectJumps` was requested. */
  valueTimeline?: ValueSample[];
  /** Non-monotonic blips in the tracked value, when `detectJumps` was requested. */
  anomalies?: ValueAnomaly[];
  warnings: string[];
}
