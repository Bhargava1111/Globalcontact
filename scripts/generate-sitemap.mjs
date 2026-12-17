import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NOINDEX_EXACT, NOINDEX_PREFIXES } from "./seo-config.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const siteRoot = path.join(__dirname, "..", "site");
const baseUrl = "https://globalmarco.com";

const HIGH_PRIORITY_PATHS = new Set([
  "/About-Us/",
  "/Contact-us/",
  "/browse-data-cards/",
  "/services/",
  "/blog/",
]);

const LOW_PRIORITY_PATHS = new Set([
  "/Pay-Now/",
  "/privacy-policy/",
  "/terms-and-conditions/",
  "/blog2/",
  "/fortune-contacts-reviews/",
]);

function isExcluded(relHtml) {
  if (NOINDEX_EXACT.has(relHtml)) return true;
  return NOINDEX_PREFIXES.some((prefix) => relHtml.startsWith(prefix));
}

async function collectPages(dir, relativeDir = "") {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const pages = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".") || entry.name === "assets" || entry.name === "_external") {
      continue;
    }

    const fullPath = path.join(dir, entry.name);
    const nextRelative = relativeDir ? `${relativeDir}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      pages.push(...(await collectPages(fullPath, nextRelative)));
      continue;
    }

    if (entry.name === "index.html") {
      if (isExcluded(nextRelative)) {
        continue;
      }
      const html = await fs.readFile(fullPath, "utf8");
      if (/http-equiv=["']refresh["']/i.test(html)) {
        continue;
      }
      if (/<meta[^>]+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)) {
        continue;
      }
      const urlPath = relativeDir ? `/${relativeDir}/` : "/";
      pages.push(`${baseUrl}${urlPath}`);
    }
  }

  return pages.sort();
}

function getPriority(url) {
  const pathOnly = url.slice(baseUrl.length);
  if (pathOnly === "/") return "1.0";
  if (HIGH_PRIORITY_PATHS.has(pathOnly)) return "0.9";
  if (LOW_PRIORITY_PATHS.has(pathOnly)) return "0.5";
  return "0.8";
}

function buildSitemap(urls) {
  const today = new Date().toISOString().slice(0, 10);
  const entries = urls
    .map((url) => {
      const priority = getPriority(url);
      const changefreq = priority === "0.5" ? "monthly" : "weekly";
      return [
        "  <url>",
        `    <loc>${url}</loc>`,
        `    <lastmod>${today}</lastmod>`,
        `    <changefreq>${changefreq}</changefreq>`,
        `    <priority>${priority}</priority>`,
        "  </url>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    "</urlset>",
    "",
  ].join("\n");
}

const urls = await collectPages(siteRoot);
const sitemap = buildSitemap(urls);
await fs.writeFile(path.join(siteRoot, "sitemap.xml"), sitemap, "utf8");
console.log(`Generated sitemap with ${urls.length} indexable URLs.`);
