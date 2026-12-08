import console from 'node:console';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const INDEX_HTML_PATH = path.join(DIST_DIR, 'index.html');
const MANIFEST_PATH = path.join(DIST_DIR, '.vite', 'manifest.json');
const MAX_GZIP_BYTES = 200 * 1024; // 200 KB strict initial patient JS budget

const FORBIDDEN_PATTERNS = [
  /therapist/i,
  /poseeditor/i,
  /pose-editor/i,
  /contactsheet/i,
  /contact-sheet/i,
  /qrcode/i,
  /vendor-qr/i,
  /vendor-supabase/i,
];

function fail(message) {
  console.error(`\n[bundle-budget] FAILED: ${message}`);
  process.exit(1);
}

if (!fs.existsSync(INDEX_HTML_PATH)) {
  fail(`Missing ${INDEX_HTML_PATH}. Run vite build first.`);
}
if (!fs.existsSync(MANIFEST_PATH)) {
  fail(`Missing ${MANIFEST_PATH}. Ensure build.manifest: true in vite.config.ts.`);
}

const indexHtml = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

// Collect script module and modulepreload hrefs from dist/index.html
const htmlAssets = new Set();
const scriptRegex = /<script\b[^>]*type=["']module["'][^>]*src=["']([^"']+)["'][^>]*>/gi;
const preloadRegex = /<link\b[^>]*rel=["']modulepreload["'][^>]*href=["']([^"']+)["'][^>]*>/gi;

for (const match of indexHtml.matchAll(scriptRegex)) {
  if (match[1]) htmlAssets.add(match[1].replace(/^\//, ''));
}
for (const match of indexHtml.matchAll(preloadRegex)) {
  if (match[1]) htmlAssets.add(match[1].replace(/^\//, ''));
}

if (htmlAssets.size === 0) {
  fail('No <script type="module"> entries found in dist/index.html');
}

// Build reverse index from manifest file -> manifest entry
const fileToEntryKey = new Map();
for (const [key, entry] of Object.entries(manifest)) {
  if (entry && typeof entry.file === 'string') {
    fileToEntryKey.set(entry.file, key);
  }
}

// Walk static imports graph starting from HTML-referenced JS chunks
const initialFiles = new Set();
const visitedKeys = new Set();
const queue = [];

for (const asset of htmlAssets) {
  if (asset.endsWith('.js') || asset.endsWith('.mjs')) {
    initialFiles.add(asset);
    const key = fileToEntryKey.get(asset);
    if (key) queue.push(key);
  }
}

while (queue.length > 0) {
  const key = queue.shift();
  if (!key || visitedKeys.has(key)) continue;
  visitedKeys.add(key);

  const entry = manifest[key];
  if (!entry) continue;
  if (typeof entry.file === 'string' && entry.file.endsWith('.js')) {
    initialFiles.add(entry.file);
  }
  if (Array.isArray(entry.imports)) {
    for (const impKey of entry.imports) {
      queue.push(impKey);
    }
  }
}

// Verify forbidden lazy-only chunks are excluded from initial patient graph
for (const file of initialFiles) {
  const key = fileToEntryKey.get(file) ?? '';
  const entry = manifest[key];
  const name = entry?.name ?? '';
  const src = entry?.src ?? '';
  const haystack = `${file} ${key} ${name} ${src}`;

  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(haystack)) {
      fail(
        `Forbidden chunk "${file}" (manifest key: "${key}") matched ${pattern} in initial patient bundle!`,
      );
    }
  }
}

// Measure raw and gzipped sizes
let totalRawBytes = 0;
let totalGzipBytes = 0;
const rows = [];

for (const file of Array.from(initialFiles).sort()) {
  const absPath = path.join(DIST_DIR, file);
  if (!fs.existsSync(absPath)) {
    fail(`Referenced initial chunk not found on disk: ${absPath}`);
  }
  const buf = fs.readFileSync(absPath);
  const gz = zlib.gzipSync(buf, { level: 9 }).length;
  totalRawBytes += buf.length;
  totalGzipBytes += gz;
  rows.push({
    file,
    rawKb: (buf.length / 1024).toFixed(2),
    gzipKb: (gz / 1024).toFixed(2),
  });
}

console.log('\n[bundle-budget] Initial patient JS chunks:');
for (const row of rows) {
  console.log(`  - ${row.file}: ${row.rawKb} KB raw | ${row.gzipKb} KB gzipped`);
}
console.log(
  `[bundle-budget] Total initial patient JS: ${(totalRawBytes / 1024).toFixed(2)} KB raw | ${(totalGzipBytes / 1024).toFixed(2)} KB gzipped (limit: ${(MAX_GZIP_BYTES / 1024).toFixed(0)} KB gzipped)`,
);

if (totalGzipBytes >= MAX_GZIP_BYTES) {
  fail(
    `Initial patient JS (${(totalGzipBytes / 1024).toFixed(2)} KB gzipped) exceeds 200 KB gzipped budget!`,
  );
}

console.log('[bundle-budget] OK — Patient initial JS budget & chunk isolation verified.');
