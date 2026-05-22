import fs from 'node:fs';
import path from 'node:path';
import { db } from '../db';

db.exec(`
  CREATE TABLE IF NOT EXISTS _migrations (
    name TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );
`);

const migrationsDir = path.resolve('server/migrations');
const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();

const applied = new Set(
  db.prepare('SELECT name FROM _migrations').all().map((r: any) => r.name as string),
);

let count = 0;
for (const file of files) {
  if (applied.has(file)) continue;
  const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
  console.log(`Applying ${file}...`);
  db.transaction(() => {
    db.exec(sql);
    db.prepare('INSERT INTO _migrations (name, applied_at) VALUES (?, ?)').run(file, new Date().toISOString());
  })();
  count++;
}

console.log(`Migrations complete. Applied ${count} new file(s). Total tracked: ${files.length}.`);
