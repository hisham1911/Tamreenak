import {
  importExerciseMediaWithFfmpeg,
  resolveAssetsRoot,
  scanExerciseMediaStatus,
} from './index.ts';

const args = process.argv.slice(2);
const command = args[0] ?? 'status';

if (command === 'status') {
  const root = resolveAssetsRoot();
  const rows = scanExerciseMediaStatus(root);
  console.log(`Media root: ${root}`);
  console.log('CODE | TIER       | STATUS      | VIDEO | FRAMES | POSTER');
  console.log('-----|------------|-------------|-------|--------|-------');
  for (const r of rows) {
    const padCode = r.code.padEnd(4);
    const padTier = r.tier.padEnd(10);
    const padStatus = r.media_status.padEnd(11);
    const hasVid = r.hasLoopMp4 || r.hasLoopWebm ? 'yes  ' : 'no   ';
    const hasFrames = r.hasFramePair ? 'yes   ' : 'no    ';
    const hasPoster = r.hasPoster ? 'yes' : 'no';
    console.log(`${padCode} | ${padTier} | ${padStatus} | ${hasVid} | ${hasFrames} | ${hasPoster}`);
  }
} else if (command === 'import') {
  const inputPath = args[1];
  const codeIdx = args.indexOf('--code');
  const code = codeIdx !== -1 ? args[codeIdx + 1] : undefined;
  if (!inputPath || !code) {
    console.error('Usage: pnpm media:import <input-file> --code <CODE>');
    process.exit(1);
  }
  const result = importExerciseMediaWithFfmpeg({
    inputPath,
    code: code.toUpperCase(),
    assetsRoot: resolveAssetsRoot(),
  });
  console.log(
    `Imported ${result.code} -> ${result.outDir} (${result.generatedFiles.join(', ')}) [tier=${result.tier}]`,
  );
} else {
  console.error(`Unknown media command: ${command}`);
  process.exit(1);
}
