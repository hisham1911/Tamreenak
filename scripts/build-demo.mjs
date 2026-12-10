import { spawnSync } from 'node:child_process';
import { cp, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';

function run(args, env = {}) {
  const result = spawnSync('pnpm', args, {
    cwd: root,
    stdio: 'inherit',
    shell: isWindows,
    env: { ...process.env, ...env },
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

// 1. Patient app at the site root.
run(['--filter', '@tamreenak/patient', 'build']);

// 2. Clinic dashboard under /clinic.
run(['--filter', '@tamreenak/clinic', 'build'], { VITE_CLINIC_BASE: '/clinic/' });

// 3. Ship the clinic build inside the patient output so one Vercel project
//    serves both apps.
const source = path.join(root, 'apps', 'clinic', 'dist');
const target = path.join(root, 'apps', 'patient', 'dist', 'clinic');
await rm(target, { recursive: true, force: true });
await cp(source, target, { recursive: true });

console.log(`Copied clinic build to ${path.relative(root, target)}`);
