// Refreshes the sha256 of every file already listed in files[]. Never adds files: list new ones by hand.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { listTemplates, readJson, sha256, TEMPLATES } from "./lib.mjs";

export function lockDir(dir) {
  const path = join(dir, "motion-package.json");
  const m = readJson(path);
  for (const f of m.files) f.sha256 = sha256(readFileSync(join(dir, f.path)));
  writeFileSync(path, JSON.stringify(m, null, 2) + "\n");
  return m.files.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const n of process.argv[2] ? [process.argv[2]] : listTemplates()) console.log(`${n}: ${lockDir(join(TEMPLATES, n))} files locked`);
}
