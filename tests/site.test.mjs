import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { createSite } from "../site/server.mjs";
import { checkTemplate } from "../tools/check.mjs";

let server, base;
const tmp = mkdtempSync(join(tmpdir(), "vm-site-"));
before(async () => {
  server = createSite({ PUBLIC_ORIGIN: "https://vm.example", DASHBOARD_PIN: "888", SESSION_SECRET: "z".repeat(40), TRUST_PROXY: "1" });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
  server.close();
  rmSync(tmp, { recursive: true, force: true });
});
const post = (path, fields, headers = {}) =>
  fetch(base + path, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", ...headers }, body: new URLSearchParams(fields) });

test("landing page: share tags, icons, live previews of every template", async () => {
  const html = await (await fetch(base + "/")).text();
  for (const t of ['og:image" content="https://vm.example/og.png"', "summary_large_image", 'href="/favicon.svg"', 'rel="manifest"', "Coming soon"]) assert.ok(html.includes(t), t);
  for (const n of ["hook-caption", "top-three", "before-after"]) assert.ok(html.includes(`/preview/${n}/`), n);
  const pv = await fetch(base + "/preview/hook-caption/");
  const page = await pv.text();
  assert.match(page, /<base href="\/preview\/hook-caption\/">/);
  assert.match(page, /\/player\.js/);
  assert.match(pv.headers.get("content-security-policy"), /frame-ancestors 'self'/);
  const gsap = await fetch(base + "/preview/hook-caption/assets/gsap.min.js");
  assert.equal(gsap.status, 200);
  assert.equal((await fetch(base + "/preview/hook-caption/assets/..%2fMOTION.md")).status, 404);
  assert.equal((await fetch(base + "/preview/nope/")).status, 404);
});

test("Studio: PIN gate, preview with escaped text, download a valid project", async () => {
  assert.match(await (await fetch(base + "/dashboard")).text(), /Enter the PIN/);
  for (let i = 0; i < 5; i++) assert.equal((await post("/unlock", { pin: "123" }, { "x-forwarded-for": "5.5.5.5" })).status, 401);
  assert.equal((await post("/unlock", { pin: "888" }, { "x-forwarded-for": "5.5.5.5" })).status, 429);
  const ok = await post("/unlock", { pin: "888" }, { "x-forwarded-for": "6.6.6.6" });
  const cookie = ok.headers.get("set-cookie").split(";")[0];
  assert.match(await (await fetch(base + "/dashboard?t=top-three&preset=books", { headers: { cookie } })).text(), /Deep Work/);

  const fields = { template: "hook-caption", hook: "<b>Hi</b> & welcome", beat1: "One", beat2: "Two", beat3: "Three", cta: "Follow", handle: "@me", bg: "#101010", fg: "#ffffff", accent: "#ff0000" };
  const page = await (await post("/dashboard/preview", fields, { cookie })).text();
  const id = /\/studio\/([a-f0-9]{32})\//.exec(page)?.[1];
  assert.ok(id, "preview link");
  const pv = await (await fetch(`${base}/studio/${id}/`, { headers: { cookie } })).text();
  assert.ok(pv.includes("&lt;b&gt;Hi&lt;/b&gt; &amp; welcome"));
  assert.match(pv, /--accent: #ff0000/);
  assert.equal((await fetch(`${base}/studio/${id}/`)).status, 200, "unlock page, not the preview");
  assert.doesNotMatch(await (await fetch(`${base}/studio/${id}/`)).text(), /welcome/);

  const tooLong = await post("/dashboard/preview", { ...fields, hook: "x".repeat(49) }, { cookie });
  assert.equal(tooLong.status, 400);
  assert.match(await tooLong.text(), /limit 48/);

  const dl = await post("/dashboard/download", fields, { cookie });
  assert.equal(dl.headers.get("content-type"), "application/zip");
  const zipPath = join(tmp, "p.zip");
  writeFileSync(zipPath, Buffer.from(await dl.arrayBuffer()));
  execFileSync("unzip", ["-q", "-t", zipPath]);
  execFileSync("unzip", ["-q", zipPath, "-d", tmp]);
  assert.deepEqual(checkTemplate(join(tmp, "hook-caption-custom")), [], "downloaded project passes the checker");
  assert.equal((await post("/dashboard/download", fields, { cookie, origin: "https://evil.example" })).status, 403);
});
