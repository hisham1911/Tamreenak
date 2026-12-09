import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const PATIENT_DIST = path.resolve('apps/patient/dist');
const CLINIC_DIST = path.resolve('apps/clinic/dist');
const MAX_PATIENT_INITIAL_JS_GZIP_BYTES = 200 * 1024;

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

if (!fs.existsSync(PATIENT_DIST) || !fs.existsSync(CLINIC_DIST)) {
  console.error('Both apps/patient/dist and apps/clinic/dist must be built before checking isolation.');
  process.exit(1);
}

// 1. Check apps/clinic/dist has NO PWA manifest or service worker
const clinicFiles = walkFiles(CLINIC_DIST).map((f) => path.basename(f));
for (const forbiddenClinicFile of ['manifest.webmanifest', 'sw.js', 'registerSW.js']) {
  if (clinicFiles.includes(forbiddenClinicFile)) {
    console.error(`Clinic build must NOT include PWA file: ${forbiddenClinicFile}`);
    process.exit(1);
  }
}

// 2. Check apps/patient/dist contains zero clinic endpoints/symbols
const patientFiles = walkFiles(PATIENT_DIST);
const forbiddenPatientMarkers = ['/api/clinic', 'ClinicShell', 'HttpClinicRepository', 'clinician/login'];
for (const file of patientFiles) {
  if (!file.endsWith('.js')) continue;
  const content = fs.readFileSync(file, 'utf8');
  for (const marker of forbiddenPatientMarkers) {
    if (content.includes(marker)) {
      console.error(`Patient bundle contamination: found "${marker}" in ${path.relative('.', file)}`);
      process.exit(1);
    }
  }
}

// 3. Measure initial JS loaded by apps/patient/dist/index.html (< 200 KB gzipped)
const patientHtmlPath = path.join(PATIENT_DIST, 'index.html');
const patientHtml = fs.readFileSync(patientHtmlPath, 'utf8');
const initialScripts = new Set();
const scriptRegex = /(?:src|href)="(\/assets\/[^"]+\.js)"/g;
let m;
while ((m = scriptRegex.exec(patientHtml)) !== null) {
  if (m[1]) initialScripts.add(m[1]);
}

let totalGzipBytes = 0;
for (const relUrl of initialScripts) {
  const full = path.join(PATIENT_DIST, relUrl.replace(/^\//, ''));
  if (fs.existsSync(full)) {
    const gz = zlib.gzipSync(fs.readFileSync(full), { level: 9 }).length;
    totalGzipBytes += gz;
  }
}

console.log(
  `Patient initial JS gzipped: ${(totalGzipBytes / 1024).toFixed(2)} KB (budget: ${(
    MAX_PATIENT_INITIAL_JS_GZIP_BYTES / 1024
  ).toFixed(0)} KB across ${initialScripts.size} initial chunk(s))`,
);

if (totalGzipBytes > MAX_PATIENT_INITIAL_JS_GZIP_BYTES) {
  console.error('Patient initial JS budget exceeded 200 KB gzipped!');
  process.exit(1);
}

console.log('check-bundle-isolation: PASS (patient isolated + under budget; clinic has no PWA/manifest).');
