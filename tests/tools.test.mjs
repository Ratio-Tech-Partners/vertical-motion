import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { applyPreset } from "../tools/apply.mjs";
import { checkTemplate } from "../tools/check.mjs";
import { listTemplates, readJson, TEMPLATES, validateInputs } from "../tools/lib.mjs";
import { lockDir } from "../tools/lock.mjs";

const tmp = mkdtempSync(join(tmpdir(), "vm-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

const copy = (name) => {
  const d = join(tmp, `${name}-${Math.random().toString(36).slice(2, 8)}`);
  cpSync(join(TEMPLATES, name), d, { recursive: true });
  return d;
};
const edit = (dir, file, fn) => writeFileSync(join(dir, file), fn(readFileSync(join(dir, file), "utf8")));

test("every template passes the check", () => {
  const names = listTemplates();
  assert.ok(names.length >= 3);
  for (const n of names) assert.deepEqual(checkTemplate(join(TEMPLATES, n)), [], n);
});

test("every preset applies to a project that still passes the check", () => {
  for (const n of listTemplates()) {
    for (const p of ["presets"].flatMap(() => readJson(join(TEMPLATES, n, "motion-package.json")).files.filter((f) => f.role === "preset"))) {
      const out = join(tmp, `${n}-${p.path.replace(/\W/g, "_")}`);
      const preset = readJson(join(TEMPLATES, n, p.path));
      applyPreset(join(TEMPLATES, n), preset, out);
      assert.deepEqual(checkTemplate(out), [], `${n} + ${p.path}`);
      const html = readFileSync(join(out, "index.html"), "utf8");
      for (const [k, v] of Object.entries(preset)) {
        if (/^#/.test(v)) assert.match(html, new RegExp(`--${k}:\\s*${v}`), k);
        else assert.ok(html.includes(v.replace(/&/g, "&amp;")), `${k} written`);
      }
    }
  }
});

test("apply escapes HTML and refuses invalid presets or an existing destination", () => {
  const base = readJson(join(TEMPLATES, "hook-caption", "presets", "fitness.json"));
  const out = join(tmp, "escaped");
  applyPreset(join(TEMPLATES, "hook-caption"), { ...base, hook: '<img src=x onerror="1">' }, out);
  const html = readFileSync(join(out, "index.html"), "utf8");
  assert.ok(html.includes("&lt;img src=x onerror=&quot;1&quot;&gt;"));
  assert.ok(!html.includes('<img src=x'));
  assert.throws(() => applyPreset(join(TEMPLATES, "hook-caption"), base, out), /already exists/);
  assert.throws(() => applyPreset(join(TEMPLATES, "hook-caption"), { ...base, hook: "x".repeat(49) }, join(tmp, "long")), /limit 48/);
  assert.throws(() => applyPreset(join(TEMPLATES, "hook-caption"), { ...base, bg: "red" }, join(tmp, "colour")), /pattern|match/);
  assert.throws(() => applyPreset(join(TEMPLATES, "hook-caption"), { ...base, extra: "x" }, join(tmp, "extra")), /not a slot/);
});

test("the check catches each broken rule", () => {
  const cases = [
    ["hash mismatch", (d) => edit(d, "MOTION.md", (s) => s + "\nchanged\n"), /hash mismatch/],
    ["unlisted file", (d) => writeFileSync(join(d, "stray.txt"), "x"), /not in files/],
    ["wrong size", (d) => (edit(d, "index.html", (s) => s.replace('data-height="1920"', 'data-height="1080"')), lockDir(d)), /1080 × 1920/],
    ["remote asset", (d) => (edit(d, "index.html", (s) => s.replace('src="assets/gsap.min.js"', 'src="https://cdn.example/gsap.js"')), lockDir(d)), /remote URLs/],
    ["timeline not paused", (d) => (edit(d, "index.html", (s) => s.replace("{ paused: true }", "{}")), lockDir(d)), /paused/],
    ["small text", (d) => (edit(d, "index.html", (s) => s.replace("font-size: 40px", "font-size: 28px")), lockDir(d)), /below the 40px/],
    ["safe zone changed", (d) => (edit(d, "index.html", (s) => s.replace("bottom: 500px", "bottom: 200px")), lockDir(d)), /\.safe must set bottom/],
    ["slot outside safe", (d) => (edit(d, "index.html", (s) => s.replace('<div class="blob a"></div>', '<div class="blob a" data-slot="hook"></div>')), lockDir(d)), /outside \.safe/],
    ["slot missing from schema", (d) => (edit(d, "index.html", (s) => s.replace('data-slot="handle"', 'data-slot="handel"')), lockDir(d)), /handel is not in the schema/],
    ["bad preset", (d) => (edit(d, "presets/fitness.json", (s) => s.replace('"@movewell"', '"' + "x".repeat(30) + '"')), lockDir(d)), /limit 24/],
    ["no design link", (d) => (edit(d, "MOTION.md", (s) => s.replace("[DESIGN.md](DESIGN.md)", "DESIGN.md")), lockDir(d)), /## Design/],
    ["bad spec version", (d) => edit(d, "motion-package.json", (s) => s.replace('"specVersion": "0.2"', '"specVersion": "0.3"')), /specVersion/],
  ];
  for (const [name, breakIt, expected] of cases) {
    const d = copy("hook-caption");
    breakIt(d);
    const errs = checkTemplate(d);
    assert.ok(errs.some((e) => expected.test(e)), `${name}: got ${JSON.stringify(errs)}`);
  }
});

test("validateInputs counts characters, not UTF-16 units", () => {
  const schema = { properties: { a: { type: "string", maxLength: 3 } } };
  assert.deepEqual(validateInputs(schema, { a: "🙂🙂🙂" }), []);
  assert.equal(validateInputs(schema, { a: "🙂🙂🙂🙂" }).length, 1);
});
