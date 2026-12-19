// Copies the pinned GSAP build and Inter fonts into every template, refusing bytes we didn't test.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { listTemplates, ROOT, sha256, TEMPLATES, VENDORED } from "./lib.mjs";

let failed = false;
for (const v of VENDORED) {
  const src = join(ROOT, v.from);
  if (!existsSync(src)) {
    console.error(`missing ${v.from}: run npm ci first`);
    process.exit(1);
  }
  const got = sha256(readFileSync(src));
  if (got !== v.sha256) {
    console.error(`${v.from} has sha256 ${got}, expected ${v.sha256}`);
    failed = true;
  }
}
if (failed) process.exit(1);

for (const t of listTemplates()) {
  for (const v of VENDORED) {
    const dest = join(TEMPLATES, t, v.to);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(ROOT, v.from), dest);
  }
  console.log(`vendored ${VENDORED.length} files into ${t}`);
}
