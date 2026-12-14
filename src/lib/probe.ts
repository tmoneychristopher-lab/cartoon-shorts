import "server-only";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

export type ProbeResult = { width?: number; height?: number; durationSec?: number; hasVideo: boolean; hasAudio: boolean };

/** Reads real media metadata with ffprobe. */
export async function probe(file: string): Promise<ProbeResult> {
  const { stdout } = await run("ffprobe", [
    "-v", "error", "-print_format", "json", "-show_format", "-show_streams", file,
  ], { timeout: 30_000 });
  const j = JSON.parse(stdout);
  const v = j.streams?.find((s: { codec_type: string }) => s.codec_type === "video");
  const a = j.streams?.find((s: { codec_type: string }) => s.codec_type === "audio");
  const dur = parseFloat(j.format?.duration);
  return {
    width: v?.width, height: v?.height,
    durationSec: Number.isFinite(dur) ? dur : undefined,
    hasVideo: Boolean(v), hasAudio: Boolean(a),
  };
}

/** Extracts a JPEG poster frame for video files. */
export async function extractPoster(input: string, output: string, atSec: number) {
  await run("ffmpeg", [
    "-y", "-ss", String(Math.max(0, atSec)), "-i", input, "-frames:v", "1",
    "-vf", "scale=640:-2", "-q:v", "4", output,
  ], { timeout: 60_000 });
}
