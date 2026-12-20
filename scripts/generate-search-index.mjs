import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.join(__dirname, "..", "site");

async function walk(dir, rel = "") {
  const out = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || e.name === "assets" || e.name === "_external") continue;
    const nr = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await walk(path.join(dir, e.name), nr)));
    else if (e.name.endsWith(".html")) out.push({ full: path.join(dir, e.name), rel: nr });
  }
  return out;
}

const clean = (s) =>
  String(s || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const items = [];
for (const { full, rel } of await walk(siteRoot)) {
  if (rel === "404.html") continue;
  const html = await fs.readFile(full, "utf8");
  const robots = (html.match(/name=["']robots["'][^>]*content=["']([^"']*)/i) || [])[1] || "";
  if (/noindex/i.test(robots) || /http-equiv=["']refresh["']/i.test(html)) continue;

  const title = clean((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]);
  const description = clean((html.match(/name=["']description["'][^>]*content=["']([^"']*)/i) || [])[1]);
  const h1 = clean((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1]);
  const url = rel === "index.html" ? "/" : `/${rel.replace(/\/index\.html$/, "/")}`.toLowerCase();

  items.push({ title, h1, description, url });
}

items.sort((a, b) => a.url.localeCompare(b.url));
const outPath = path.join(siteRoot, "assets", "search-index.json");
await fs.mkdir(path.dirname(outPath), { recursive: true });
await fs.writeFile(outPath, JSON.stringify(items), "utf8");
console.log(`Search index: ${items.length} pages -> ${path.relative(siteRoot, outPath)}`);
