// Checks templates against SPEC.md §4: Motion Package 0.2 manifest, inventory hashes, composition rules, presets.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { listTemplates, readJson, SAFE_ZONE, sha256, TEMPLATES, validateInputs, walk } from "./lib.mjs";

const ROLES = new Set(["motion", "design", "skill", "inputs", "reference", "source", "asset", "material", "script", "preset", "preview", "evidence", "license", "documentation", "library"]);
const SEMVER = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PORTABLE = /^(?!\/)(?!.*\/\/)(?!.*(^|\/)\.\.?(\/|$))[A-Za-z0-9._\-/]+$/;

export function checkTemplate(dir) {
  const errs = [];
  const err = (m) => errs.push(m);
  const mpath = join(dir, "motion-package.json");
  if (!existsSync(mpath)) return ["motion-package.json is missing"];
  let m;
  try {
    m = readJson(mpath);
  } catch (e) {
    return [`motion-package.json: ${e.message}`];
  }

  // --- manifest (Motion Package spec 0.2) ---
  if (m.specVersion !== "0.2") err('specVersion must be "0.2"');
  if (typeof m.name !== "string" || !KEBAB.test(m.name) || m.name.length > 64) err("name must be kebab-case, at most 64 characters");
  if (typeof m.version !== "string" || !SEMVER.test(m.version)) err("version must be exact MAJOR.MINOR.PATCH");
  if (typeof m.description !== "string" || !m.description.trim() || m.description.length > 1024) err("description is required (≤ 1024)");
  for (const k of ["license", "licenseFile", "motion"]) if (typeof m[k] !== "string" || !m[k]) err(`${k} is required`);
  if (!m.design || typeof m.design.path !== "string" || !["design-md", "markdown"].includes(m.design.format)) err("design must be {path, format: design-md|markdown}");
  if (m.design?.format === "design-md" && !m.design.specVersion) err("design.specVersion is required for design-md");
  if (!Array.isArray(m.files) || !m.files.length) err("files must list the inventory");

  const listed = new Map();
  for (const f of m.files ?? []) {
    if (typeof f.path !== "string" || !PORTABLE.test(f.path)) err(`non-portable path ${JSON.stringify(f.path)}`);
    if (f.path === "motion-package.json") err("the manifest must not list itself");
    if (!ROLES.has(f.role)) err(`${f.path}: unknown role ${f.role}`);
    if (!/^[0-9a-f]{64}$/.test(f.sha256 ?? "")) err(`${f.path}: sha256 must be 64 hex characters`);
    const lower = String(f.path).normalize("NFC").toLowerCase();
    if ([...listed.keys()].some((p) => p.normalize("NFC").toLowerCase() === lower)) err(`${f.path}: duplicate path`);
    listed.set(f.path, f);
    const p = join(dir, f.path);
    if (!existsSync(p)) err(`${f.path} is listed but missing`);
    else if (sha256(readFileSync(p)) !== f.sha256) err(`${f.path}: hash mismatch (run node tools/lock.mjs)`);
  }
  for (const p of walk(dir)) if (p !== "motion-package.json" && !listed.has(p)) err(`${p} exists but is not in files[]`);
  const roleOf = (p) => listed.get(p)?.role;
  if (roleOf(m.motion) !== "motion") err("the motion entry must have role motion");
  if (m.design && roleOf(m.design.path) !== "design") err("the design entry must have role design");
  if (roleOf(m.licenseFile) !== "license") err("the license file must have role license");
  if (m.inputs && roleOf(m.inputs) !== "inputs") err("the inputs entry must have role inputs");

  // --- MOTION.md links DESIGN.md under ## Design ---
  const motion = existsSync(join(dir, m.motion ?? "")) ? readFileSync(join(dir, m.motion), "utf8") : "";
  const design = motion.split(/^## /m).find((s) => s.startsWith("Design"));
  if (!design || !design.includes(`](${m.design?.path})`)) err("MOTION.md needs a ## Design section linking the design file");

  // --- composition ---
  const html = existsSync(join(dir, "index.html")) ? readFileSync(join(dir, "index.html"), "utf8") : "";
  if (!html) return [...errs, "index.html is missing"];
  const root = /<[a-z]+[^>]*\bid="main"[^>]*>/i.exec(html)?.[0] ?? "";
  const attr = (n) => new RegExp(`\\b${n}="([^"]*)"`).exec(root)?.[1];
  if (attr("data-composition-id") !== "main") err('root #main needs data-composition-id="main"');
  if (attr("data-start") !== "0") err('root needs data-start="0"');
  if (attr("data-width") !== String(SAFE_ZONE.canvas.width) || attr("data-height") !== String(SAFE_ZONE.canvas.height)) err("root must be 1080 × 1920");
  if (attr("data-fps") !== "30") err('root needs data-fps="30"');
  const dur = Number(attr("data-duration"));
  if (!(dur >= 6 && dur <= 30)) err("data-duration must be 6–30 seconds");
  if (!/gsap\.timeline\(\s*\{\s*paused:\s*true\s*\}\s*\)/.test(html)) err("timeline must be created with { paused: true }");
  if (!/window\.__timelines\s*=\s*\{\s*main:/.test(html) && !/window\.__timelines\[["']main["']\]\s*=/.test(html)) err("timeline must be registered as window.__timelines.main");
  if (/(?:src|href)\s*=\s*["']https?:/i.test(html) || /url\(\s*["']?https?:/i.test(html)) err("remote URLs are not allowed: vendor assets locally");
  for (const fm of html.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) if (Number(fm[1]) < SAFE_ZONE.minFontPx) err(`font-size ${fm[1]}px is below the ${SAFE_ZONE.minFontPx}px floor`);

  // Safe zone: the .safe box must use the shared insets, and every slot must sit inside it.
  const { left, right, top, bottom } = SAFE_ZONE.inset;
  const safeCss = /\.safe\s*\{([^}]*)\}/.exec(html)?.[1] ?? "";
  for (const [k, v] of Object.entries({ left, right, top, bottom })) {
    if (!new RegExp(`(^|;|\\s)${k}:\\s*${v}px`).test(safeCss)) err(`.safe must set ${k}: ${v}px`);
  }
  const safeStart = html.search(/<div[^>]*class="[^"]*\bsafe\b[^"]*"/);
  const slots = [...html.matchAll(/data-slot="([a-zA-Z0-9]+)"/g)];
  for (const s of slots) if (safeStart < 0 || s.index < safeStart) err(`slot ${s[1]} is outside .safe`);

  // Slots and colours match the inputs schema.
  const schema = m.inputs && existsSync(join(dir, m.inputs)) ? readJson(join(dir, m.inputs)) : null;
  if (!schema) err("inputs.schema.json is required");
  else {
    const textSlots = new Set(slots.map((s) => s[1]));
    const colorKeys = Object.keys(schema.properties ?? {}).filter((k) => schema.properties[k]["x-kind"] === "color");
    for (const s of textSlots) if (!schema.properties?.[s]) err(`slot ${s} is not in the schema`);
    for (const [k, def] of Object.entries(schema.properties ?? {})) {
      if (def["x-kind"] === "color") {
        if (!new RegExp(`--${k}:`).test(html)) err(`colour ${k} is not a CSS variable on #main`);
      } else if (!textSlots.has(k)) err(`schema property ${k} has no data-slot in index.html`);
      if (def["x-kind"] !== "color" && typeof def.maxLength !== "number") err(`${k} needs maxLength`);
    }
    if (!colorKeys.length) err("schema must declare colour tokens (x-kind: color)");
    const presets = existsSync(join(dir, "presets")) ? readdirSync(join(dir, "presets")).filter((f) => f.endsWith(".json")) : [];
    if (presets.length < 2) err("at least two presets are required");
    for (const p of presets) for (const e of validateInputs(schema, readJson(join(dir, "presets", p)))) err(`presets/${p}: ${e}`);
  }
  return errs;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const names = process.argv[2] ? [process.argv[2]] : listTemplates();
  let bad = 0;
  for (const n of names) {
    const errs = checkTemplate(join(TEMPLATES, n));
    if (errs.length) {
      bad++;
      console.error(`✖ ${n}\n  - ${errs.join("\n  - ")}`);
    } else console.log(`✔ ${n}`);
  }
  process.exit(bad ? 1 : 0);
}
