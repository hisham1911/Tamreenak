import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { importExerciseMediaWithFfmpeg, scanExerciseMediaStatus } from '../index.ts';

describe('media-tools CLI helpers (R6)', () => {
  it('scans all 16 curated exercises cleanly', () => {
    const rows = scanExerciseMediaStatus(path.resolve(process.cwd(), 'assets', 'exercises'));
    expect(rows.length).toBeGreaterThanOrEqual(16);
    expect(rows[0]?.code).toBe('M1');
  });

  it('transcodes video input via ffmpeg into loop.mp4, loop.webm, and poster.webp', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tamreenak-media-test-'));
    try {
      const sampleInput = path.join(tmpDir, 'sample.mp4');
      const gen = spawnSync(
        'ffmpeg',
        [
          '-y',
          '-f',
          'lavfi',
          '-i',
          'color=c=#0B63F6:s=320x240:d=1',
          '-pix_fmt',
          'yuv420p',
          sampleInput,
        ],
        { encoding: 'utf8' },
      );
      expect(gen.status).toBe(0);

      const assetsOut = path.join(tmpDir, 'assets');
      const res = importExerciseMediaWithFfmpeg({
        inputPath: sampleInput,
        code: 'M1',
        assetsRoot: assetsOut,
      });

      expect(res.tier).toBe('video');
      expect(res.generatedFiles).toContain('loop.mp4');
      expect(res.generatedFiles).toContain('loop.webm');
      expect(res.generatedFiles).toContain('poster.webp');
      expect(fs.existsSync(path.join(assetsOut, 'M1', 'loop.mp4'))).toBe(true);
      expect(fs.existsSync(path.join(assetsOut, 'M1', 'loop.webm'))).toBe(true);
      expect(fs.existsSync(path.join(assetsOut, 'M1', 'poster.webp'))).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
