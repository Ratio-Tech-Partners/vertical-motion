import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const TEMPLATES = join(ROOT, "templates");
export const SAFE_ZONE = JSON.parse(readFileSync(join(ROOT, "tools/safe-zone.json"), "utf8"));

/** Files every template vendors, with the hash of the exact bytes we tested. */
export const VENDORED = [
  { from: "node_modules/gsap/dist/gsap.min.js", to: "assets/gsap.min.js", sha256: "92bb9a96476f983d212a2bc4f54c889039c1696dd4461d40a736860938570fbb", role: "library", license: "LicenseRef-GSAP-Standard" },
  { from: "node_modules/@fontsource/inter/files/inter-latin-500-normal.woff2", to: "assets/inter-500.woff2", sha256: "f3779f1efccc4bdcdf9c0a02ab95bf6bd092ed09c48c08cedc725889edd1d19f", role: "asset", license: "OFL-1.1" },
  { from: "node_modules/@fontsource/inter/files/inter-latin-800-normal.woff2", to: "assets/inter-800.woff2", sha256: "a7d0a50f15d389cad679238466bdb5fc9787aa0715719064ce25abaff042820d", role: "asset", license: "OFL-1.1" },
];

export const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

export function listTemplates() {
  if (!existsSync(TEMPLATES)) return [];
  return readdirSync(TEMPLATES).filter((n) => statSync(join(TEMPLATES, n)).isDirectory()).sort();
}

/** Tool caches HyperFrames writes next to a project. Never part of a package. */
export const IGNORED_DIRS = new Set([".hyperframes", "renders"]);

/** Every regular file under dir, as POSIX paths relative to dir, skipping tool caches. */
export function walk(dir, base = dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (IGNORED_DIRS.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p, base));
    else if (st.isFile()) out.push(relative(base, p).split(sep).join("/"));
  }
  return out.sort();
}

export const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));

/** Escape text for HTML element content. */
export const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Minimal validator for the inputs.schema.json subset we use. Returns a list of problems. */
export function validateInputs(schema, value) {
  const errs = [];
  if (!value || typeof value !== "object" || Array.isArray(value)) return ["preset must be an object"];
  for (const key of schema.required ?? []) if (!(key in value)) errs.push(`${key} is required`);
  for (const [key, v] of Object.entries(value)) {
    const def = schema.properties?.[key];
    if (!def) {
      if (schema.additionalProperties === false) errs.push(`${key} is not a slot`);
      continue;
    }
    if (typeof v !== "string") {
      errs.push(`${key} must be text`);
      continue;
    }
    if (def.maxLength !== undefined && [...v].length > def.maxLength) errs.push(`${key} is ${[...v].length} characters; limit ${def.maxLength}`);
    if (def.minLength !== undefined && [...v].length < def.minLength) errs.push(`${key} is too short`);
    if (def.pattern && !new RegExp(def.pattern).test(v)) errs.push(`${key} doesn't match ${def.pattern}`);
  }
  return errs;
}
