import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDevApiServer } from './app.ts';
import { openDatabase } from './db.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..');
const dbPath = process.env.DEV_API_DB_PATH || path.join(here, '..', 'data', 'dev.sqlite');
const assetsRoot = path.join(repoRoot, 'assets', 'exercises');
const port = Number(process.env.DEV_API_PORT || 5175);

const db = openDatabase(dbPath);
const server = createDevApiServer(db, assetsRoot);

server.listen(port, () => {
  console.log(`[dev-api] Tamreenak SQLite API listening on http://localhost:${port}`);
});
