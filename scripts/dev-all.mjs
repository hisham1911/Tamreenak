import { spawn, spawnSync } from 'node:child_process';
import process from 'node:process';

const services = [
  { name: 'dev-api', args: ['--filter', '@tamreenak/dev-api', 'dev'] },
  { name: 'patient', args: ['--filter', '@tamreenak/patient', 'dev'] },
  { name: 'clinic', args: ['--filter', '@tamreenak/clinic', 'dev'] },
];

// Reuse the pnpm entry point that launched this script, but start it as a plain
// Node process. `shell: true` on Windows breaks Ctrl+C forwarding and leaves the
// real dev servers alive as orphans after this script exits.
const pnpmEntry = process.env.npm_execpath;
const useNodeEntry = Boolean(pnpmEntry);
const command = useNodeEntry ? process.execPath : 'pnpm';
const toCommandArgs = (args) => (useNodeEntry ? [pnpmEntry, ...args] : args);

const children = [];
let shuttingDown = false;

function killTree(child) {
  if (child.pid === undefined || child.exitCode !== null) return;
  if (process.platform === 'win32') {
    // pnpm -> node -> vite: child.kill() only stops pnpm on Windows.
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    return;
  }
  child.kill('SIGTERM');
}

function shutdown(exitCode) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) killTree(child);
  process.exit(exitCode);
}

for (const { name, args } of services) {
  const child = spawn(command, toCommandArgs(args), { stdio: 'inherit' });
  children.push(child);
  child.on('error', (error) => {
    console.error(`[${name}] failed to start: ${error.message}`);
    shutdown(1);
  });
  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    const reason = signal ? `signal ${signal}` : `code ${code ?? 1}`;
    console.error(`[${name}] exited with ${reason}; stopping the other services.`);
    shutdown(code ?? 1);
  });
}

process.on('SIGINT', () => shutdown(130));
process.on('SIGTERM', () => shutdown(143));
