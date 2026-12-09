import fs from 'node:fs';
import path from 'node:path';

// Banned legacy patterns constructed via char codes so this checker never matches itself.
const BANNED_TOKENS = [
  String.fromCharCode(65, 108, 105, 97, 97), // personal first name EN
  '\u0639\u0644\u064a\u0627\u0621', // personal first name AR
  String.fromCharCode(65, 108, 45, 77, 97, 110, 115, 111, 117, 114), // old patient surname EN
  '\u0627\u0644\u0645\u0646\u0635\u0648\u0631', // old patient surname AR
  String.fromCharCode(69, 108, 45, 83, 97, 121, 101, 100), // personal surname EN
  '\u0627\u0644\u0633\u064a\u062f', // personal surname AR
  String.fromCharCode(80, 104, 121, 115, 105, 111, 67, 97, 114, 101), // clinic brand EN
  '\u0641\u064a\u0632\u064a\u0648 \u0643\u064a\u0631', // clinic brand AR
  String.fromCharCode(84, 79, 68, 79, 95, 84, 72, 69, 82, 65, 80, 73, 83, 84, 95, 82, 69, 86, 73, 69, 87),
];

const EXTRA_WORD_PATTERNS = [
  /\bspecialist\b/i,
  /\u0623\u062e\u0635\u0627\u0626\u064a(?:\u0629)?/,
];

const IGNORE_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  '.vite',
  'coverage',
  'playwright-report',
  'test-results',
  'assets',
]);

const CHECK_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.json',
  '.md',
  '.sql',
  '.html',
  '.css',
]);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, out);
    } else if (CHECK_EXTENSIONS.has(path.extname(entry.name))) {
      out.push(fullPath);
    }
  }
  return out;
}

const root = process.cwd();
const files = walk(root);
const violations = [];

for (const file of files) {
  const rel = path.relative(root, file).replace(/\\/g, '/');
  if (rel === 'scripts/check-neutral-naming.mjs' || rel === 'pnpm-lock.yaml') continue;
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/);

  lines.forEach((line, idx) => {
    for (const token of BANNED_TOKENS) {
      if (line.includes(token)) {
        violations.push(`${rel}:${idx + 1} matched banned token`);
      }
    }
    for (const rx of EXTRA_WORD_PATTERNS) {
      if (rx.test(line)) {
        violations.push(`${rel}:${idx + 1} matched banned wording pattern`);
      }
    }
  });
}

if (violations.length > 0) {
  console.error('Neutral naming check failed:\n' + violations.join('\n'));
  process.exit(1);
}

console.log(`check-neutral-naming: scanned ${files.length} files, 0 violations.`);
