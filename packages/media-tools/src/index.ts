import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ALL_EXERCISE_POSES, EXERCISES_SEED } from '@tamreenak/content';
import type { MediaStatus, MediaTier } from '@tamreenak/core';

export interface ExerciseMediaStatusRow {
  code: string;
  tier: MediaTier;
  media_status: MediaStatus;
  hasLoopWebm: boolean;
  hasLoopMp4: boolean;
  hasFramePair: boolean;
  hasPoster: boolean;
  dir: string;
}

export function resolveAssetsRoot(cwd = process.cwd()): string {
  const candidate = path.resolve(cwd, 'assets', 'exercises');
  if (fs.existsSync(candidate) || path.basename(cwd) === 'ex') {
    return candidate;
  }
  const fromMonorepoPkg = path.resolve(cwd, '..', '..', 'assets', 'exercises');
  return fs.existsSync(path.resolve(cwd, '..', '..', 'pnpm-workspace.yaml'))
    ? fromMonorepoPkg
    : candidate;
}

export function inspectExerciseAssetDir(code: string, assetsRoot: string): ExerciseMediaStatusRow {
  const dir = path.join(assetsRoot, code);
  const hasLoopWebm = fs.existsSync(path.join(dir, 'loop.webm'));
  const hasLoopMp4 = fs.existsSync(path.join(dir, 'loop.mp4'));
  const hasFrameStart = fs.existsSync(path.join(dir, 'frame-start.webp'));
  const hasFramePeak = fs.existsSync(path.join(dir, 'frame-peak.webp'));
  const hasFramePair = hasFrameStart && hasFramePeak;
  const hasPoster =
    fs.existsSync(path.join(dir, 'poster.webp')) || fs.existsSync(path.join(dir, 'poster.svg'));
  const hasRig = Boolean(ALL_EXERCISE_POSES[code]);

  let tier: MediaTier = 'placeholder';
  let media_status: MediaStatus = 'needs_media';
  if (hasLoopWebm || hasLoopMp4) {
    tier = 'video';
    media_status = 'has_media';
  } else if (hasFramePair) {
    tier = 'frame_pair';
    media_status = 'has_media';
  } else if (hasRig || hasPoster) {
    tier = 'svg_rig';
    media_status = 'needs_media';
  }

  return {
    code,
    tier,
    media_status,
    hasLoopWebm,
    hasLoopMp4,
    hasFramePair,
    hasPoster,
    dir,
  };
}

export function scanExerciseMediaStatus(
  assetsRoot = resolveAssetsRoot(),
): ExerciseMediaStatusRow[] {
  return EXERCISES_SEED.map((ex) => inspectExerciseAssetDir(ex.code, assetsRoot));
}

function runFfmpeg(args: string[]): void {
  const res = spawnSync('ffmpeg', args, { encoding: 'utf8' });
  if (res.error) {
    throw new Error(`ffmpeg invocation failed: ${res.error.message}`);
  }
  if (res.status !== 0) {
    throw new Error(`ffmpeg exited ${res.status}: ${res.stderr.slice(-400)}`);
  }
}

export interface MediaImportResult {
  code: string;
  outDir: string;
  generatedFiles: string[];
  tier: MediaTier;
}

export function importExerciseMediaWithFfmpeg(params: {
  inputPath: string;
  code: string;
  assetsRoot?: string;
}): MediaImportResult {
  const { inputPath, code } = params;
  const assetsRoot = params.assetsRoot ?? resolveAssetsRoot();
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Input file not found: ${inputPath}`);
  }

  const outDir = path.join(assetsRoot, code);
  fs.mkdirSync(outDir, { recursive: true });

  const ext = path.extname(inputPath).toLowerCase();
  const isImage = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext);
  const scalePad =
    'scale=720:720:force_original_aspect_ratio=decrease,pad=720:720:(ow-iw)/2:(oh-ih)/2:color=#F4F6F9';
  const generated: string[] = [];

  if (isImage) {
    const posterPath = path.join(outDir, 'poster.webp');
    runFfmpeg(['-y', '-i', inputPath, '-vf', scalePad, '-frames:v', '1', posterPath]);
    generated.push('poster.webp');
    return { code, outDir, generatedFiles: generated, tier: 'svg_rig' };
  }

  const mp4Path = path.join(outDir, 'loop.mp4');
  const webmPath = path.join(outDir, 'loop.webm');
  const posterPath = path.join(outDir, 'poster.webp');
  const frameStartPath = path.join(outDir, 'frame-start.webp');
  const framePeakPath = path.join(outDir, 'frame-peak.webp');

  runFfmpeg([
    '-y',
    '-i',
    inputPath,
    '-vf',
    `${scalePad},fps=30`,
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    '-an',
    mp4Path,
  ]);
  generated.push('loop.mp4');

  runFfmpeg([
    '-y',
    '-i',
    inputPath,
    '-vf',
    `${scalePad},fps=30`,
    '-c:v',
    'libvpx-vp9',
    '-b:v',
    '450k',
    '-an',
    webmPath,
  ]);
  generated.push('loop.webm');

  runFfmpeg(['-y', '-i', mp4Path, '-frames:v', '1', posterPath]);
  runFfmpeg(['-y', '-i', mp4Path, '-frames:v', '1', frameStartPath]);
  runFfmpeg(['-y', '-ss', '0.4', '-i', mp4Path, '-frames:v', '1', framePeakPath]);
  generated.push('poster.webp', 'frame-start.webp', 'frame-peak.webp');

  const manifest = {
    code,
    imported_at: new Date().toISOString(),
    source: path.basename(inputPath),
    files: generated,
  };
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

  return { code, outDir, generatedFiles: generated, tier: 'video' };
}
