import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXERCISES_SEED, MUSCLE_ZONES } from '../index.ts';

describe('Researched Clinical Catalog (R2)', () => {
  it('ensures all 16 core exercises are reviewed with mistakes, muscle zones, verified sources, and dossiers', () => {
    expect(EXERCISES_SEED.length).toBeGreaterThanOrEqual(16);
    const dossiersDir = path.resolve(process.cwd(), 'packages/content/dossiers');

    for (const ex of EXERCISES_SEED.filter((x) => x.content_status === 'reviewed')) {
      expect(ex.goal_ar.trim().length).toBeGreaterThan(10);
      expect(ex.goal_en.trim().length).toBeGreaterThan(10);
      expect(ex.goal_ar).not.toContain('TODO_');
      expect(ex.goal_en).not.toContain('TODO_');
      expect(ex.mistakes.length).toBe(3);
      for (const m of ex.mistakes) {
        expect(m.title_ar.trim().length).toBeGreaterThan(3);
        expect(m.title_en.trim().length).toBeGreaterThan(3);
        expect(m.explanation_ar.trim().length).toBeGreaterThan(8);
        expect(m.explanation_en.trim().length).toBeGreaterThan(8);
      }
      expect(ex.sources.length).toBeGreaterThanOrEqual(2);
      for (const s of ex.sources) {
        expect(s.url.startsWith('https://')).toBe(true);
      }
      expect(ex.primary_muscles.length).toBeGreaterThanOrEqual(1);
      for (const pm of ex.primary_muscles) {
        expect(MUSCLE_ZONES[pm.zone]).toBeDefined();
      }
      expect(fs.existsSync(path.join(dossiersDir, `${ex.code}.md`))).toBe(true);
    }
  });
});
