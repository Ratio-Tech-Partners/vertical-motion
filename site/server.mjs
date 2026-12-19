// Landing page with live template previews (public) and the Studio dashboard (behind a PIN).
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderHtml } from "../tools/apply.mjs";
import { listTemplates, readJson, sha256, TEMPLATES, walk } from "../tools/lib.mjs";
import { createPinGate, clientIp, readForm, sameOrigin } from "./pin-gate.mjs";
import { zip } from "./zip.mjs";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const PUBLIC = join(HERE, "public");
const PKG = JSON.parse(readFileSync(join(HERE, "../package.json"), "utf8"));
const REPO = "https://github.com/Ratio-Tech-Partners/vertical-motion";
const TYPES = { ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".js": "text/javascript; charset=utf-8", ".woff2": "font/woff2", ".html": "text/html; charset=utf-8", ".json": "application/json", ".md": "text/markdown; charset=utf-8" };
const STATIC = ["style.css", "player.js", "favicon.svg", "favicon.ico", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "og.png", "site.webmanifest"];

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function loadTemplates() {
  const out = new Map();
  for (const name of listTemplates()) {
    const dir = join(TEMPLATES, name);
    const m = readJson(join(dir, "motion-package.json"));
    const schema = readJson(join(dir, m.inputs));
    const html = readFileSync(join(dir, "index.html"), "utf8");
    const duration = Number(/data-duration="([\d.]+)"/.exec(html)?.[1] ?? 0);
    const presets = readdirSync(join(dir, "presets")).filter((f) => f.endsWith(".json")).sort();
    const assets = new Map(readdirSync(join(dir, "assets")).map((f) => [f, readFileSync(join(dir, "assets", f))]));
    out.set(name, { name, dir, manifest: m, schema, duration, presets, assets, defaults: readJson(join(dir, "presets", presets[0])) });
  }
  return out;
}

export function createSite(env = process.env) {
  const origin = (env.PUBLIC_ORIGIN || "http://localhost:8080").replace(/\/+$/, "");
  const secure = origin.startsWith("https://");
  const gate = createPinGate({ pin: env.DASHBOARD_PIN, secret: env.SESSION_SECRET, secure, cookieName: "vm_dash" });
  const trustProxy = env.TRUST_PROXY !== "0";
  const templates = loadTemplates();
  const previews = new Map(); // id -> { html, at }
  const files = new Map();
  for (const f of STATIC) {
    try {
      files.set(`/${f}`, readFileSync(join(PUBLIC, f)));
    } catch {}
  }

  const PAGE_CSP = "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'none'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
  const PREVIEW_CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; frame-ancestors 'self'; base-uri 'self'; form-action 'none'";
  const send = (res, status, body, type = "text/html; charset=utf-8", extra = {}) => {
    res.writeHead(status, { "content-type": type, "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "content-security-policy": PAGE_CSP, ...(secure ? { "strict-transport-security": "max-age=31536000" } : {}), ...extra });
    res.end(body);
  };

  const head = ({ title, description, path = "/", index = true }) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">${index ? "" : '<meta name="robots" content="noindex,nofollow">'}
<link rel="canonical" href="${origin}${path}">
<meta property="og:type" content="website"><meta property="og:site_name" content="vertical-motion">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${origin}${path}"><meta property="og:image" content="${origin}/og.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="vertical-motion: editable 9:16 motion templates">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${origin}/og.png">
<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest"><meta name="theme-color" content="#12101a"><link rel="stylesheet" href="/style.css"></head><body>`;
  const nav = (active) => `<header class="nav"><a class="brand" href="/"><img src="/favicon.svg" alt="" width="28" height="28">vertical-motion</a>
<nav><a href="/#templates">Templates</a><a href="/#use">Use it</a><a href="${REPO}">GitHub</a><a class="${active ? "on" : ""}" href="/dashboard">Studio</a></nav></header>`;
  const foot = `<footer><p>Apache-2.0 · <a href="${REPO}">${REPO.replace("https://", "")}</a> · v${PKG.version}</p><p class="muted">GSAP under its standard no-charge licence; Inter under the SIL OFL 1.1. Not affiliated with Anthropic, OpenMotion or HeyGen.</p></footer></body></html>`;

  const phone = (src, label) => `<figure class="phone"><div class="screen"><iframe src="${esc(src)}" title="${esc(label)}" loading="lazy" scrolling="no" tabindex="-1"></iframe></div><figcaption>${esc(label)}</figcaption></figure>`;

  function landing() {
    const list = [...templates.values()];
    const desc = "Editable 9:16 motion templates for Reels, TikTok and Shorts, in OpenMotion's own format. Text stays clear of the platform buttons; every template is rendered in CI.";
    return `${head({ title: "vertical-motion: editable 9:16 motion templates", description: desc })}${nav()}
<main><section class="hero split"><div><p class="eyebrow">Open source · Apache-2.0 · OpenMotion format</p>
<h1>Motion templates made for <em>the vertical feed.</em></h1>
<p class="lede">OpenMotion has hundreds of templates, nearly all landscape. vertical-motion is the vertical shelf: editable 9:16 projects for Reels, TikTok and Shorts, with every word kept clear of the platform buttons.</p>
<p class="cta"><a class="btn" href="${REPO}">View on GitHub</a><a class="btn ghost" href="#use">Use a template</a></p>
<ul class="facts"><li><b>${list.length}</b> templates</li><li><b>1080×1920</b> at 30 fps</li><li><b>0</b> network requests to render</li></ul></div>
${phone(`/preview/${list[0]?.name}/`, list[0]?.name ?? "")}</section>

<section id="templates"><h2>The templates, playing live</h2><p class="muted">These are the real compositions running in your browser, not recordings.</p><div class="phones">
${list.map((t) => `<div class="tcard">${phone(`/preview/${t.name}/`, `${t.name} · ${t.duration} s`)}<p>${esc(t.manifest.description)}</p></div>`).join("")}
</div></section>

<section><h2>What every template guarantees</h2><div class="grid">
<article class="card"><span class="n">1</span><h3>Platform-safe</h3><p>All text inside an 840 × 1190 box at (72, 230), clear of TikTok, Reels and Shorts overlays.</p></article>
<article class="card"><span class="n">2</span><h3>Readable</h3><p>Nothing smaller than 40 px, and the opening text is on the first frame, because that frame is the cover.</p></article>
<article class="card"><span class="n">3</span><h3>Editable</h3><p>Named text slots with length limits and colour tokens, so an agent or a person knows exactly what may change.</p></article>
<article class="card"><span class="n">4</span><h3>Proven</h3><p>CI lints every template with HyperFrames and renders every preset to a 1080 × 1920 MP4.</p></article>
</div></section>

<section id="use"><h2>Use a template</h2>
<pre><code>git clone ${REPO} && cd vertical-motion
npm ci
cp templates/hook-caption/presets/fitness.json my.json   # edit the text and colours
node tools/apply.mjs hook-caption my.json out/my-video    # checks every limit
npx hyperframes render out/my-video -o my-video.mp4</code></pre>
<div class="install"><div><h3>With a coding agent</h3><p>Point Claude Code, Codex, OpenCode or OpenMotion at a template folder. <code>MOTION.md</code> says what to keep; <code>inputs.schema.json</code> says what may change.</p></div>
<div><h3>Coming soon</h3><p><span class="pill">Coming soon</span> An npm package, 20 templates, and a Pro pack with brand-kit setup.</p></div></div></section>
</main>${foot}`;
  }

  function unlockPage(message = "") {
    return `${head({ title: "Unlock Studio · vertical-motion", description: "Enter the PIN to open the Studio.", path: "/dashboard", index: false })}${nav(true)}
<main class="unlock"><form method="post" action="/unlock" class="panel stack"><h1>Studio</h1><p class="muted">Enter the PIN to continue.</p>
<label>PIN<input name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" required autofocus></label>
<button class="btn">Unlock</button>${message ? `<p class="result bad" role="status">${esc(message)}</p>` : ""}</form></main>${foot}`;
  }

  function fieldsFor(t, values) {
    return Object.entries(t.schema.properties).map(([k, def]) => {
      const v = values[k] ?? t.defaults[k] ?? "";
      if (def["x-kind"] === "color") return `<label class="color">${esc(k)}<input type="color" name="${esc(k)}" value="${esc(v)}"></label>`;
      return `<label>${esc(k)} <span class="muted small">${[...String(v)].length}/${def.maxLength}</span><input name="${esc(k)}" value="${esc(v)}" maxlength="${def.maxLength}" ${t.schema.required?.includes(k) ? "required" : ""}><span class="muted small">${esc(def.description ?? "")}</span></label>`;
    }).join("");
  }

  function studio({ name, values = {}, previewId, error } = {}) {
    const t = templates.get(name) ?? [...templates.values()][0];
    const hidden = Object.entries(values).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join("");
    return `${head({ title: "Studio · vertical-motion", description: "Fill a template and download the project.", path: "/dashboard", index: false })}${nav(true)}<main class="dash">
<div class="dash-head"><h1>Studio</h1><form method="post" action="/logout"><button class="btn ghost small">Lock</button></form></div>
<nav class="tabs">${[...templates.keys()].map((n) => `<a class="${n === t.name ? "on" : ""}" href="/dashboard?t=${esc(n)}">${esc(n)}</a>`).join("")}</nav>
<div class="studio"><section class="panel"><h2>${esc(t.name)} <span class="muted small">${t.duration} s</span></h2><p class="muted">${esc(t.manifest.description)}</p>
<form method="post" action="/dashboard/preview" class="stack"><input type="hidden" name="template" value="${esc(t.name)}">${fieldsFor(t, values)}
<p class="small muted">Presets: ${t.presets.map((p) => `<a href="/dashboard?t=${esc(t.name)}&amp;preset=${esc(p.replace(/\.json$/, ""))}">${esc(p.replace(/\.json$/, ""))}</a>`).join(" · ")}</p>
<button class="btn">Preview</button></form>
${error ? `<p class="result bad">${esc(error)}</p>` : ""}</section>
<section class="panel center">${phone(previewId ? `/studio/${previewId}/` : `/preview/${t.name}/`, previewId ? "Your version" : "Template default")}
${previewId ? `<form method="post" action="/dashboard/download" class="stack"><input type="hidden" name="template" value="${esc(t.name)}">${hidden}<button class="btn">Download project (.zip)</button></form><p class="muted small">An editable Motion Package. Render it with <code>npx hyperframes render</code>.</p>` : '<p class="muted small">Edit the text and colours, then Preview.</p>'}
</section></div></main>${foot}`;
  }

  function previewHtml(t, html, base) {
    return html
      .replace("<head>", `<head>\n    <base href="${base}">\n    <meta name="robots" content="noindex">`)
      .replace("</body>", `    <script src="/player.js"></script>\n  </body>`);
  }

  const valuesFrom = (t, f) => {
    const out = {};
    for (const k of Object.keys(t.schema.properties)) if (typeof f[k] === "string") out[k] = f[k];
    return out;
  };

  function projectZip(t, html) {
    const folder = `${t.name}-custom`;
    const m = structuredClone(t.manifest);
    for (const f of m.files) if (f.path === "index.html") f.sha256 = sha256(Buffer.from(html));
    const entries = walk(t.dir).map((p) => ({ name: `${folder}/${p}`, data: p === "index.html" ? Buffer.from(html) : p === "motion-package.json" ? Buffer.from(JSON.stringify(m, null, 2) + "\n") : readFileSync(join(t.dir, p)) }));
    if (!entries.some((e) => e.name.endsWith("/motion-package.json"))) entries.push({ name: `${folder}/motion-package.json`, data: Buffer.from(JSON.stringify(m, null, 2) + "\n") });
    return zip(entries);
  }

  async function handle(req, res) {
    const url = new URL(req.url, "http://x");
    const p = url.pathname;
    const nocache = { "cache-control": "no-store" };
    if (p === "/healthz") return send(res, 200, '{"ok":true}', "application/json");
    if (req.method === "GET" && files.has(p)) return send(res, 200, files.get(p), TYPES[extname(p)], { "cache-control": "public, max-age=86400" });
    if (p === "/robots.txt") return send(res, 200, `User-agent: *\nDisallow: /dashboard\nDisallow: /studio/\nSitemap: ${origin}/sitemap.xml\n`, "text/plain; charset=utf-8");
    if (p === "/sitemap.xml") return send(res, 200, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>`, "application/xml");
    if (p === "/" && req.method === "GET") return send(res, 200, landing(), undefined, { "cache-control": "public, max-age=300" });

    // Public template previews: /preview/<name>/ and its assets.
    const pv = /^\/preview\/([a-z0-9-]+)\/(?:assets\/([a-z0-9.-]+))?$/.exec(p);
    if (pv && req.method === "GET") {
      const t = templates.get(pv[1]);
      if (!t) return send(res, 404, "Not found", "text/plain");
      if (pv[2]) {
        const a = t.assets.get(pv[2]);
        return a ? send(res, 200, a, TYPES[extname(pv[2])] ?? "application/octet-stream", { "cache-control": "public, max-age=604800", "access-control-allow-origin": "*" }) : send(res, 404, "Not found", "text/plain");
      }
      const html = previewHtml(t, readFileSync(join(t.dir, "index.html"), "utf8"), `/preview/${t.name}/`);
      return send(res, 200, html, undefined, { "content-security-policy": PREVIEW_CSP, "cache-control": "public, max-age=300" });
    }

    if (p === "/logout" && req.method === "POST") return send(res, 303, "", "text/plain", { location: "/", "set-cookie": gate.clearCookie, ...nocache });
    if (p === "/unlock" && req.method === "POST") {
      if (!sameOrigin(req)) return send(res, 403, unlockPage("Open the Studio directly and try again."), undefined, nocache);
      const f = await readForm(req, 1024);
      const r = gate.tryUnlock(clientIp(req, trustProxy), String(f.pin ?? ""));
      if (r.ok) return send(res, 303, "", "text/plain", { location: "/dashboard", "set-cookie": r.setCookie, ...nocache });
      return send(res, r.status, unlockPage(r.message), undefined, { ...nocache, ...(r.retryAfter ? { "retry-after": String(r.retryAfter) } : {}) });
    }

    const st = /^\/studio\/([a-f0-9]{32})\/$/.exec(p);
    if (p === "/dashboard" || p.startsWith("/dashboard/") || st) {
      if (!gate.isUnlocked(req)) return send(res, req.method === "GET" ? 200 : 401, unlockPage(), undefined, nocache);
      if (st) {
        const item = previews.get(st[1]);
        return item ? send(res, 200, item.html, undefined, { "content-security-policy": PREVIEW_CSP, ...nocache }) : send(res, 404, "Preview expired. Preview again.", "text/plain", nocache);
      }
      if (req.method === "GET" && p === "/dashboard") {
        const t = templates.get(url.searchParams.get("t") ?? "") ?? [...templates.values()][0];
        const preset = url.searchParams.get("preset");
        const values = preset && t.presets.includes(`${preset}.json`) ? readJson(join(t.dir, "presets", `${preset}.json`)) : {};
        return send(res, 200, studio({ name: t.name, values }), undefined, nocache);
      }
      if (req.method === "POST" && (p === "/dashboard/preview" || p === "/dashboard/download")) {
        if (!sameOrigin(req)) return send(res, 403, "Forbidden", "text/plain");
        const f = await readForm(req);
        const t = templates.get(String(f.template ?? ""));
        if (!t) return send(res, 400, "Unknown template", "text/plain");
        const values = valuesFrom(t, f);
        let html;
        try {
          html = renderHtml(t.dir, values);
        } catch (e) {
          return send(res, 400, studio({ name: t.name, values, error: e.message.replace(/^preset is invalid:\s*/, "") }), undefined, nocache);
        }
        if (p === "/dashboard/download") {
          return send(res, 200, projectZip(t, html), "application/zip", { "content-disposition": `attachment; filename="${t.name}-custom.zip"`, ...nocache });
        }
        const now = Date.now();
        for (const [k, v] of previews) if (now - v.at > 3600_000) previews.delete(k);
        if (previews.size >= 200) previews.delete(previews.keys().next().value);
        const id = randomBytes(16).toString("hex");
        previews.set(id, { html: previewHtml(t, html, `/preview/${t.name}/`), at: now });
        return send(res, 200, studio({ name: t.name, values, previewId: id }), undefined, nocache);
      }
      return send(res, 404, "Not found", "text/plain", nocache);
    }
    return send(res, 404, `${head({ title: "Not found · vertical-motion", description: "Page not found.", index: false })}${nav()}<main class="unlock"><div class="panel"><h1>Not found</h1><p><a href="/">Back to the home page</a></p></div></main>${foot}`);
  }

  return createServer((req, res) =>
    handle(req, res).catch((e) => {
      if ((e.status ?? 500) === 500) console.error("site:", e);
      if (!res.headersSent) send(res, e.status ?? 500, e.status ? e.message : "Internal error", "text/plain");
    }),
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!existsSync(join(TEMPLATES, listTemplates()[0] ?? "", "assets", "gsap.min.js"))) console.warn("templates have no vendored assets: run node tools/vendor.mjs");
  const port = Number(process.env.PORT || 8080);
  const server = createSite();
  server.listen(port, "0.0.0.0", () => console.log(`vertical-motion site on :${port}`));
  const stop = () => server.close(() => process.exit(0));
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
