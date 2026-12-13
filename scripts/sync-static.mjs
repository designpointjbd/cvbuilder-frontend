#!/usr/bin/env node
/**
 * Sync Django's collected static files into the Worker's asset bundle.
 *
 * Source of truth:
 *   1. ../backend/staticfiles/  (preferred — output of `manage.py collectstatic`)
 *   2. ../backend/static/       (fallback before collectstatic)
 *
 * Everything is copied to ./public/static so the public URL stays /static/...
 */

import { cp, mkdir, readdir, rm, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const workerRoot = path.resolve(here, "..");
const workspaceRoot = path.resolve(workerRoot, "..");
const backendRoot = path.join(workspaceRoot, "backend");
const previousProjectRoot = path.resolve(workspaceRoot, "..");

const candidates = [
  path.join(backendRoot, "staticfiles"),
  path.join(backendRoot, "static"),
  path.join(previousProjectRoot, "staticfiles"),
  path.join(previousProjectRoot, "static"),
];

const destination = path.join(workerRoot, "public", "static");

async function hasFiles(dir) {
  if (!existsSync(dir)) return false;
  const entries = await readdir(dir);
  return entries.length > 0;
}

let source = null;
for (const candidate of candidates) {
  if (await hasFiles(candidate)) {
    source = candidate;
    break;
  }
}

if (!source) {
  if (await hasFiles(destination)) {
    console.log("Using the static assets bundled with this Worker.");
    process.exit(0);
  }
  console.error(
    "No static files found. Run `python manage.py collectstatic --noinput` first, or restore the bundled public/static assets.",
  );
  process.exit(1);
}

const sourceStat = await stat(source);
if (!sourceStat.isDirectory()) {
  console.error(`Static source is not a directory: ${source}`);
  process.exit(1);
}

await rm(destination, { recursive: true, force: true });
await mkdir(path.dirname(destination), { recursive: true });
await cp(source, destination, { recursive: true, dereference: true });

console.log(`Synced static assets`);
console.log(`  from: ${path.relative(workspaceRoot, source)}`);
console.log(`  to:   ${path.relative(workspaceRoot, destination)}`);
