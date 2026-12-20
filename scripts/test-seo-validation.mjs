import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const siteRoot = path.join(projectRoot, "site");
const port = 4177;
const baseUrl = `http://127.0.0.1:${port}/`;

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function walkHtml(dir, rel = "") {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    if (e.name.startsWith(".") || e.name === "_external" || e.name === "assets") continue;
    const full = path.join(dir, e.name);
    const nextRel = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) files.push(...(await walkHtml(full, nextRel)));
    else if (e.name.endsWith(".html")) files.push({ full, rel: nextRel });
  }
  return files;
}

// 1. Static SEO validation across all HTML files
const files = await walkHtml(siteRoot);
const indexableTitles = new Map();
const indexableDescs = new Map();
const indexableUrls = new Set();
const failures = [];

for (const { full, rel } of files) {
  const raw = await fs.readFile(full, "utf8");
  const clean = raw.replace(/<!--[\s\S]*?-->/g, "");
  const isNoindex = /<meta[^>]+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(clean);
  const isRedirect = /http-equiv=["']refresh["']/i.test(clean);

  // Check broken links
  for (const m of clean.matchAll(/<a\b[^>]*\bhref=["']([^"'#?]+)[^"']*["']/gi)) {
    const href = m[1].trim();
    if (!href || href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("javascript:")) continue;
    const target = href.startsWith("/") ? path.join(siteRoot, href) : path.resolve(path.dirname(full), href);
    let ok = false;
    for (const c of [target, path.join(target, "index.html")]) {
      try { if ((await fs.stat(c)).isFile()) { ok = true; break; } } catch {}
    }
    if (!ok) failures.push(`${rel}: broken link -> ${href}`);
  }

  // Check broken images, missing alt, percentage dimensions
  for (const m of clean.matchAll(/<img\b([^>]*)>/gi)) {
    const attrs = m[1];
    const altMatch = attrs.match(/\balt=["']([^"']*)["']/i);
    if (!altMatch || !altMatch[1].trim()) failures.push(`${rel}: image missing alt`);
    const srcMatch = attrs.match(/\bsrc=["']([^"']+)["']/i);
    if (srcMatch) {
      const src = srcMatch[1].split("?")[0].split("#")[0];
      if (!src.startsWith("http") && !src.startsWith("data:")) {
        const resolved = src.startsWith("/") ? path.join(siteRoot, decodeURIComponent(src)) : path.resolve(path.dirname(full), decodeURIComponent(src));
        try { await fs.access(resolved); } catch { failures.push(`${rel}: broken image -> ${src}`); }
      }
    }
    if (/\bwidth=["'][^"']*%["']/i.test(attrs) || /\bheight=["'][^"']*%["']/i.test(attrs)) {
      failures.push(`${rel}: invalid percentage image dimension`);
    }
  }

  // Check render-blocking scripts in head
  const headMatch = clean.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
  if (headMatch) {
    for (const sm of headMatch[1].matchAll(/<script\b([^>]*\bsrc=["'][^"']+["'][^>]*)>/gi)) {
      if (!/\b(defer|async)\b/i.test(sm[1])) {
        failures.push(`${rel}: render-blocking script in <head>`);
      }
    }
    if (/googleFonts\.css/i.test(headMatch[1]) && /fonts\.googleapis\.com/i.test(headMatch[1])) {
      failures.push(`${rel}: duplicate external fonts.googleapis.com link`);
    }
  }

  // Canonical check
  const canonMatch = clean.match(/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']*)["']/i);
  if (rel !== "404.html" && (!canonMatch || !canonMatch[1].startsWith("https://globalmarco.com/"))) {
    failures.push(`${rel}: invalid or missing canonical -> ${canonMatch ? canonMatch[1] : "none"}`);
  }

  if (isNoindex || isRedirect) continue;

  const urlPath = rel === "index.html" ? "/" : `/${rel.replace(/\/index\.html$/, "/")}`;
  indexableUrls.add(`https://globalmarco.com${urlPath}`);

  const titleM = clean.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleM ? titleM[1].replace(/\s+/g, " ").trim() : "";
  if (!title) failures.push(`${rel}: missing title`);
  else indexableTitles.set(title, [...(indexableTitles.get(title) || []), rel]);

  const descM = clean.match(/<meta[^>]+name=["']description["'][^>]*content=["']([\s\S]*?)["']/i);
  const desc = descM ? descM[1].replace(/\s+/g, " ").trim() : "";
  if (!desc) failures.push(`${rel}: missing description`);
  else indexableDescs.set(desc, [...(indexableDescs.get(desc) || []), rel]);

  const h1Count = [...clean.matchAll(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi)].length;
  if (h1Count !== 1) failures.push(`${rel}: expected 1 H1, found ${h1Count}`);

  if (!/property=["']og:title["']/i.test(clean) || !/property=["']og:image["'][^>]*content=["']https:\/\/globalmarco\.com\//i.test(clean)) {
    failures.push(`${rel}: missing or relative OG metadata`);
  }
  if (!/name=["']twitter:card["']/i.test(clean) || !/name=["']twitter:image["'][^>]*content=["']https:\/\/globalmarco\.com\//i.test(clean)) {
    failures.push(`${rel}: missing or relative Twitter metadata`);
  }

  const lds = [...clean.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  if (lds.length === 0) failures.push(`${rel}: missing JSON-LD`);
  for (const ld of lds) {
    try {
      JSON.parse(ld[1]);
    } catch {
      failures.push(`${rel}: invalid JSON-LD`);
    }
  }
  if (/FortuneContacts/i.test(clean)) failures.push(`${rel}: leftover FortuneContacts reference`);
}

for (const [t, list] of indexableTitles.entries()) {
  if (list.length > 1) failures.push(`Duplicate title "${t}" on: ${list.join(", ")}`);
}
for (const [d, list] of indexableDescs.entries()) {
  if (list.length > 1) failures.push(`Duplicate description "${d.slice(0, 50)}..." on: ${list.join(", ")}`);
}

// Validate sitemap.xml matches indexableUrls exactly
const sitemapXml = await fs.readFile(path.join(siteRoot, "sitemap.xml"), "utf8");
const sitemapLocs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
assert(sitemapLocs.length === indexableUrls.size, `Sitemap URL count (${sitemapLocs.length}) != indexable count (${indexableUrls.size})`);
for (const loc of sitemapLocs) {
  if (!indexableUrls.has(loc)) failures.push(`Sitemap contains non-indexable or unknown URL: ${loc}`);
}

assert(failures.length === 0, `Static SEO failures (${failures.length}):\n${failures.slice(0, 30).join("\n")}`);
console.log(`PASS Static SEO Audit: ${files.length} HTML files checked, ${sitemapLocs.length} indexable URLs verified, 0 errors.`);

// 2. Live HTTP & Playwright checks
const server = spawn("node", ["server.mjs"], {
  cwd: projectRoot,
  env: { ...process.env, PORT: String(port) },
  stdio: ["ignore", "pipe", "pipe"],
});

async function waitForServer() {
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch(baseUrl);
      if (r.ok) return;
    } catch {}
    await delay(400);
  }
  throw new Error("Server failed to start");
}

try {
  await waitForServer();

  // Check compression, security headers, 404, 301 redirects, noindex headers
  const homeRes = await fetch(baseUrl, { headers: { "Accept-Encoding": "gzip" } });
  assert(homeRes.status === 200, `GET / returned ${homeRes.status}`);
  assert(homeRes.headers.get("x-content-type-options") === "nosniff", "Missing X-Content-Type-Options");

  const robotsRes = await fetch(`${baseUrl}robots.txt`);
  const robotsTxt = await robotsRes.text();
  assert(robotsRes.status === 200 && robotsTxt.includes("Sitemap: https://globalmarco.com/sitemap.xml"), "Invalid robots.txt");

  const notFoundRes = await fetch(`${baseUrl}this-page-does-not-exist-seo-check`);
  assert(notFoundRes.status === 404, `Expected 404, got ${notFoundRes.status}`);
  const notFoundHtml = await notFoundRes.text();
  assert(notFoundHtml.includes("Page Not Found") && notFoundHtml.includes("noindex"), "404 page missing expected content");

  for (const [fromPath, expectedTo] of [
    ["web-development/", "/services/web-development/"],
    ["ai-development-automation/rpa-business-process-automation/", "/services/rpa-business-process-automation/"],
    ["index-2/", "/"],
  ]) {
    const r = await fetch(`${baseUrl}${fromPath}`, { redirect: "manual" });
    assert(r.status === 301, `Expected 301 for ${fromPath}, got ${r.status}`);
    assert(r.headers.get("location") === expectedTo, `Expected Location ${expectedTo} for ${fromPath}, got ${r.headers.get("location")}`);
  }

  // Check all sitemap URLs return HTTP 200
  for (const loc of sitemapLocs) {
    const localUrl = loc.replace("https://globalmarco.com/", baseUrl);
    const r = await fetch(localUrl, { redirect: "manual" });
    assert(r.status === 200, `Sitemap URL ${loc} returned HTTP ${r.status}`);
  }
  console.log(`PASS HTTP Status Audit: all ${sitemapLocs.length} sitemap URLs return 200; 301s and 404 verified.`);

  // Playwright rendering & responsiveness check on key templates
  let browser;
  for (const opts of [{ headless: true }, { headless: true, channel: "msedge" }, { headless: true, channel: "chrome" }]) {
    try {
      browser = await chromium.launch(opts);
      break;
    } catch {}
  }
  assert(browser, "Unable to launch Playwright browser (chromium/msedge/chrome)");
  const keyRoutes = [
    "",
    "about-us/",
    "contact-us/",
    "pay-now/",
    "browse-data-cards/",
    "services/",
    "services/rpa-business-process-automation/",
    "blog/",
    "boost_your_business_with_a_property_managers_email_database/",
  ];

  for (const vp of [
    { name: "desktop", width: 1366, height: 800 },
    { name: "mobile", width: 390, height: 844 },
  ]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await ctx.newPage();
    for (const route of keyRoutes) {
      const failedAssets = [];
      const handler = (res) => {
        if (res.url().startsWith(baseUrl) && res.status() >= 400) {
          failedAssets.push(`${res.status()} ${res.url()}`);
        }
      };
      page.on("response", handler);
      await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
      page.off("response", handler);
      assert(failedAssets.length === 0, `${vp.name} /${route} had failed assets: ${failedAssets.join(", ")}`);

      const metrics = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth + 2;
        const brokenImgs = [...document.querySelectorAll("img")].filter((img) => {
          const style = window.getComputedStyle(img);
          if (style.display === "none" || img.closest('[style*="display: none"]')) return false;
          return img.complete && img.naturalWidth === 0;
        }).map((img) => img.getAttribute("src"));
        return { overflow, brokenImgs, scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth };
      });
      assert(metrics.brokenImgs.length === 0, `${vp.name} /${route} broken rendered images: ${metrics.brokenImgs.join(", ")}`);
      assert(!metrics.overflow, `${vp.name} /${route} horizontal overflow: ${metrics.scrollW} > ${metrics.innerW}`);
    }
    await ctx.close();
  }
  await browser.close();
  console.log("PASS Playwright Visual & Asset Audit: desktop & mobile checked across key templates with 0 broken images and 0 horizontal overflow.");
} finally {
  server.kill("SIGTERM");
}
