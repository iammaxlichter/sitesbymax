/*
 * Minimal build for Cloudflare Pages: content-hashes styles.css and the JS files,
 * rewrites the <link>/<script> references to the hashed names, inlines js/theme.js
 * (allowing it in the CSP by hash), and copies
 * everything else through untouched into dist/.
 *
 * Fonts and images are deliberately NOT hashed. They're edited by replacing the
 * file (a new photo or font gets a new filename), never patched in place, so the
 * existing filenames already act as stable cache keys. Hashing them would mean
 * rewriting dozens of cross-references (every <picture> source, every @font-face,
 * every OG/JSON-LD image URL) for no real cache-safety benefit.
 */

const esbuild = require("esbuild");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const DIST = path.join(ROOT, "dist");

const HTML_FILES = ["index.html", "privacy.html", "404.html", "pressure-washing-websites.html"];
const PASSTHROUGH = ["assets", "fonts", "robots.txt", "sitemap.xml", "llms.txt", "favicon.ico", "_headers"];

function hash(content) {
  return crypto.createHash("sha256").update(content).digest("hex").slice(0, 10);
}

function rimraf(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

// Minifies inline <style> blocks and drops comments and indentation. Line breaks stay,
// so the spacing between inline elements doesn't change. The email_off comments stay too:
// they stop Cloudflare hiding the email addresses from crawlers.
async function slimHtml(html) {
  if (/<pre[\s>]/i.test(html)) throw new Error("slimHtml would strip indentation inside <pre>");
  for (const [block, css] of [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)]) {
    const { code } = await esbuild.transform(css, { loader: "css", minify: true });
    html = html.replace(block, () => `<style>${code.trim()}</style>`);
  }
  const emailMarkers = (s) => (s.match(/<!--\/?email_off-->/g) || []).length;
  const slim = html.replace(/<!--(?!\/?email_off-->)[\s\S]*?-->/g, "").replace(/^\s+/gm, "");
  if (emailMarkers(slim) !== emailMarkers(html)) throw new Error("slimHtml dropped an email_off comment");
  return slim;
}

async function build() {
  rimraf(DIST);
  fs.mkdirSync(DIST, { recursive: true });

  // ---- hash + minify CSS and JS ----
  const assetMap = {}; // e.g. "/styles.css" -> "/styles.<hash>.css"

  async function emitCss(srcRelPath, outNameTemplate) {
    const srcPath = path.join(ROOT, srcRelPath);
    const source = fs.readFileSync(srcPath, "utf8");
    const { code } = await esbuild.transform(source, { loader: "css", minify: true });
    const h = hash(code);
    const outName = outNameTemplate.replace("[hash]", h);
    fs.mkdirSync(path.dirname(path.join(DIST, outName)), { recursive: true });
    fs.writeFileSync(path.join(DIST, outName), code);
    assetMap["/" + srcRelPath.replace(/\\/g, "/")] = "/" + outName;
  }

  async function emitJs(srcRelPath, outNameTemplate) {
    const srcPath = path.join(ROOT, srcRelPath);
    const source = fs.readFileSync(srcPath, "utf8");
    const { code } = await esbuild.transform(source, { loader: "js", minify: true });
    const h = hash(code);
    const outName = outNameTemplate.replace("[hash]", h);
    fs.mkdirSync(path.dirname(path.join(DIST, outName)), { recursive: true });
    fs.writeFileSync(path.join(DIST, outName), code);
    assetMap["/" + srcRelPath.replace(/\\/g, "/")] = "/" + outName;
  }

  await emitCss("styles.css", "styles.[hash].css");
  await emitJs("script.js", "script.[hash].js");
  await emitJs("js/nav.js", "js/nav.[hash].js");
  await emitJs("js/footer-year.js", "js/footer-year.[hash].js");

  // ---- inline the theme script: it must run before first paint, and as an
  // external file it was the only render-blocking request ----
  const THEME_TAG = '<script src="/js/theme.js"></script>';
  const themeSource = fs.readFileSync(path.join(ROOT, "js/theme.js"), "utf8");
  const themeCode = (await esbuild.transform(themeSource, { loader: "js", minify: true })).code.trim();

  // ---- prefetch another page's HTML when a visitor hovers or touches its link ----
  // (prefetch, not prerender: prerendering the homepage would start the quiz timer early)
  const speculationRules = JSON.stringify({
    prefetch: [{
      where: { and: [{ href_matches: "/*" }, { not: { selector_matches: "[href^='#']" } }] },
      eagerness: "moderate",
    }],
  });

  const cspHashes = [themeCode, speculationRules]
    .map((code) => `'sha256-${crypto.createHash("sha256").update(code).digest("base64")}'`)
    .join(" ");

  // ---- rewrite HTML references ----
  for (const file of HTML_FILES) {
    let html = fs.readFileSync(path.join(ROOT, file), "utf8");

    if (!html.includes(THEME_TAG)) throw new Error(`${file}: expected ${THEME_TAG}`);
    html = html.replace(THEME_TAG, () => `<script>${themeCode}</script>`);
    html = html.replace("</head>", () => `<script type="speculationrules">${speculationRules}</script>\n</head>`);

    for (const [from, to] of Object.entries(assetMap)) {
      const bare = from.replace(/^\//, ""); // also match the un-prefixed relative form
      const re = new RegExp(`(["'])/?${bare.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\1`, "g");
      html = html.replace(re, `$1${to}$1`);
    }

    fs.writeFileSync(path.join(DIST, file), await slimHtml(html));
  }

  // ---- copy everything else through untouched ----
  for (const entry of PASSTHROUGH) {
    const src = path.join(ROOT, entry);
    if (fs.existsSync(src)) copyRecursive(src, path.join(DIST, entry));
  }

  // ---- allow the inlined scripts in the published CSP ----
  const headersPath = path.join(DIST, "_headers");
  const headers = fs.readFileSync(headersPath, "utf8");
  if (!headers.includes("script-src 'self'")) throw new Error("_headers: expected script-src 'self' in the CSP");

  // ---- Early Hints: Cloudflare turns these Link headers into a 103 response, so browsers
  // start on the fonts and CSS before the HTML arrives. (It skips the <link rel="preload">
  // tags in the pages because they carry extra attributes.) ----
  const earlyHints = [
    '</fonts/space-grotesk-core.woff2>; rel=preload; as=font; type="font/woff2"; crossorigin',
    '</fonts/instrument-sans-core.woff2>; rel=preload; as=font; type="font/woff2"; crossorigin',
    `<${assetMap["/styles.css"]}>; rel=preload; as=style`,
  ].join(", ");
  const pagePaths = HTML_FILES.filter((f) => f !== "404.html").map((f) => "/" + f.replace(/(index)?\.html$/, ""));
  const hintRules = pagePaths.map((p) => `\n${p}\n  Link: ${earlyHints}\n`).join("");

  fs.writeFileSync(
    headersPath,
    headers.replace("script-src 'self'", () => `script-src 'self' ${cspHashes}`).trimEnd() + "\n" + hintRules
  );

  console.log("Built to dist/:");
  for (const [from, to] of Object.entries(assetMap)) console.log(`  ${from} -> ${to}`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
