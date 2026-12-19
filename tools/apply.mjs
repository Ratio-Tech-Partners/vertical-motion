// Materializes a template with a preset: node tools/apply.mjs <template> <preset.json> <out-dir>
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { basename } from "node:path";
import { escapeHtml, IGNORED_DIRS, readJson, TEMPLATES, validateInputs } from "./lib.mjs";
import { lockDir } from "./lock.mjs";

/** Returns the template's index.html with the preset written in. Throws on an invalid preset. */
export function renderHtml(templateDir, preset) {
  const m = readJson(join(templateDir, "motion-package.json"));
  const schema = readJson(join(templateDir, m.inputs));
  const errs = validateInputs(schema, preset);
  if (errs.length) throw new Error(`preset is invalid:\n  - ${errs.join("\n  - ")}`);
  let html = readFileSync(join(templateDir, "index.html"), "utf8");
  for (const [key, value] of Object.entries(preset)) {
    const def = schema.properties[key];
    if (def["x-kind"] === "color") {
      html = html.replace(new RegExp(`(--${key}:\\s*)#[0-9a-fA-F]{3,8}`), `$1${value}`);
    } else {
      const re = new RegExp(`(<([a-z0-9]+)[^>]*data-slot="${key}"[^>]*>)([\\s\\S]*?)(</\\2>)`);
      if (!re.test(html)) throw new Error(`slot ${key} not found in index.html`);
      html = html.replace(re, (_m, open, _tag, _old, close) => `${open}${escapeHtml(value)}${close}`);
    }
  }
  return html;
}

export function applyPreset(templateDir, preset, outDir) {
  const html = renderHtml(templateDir, preset);
  if (existsSync(outDir)) throw new Error(`${outDir} already exists`);
  if (resolve(outDir).startsWith(resolve(templateDir) + "/")) throw new Error("output must be outside the template");
  cpSync(templateDir, outDir, { recursive: true, errorOnExist: true, filter: (src) => !IGNORED_DIRS.has(basename(src)) });
  writeFileSync(join(outDir, "index.html"), html);
  lockDir(outDir);
  return outDir;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [name, presetPath, out] = process.argv.slice(2);
  if (!name || !presetPath || !out) {
    console.error("usage: node tools/apply.mjs <template> <preset.json> <out-dir>");
    process.exit(1);
  }
  const dir = existsSync(join(TEMPLATES, name)) ? join(TEMPLATES, name) : resolve(name);
  try {
    console.log(`wrote ${applyPreset(dir, readJson(presetPath), out)}`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
