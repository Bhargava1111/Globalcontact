import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  SITE_URL,
  ORG_INFO,
  NOINDEX_EXACT,
  NOINDEX_PREFIXES,
  REDIRECT_TARGETS,
  PAGE_OVERRIDES,
  BLOG_POST_FIXES,
} from "./seo-config.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const siteRoot = path.resolve(__dirname, "..", "site");
const dimsPath = path.resolve(
  process.env.IMAGE_DIMS_PATH ||
    "C:/Users/surya/.gemini/antigravity/brain/4de202ef-7298-4451-a34a-27f2e88efc65/scratch/image_dims.json",
);

const imageDims = JSON.parse(await fs.readFile(dimsPath, "utf8"));

function escapeAttr(str) {
  return String(str || "")
    .replace(/&(?!(?:amp|lt|gt|quot|#39|#x27);)/gi, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function decodeEntities(str) {
  return String(str || "")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function stripTags(str) {
  return decodeEntities(String(str || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

function toUrlPath(relHtml) {
  if (relHtml === "index.html") return "/";
  return `/${relHtml.replace(/\/index\.html$/, "/")}`;
}

function toAbsoluteAssetUrl(rawUrl, htmlFile) {
  if (!rawUrl) return ORG_INFO.defaultImage;
  const trimmed = decodeEntities(rawUrl).trim();
  if (/^https?:\/\//i.test(trimmed)) {
    if (/ik\.imagekit\.io\/0qcfqf9sw\/GlobalMarco-/i.test(trimmed)) {
      return ORG_INFO.defaultImage;
    }
    return trimmed.replace(/ /g, "%20");
  }
  const clean = trimmed.split("?")[0].split("#")[0];
  const resolved = clean.startsWith("/")
    ? path.join(siteRoot, clean)
    : path.resolve(path.dirname(htmlFile), clean);
  const relFromSite = path.relative(siteRoot, resolved).split(path.sep).join("/");
  if (relFromSite.startsWith("..") || /GlobalMarco-2cc841b175/i.test(relFromSite)) {
    return ORG_INFO.defaultImage;
  }
  return `${SITE_URL}/${relFromSite.replace(/ /g, "%20")}`;
}

function toAbsolutePageUrl(href, htmlFile) {
  const trimmed = decodeEntities(String(href || "")).trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed)) return trimmed || `${SITE_URL}/`;
  const [withoutHash] = trimmed.split("#");
  const [clean] = withoutHash.split("?");
  const resolved = clean.startsWith("/")
    ? path.join(siteRoot, clean)
    : path.resolve(path.dirname(htmlFile), clean);
  let rel = path.relative(siteRoot, resolved).split(path.sep).join("/");
  if (rel === "index.html" || rel === "") return `${SITE_URL}/`;
  rel = rel.replace(/\/index\.html$/, "/").replace(/^\/+/, "");
  if (!rel.endsWith("/") && !rel.endsWith(".html")) rel += "/";
  return `${SITE_URL}/${rel}`;
}

function resolveLocalAssetKey(src, htmlFile) {
  if (!src || /^https?:\/\//i.test(src) || src.startsWith("data:")) return null;
  const clean = decodeURIComponent(src.split("?")[0].split("#")[0]);
  const resolved = clean.startsWith("/")
    ? path.join(siteRoot, clean)
    : path.resolve(path.dirname(htmlFile), clean);
  const rel = "/" + path.relative(siteRoot, resolved).split(path.sep).join("/");
  return rel;
}

function isNoindexPage(rel) {
  if (NOINDEX_EXACT.has(rel)) return true;
  return NOINDEX_PREFIXES.some((prefix) => rel.startsWith(prefix));
}

function buildRedirectStub(rel) {
  const parts = rel.split("/");
  const top = parts[0];
  let targetPath;
  if (rel.startsWith("ai-development-automation/rpa-business-process-automation/")) {
    const sub = rel
      .slice("ai-development-automation/rpa-business-process-automation/".length)
      .replace(/index\.html$/, "");
    targetPath = `/services/rpa-business-process-automation/${sub}`;
  } else {
    const sub = rel.slice(top.length + 1).replace(/index\.html$/, "");
    targetPath = `${REDIRECT_TARGETS[top]}${sub}`;
  }
  const canonicalUrl = `${SITE_URL}${targetPath}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta content="width=device-width, initial-scale=1.0" name="viewport">
  <title>Redirecting to GlobalMarco Services</title>
  <meta name="robots" content="noindex, follow">
  <link rel="canonical" href="${canonicalUrl}">
  <meta http-equiv="refresh" content="0; url=${targetPath}">
  <link href="/assets/img/favicon.ico?v=3" rel="icon" sizes="any">
</head>
<body>
  <p>Redirecting to <a href="${targetPath}">${targetPath}</a>...</p>
  <script>
    window.location.replace("${targetPath}");
  </script>
</body>
</html>
`;
}

function extractMetaTagContent(head, attrName, attrVal) {
  for (const m of head.matchAll(/<meta\b([^>]*)>/gi)) {
    const attrs = m[1];
    const nameMatch = attrs.match(new RegExp(`\\b${attrName}=["']([^"']+)["']`, "i"));
    if (nameMatch && nameMatch[1].toLowerCase() === attrVal.toLowerCase()) {
      const contentMatch = attrs.match(/\bcontent=["']([^"']*)["']/i);
      if (contentMatch) return contentMatch[1].replace(/\s+/g, " ").trim();
    }
  }
  return "";
}

function extractTitle(head) {
  const m = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m && m[1] ? m[1].replace(/\s+/g, " ").trim() : "";
}

function removeHeadTag(head, regex) {
  return head.replace(regex, "");
}

function buildSeoJsonLd(rel, html, htmlFile, canonicalUrl, title, description, ogImage, h1Text) {
  const hasBreadcrumbSchema = /"@type"\s*:\s*"BreadcrumbList"/i.test(html);
  const hasBlogPostingSchema = /"@type"\s*:\s*"(?:BlogPosting|Article)"/i.test(html);
  const hasServiceSchema = /"@type"\s*:\s*"Service"/i.test(html);
  const hasWebPageSchema = /"@type"\s*:\s*"(?:WebPage|AboutPage|ContactPage|CollectionPage|Blog)"/i.test(html);

  const graph = [];
  const override = PAGE_OVERRIDES[rel] || {};
  const pageType = override.pageType || "WebPage";

  if (!hasWebPageSchema && rel !== "index.html") {
    graph.push({
      "@type": pageType,
      "@id": `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: decodeEntities(title),
      description: decodeEntities(description),
      inLanguage: "en",
      isPartOf: { "@id": `${SITE_URL}/#website` },
      publisher: { "@id": `${SITE_URL}/#organization` },
      primaryImageOfPage: {
        "@type": "ImageObject",
        url: ogImage,
      },
    });
  }

  if (rel !== "index.html" && !/"@id"\s*:\s*"https:\/\/globalmarco\.com\/#organization"/i.test(html)) {
    graph.push({
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: ORG_INFO.name,
      url: ORG_INFO.url,
      logo: ORG_INFO.logo,
      email: ORG_INFO.email,
      telephone: ORG_INFO.telephone,
      address: ORG_INFO.address,
    });
    graph.push({
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: ORG_INFO.name,
      publisher: { "@id": `${SITE_URL}/#organization` },
    });
  }

  if (!hasBreadcrumbSchema && rel !== "index.html") {
    const items = [{ "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` }];
    const bcMatch = html.match(
      /<section[^>]+class=["'][^"']*breadcrumbs[^"']*["'][^>]*>[\s\S]*?<ol>([\s\S]*?)<\/ol>/i,
    );
    if (bcMatch) {
      const lis = [...bcMatch[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)];
      let pos = 1;
      items.length = 0;
      for (const li of lis) {
        const aMatch = li[1].match(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
        const name = stripTags(aMatch ? aMatch[2] : li[1]);
        if (!name) continue;
        const itemUrl = aMatch ? toAbsolutePageUrl(aMatch[1], htmlFile) : canonicalUrl;
        items.push({ "@type": "ListItem", position: pos++, name, item: itemUrl });
      }
    } else if (rel.startsWith("services/")) {
      const segs = rel.replace(/\/index\.html$/, "").split("/");
      items.push({ "@type": "ListItem", position: 2, name: "Services", item: `${SITE_URL}/services/` });
      if (segs.length >= 3) {
        const catSlug = segs[1];
        const catName = catSlug
          .split("-")
          .map((w) => (w.length <= 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
          .join(" ");
        items.push({ "@type": "ListItem", position: 3, name: catName, item: `${SITE_URL}/services/${catSlug}/` });
        items.push({ "@type": "ListItem", position: 4, name: h1Text || decodeEntities(title), item: canonicalUrl });
      } else if (segs.length === 2 && segs[1] !== "index.html") {
        items.push({ "@type": "ListItem", position: 3, name: h1Text || decodeEntities(title), item: canonicalUrl });
      }
    } else {
      items.push({ "@type": "ListItem", position: 2, name: h1Text || decodeEntities(title), item: canonicalUrl });
    }
    if (items.length > 1) {
      graph.push({
        "@type": "BreadcrumbList",
        itemListElement: items,
      });
    }
  }

  if (BLOG_POST_FIXES[rel] && !hasBlogPostingSchema) {
    const fix = BLOG_POST_FIXES[rel];
    graph.push({
      "@type": "BlogPosting",
      headline: h1Text || decodeEntities(title),
      description: decodeEntities(description),
      image: [ogImage],
      datePublished: fix.date,
      dateModified: fix.date,
      author: {
        "@type": "Organization",
        name: ORG_INFO.name,
        url: ORG_INFO.url,
      },
      publisher: { "@id": `${SITE_URL}/#organization` },
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": canonicalUrl,
      },
    });
  }

  const isServiceOrListPage =
    rel.startsWith("services/") ||
    /(?:email-list|email-lists|mailing-list|mailing-lists|email-database|emailing-list|industry-list|Industry|Sector|Web-Design)/i.test(
      rel,
    );
  if (isServiceOrListPage && !hasServiceSchema && !BLOG_POST_FIXES[rel] && rel !== "services/index.html") {
    graph.push({
      "@type": "Service",
      name: h1Text || decodeEntities(title).replace(/\s*\|\s*GlobalMarco.*$/i, ""),
      serviceType: h1Text || decodeEntities(title).replace(/\s*\|\s*GlobalMarco.*$/i, ""),
      description: decodeEntities(description),
      provider: { "@id": `${SITE_URL}/#organization` },
      areaServed: "Worldwide",
      url: canonicalUrl,
    });
  }

  if (rel === "Contact-us/index.html" && !/"@type"\s*:\s*"LocalBusiness"/i.test(html)) {
    graph.push({
      "@type": "LocalBusiness",
      "@id": `${SITE_URL}/#localbusiness`,
      name: ORG_INFO.name,
      url: ORG_INFO.url,
      image: ORG_INFO.logo,
      telephone: ORG_INFO.telephone,
      email: ORG_INFO.email,
      address: ORG_INFO.address,
    });
  }

  if (graph.length === 0) return "";
  return `<script type="application/ld+json" data-seo="globalmarco">\n${JSON.stringify(
    { "@context": "https://schema.org", "@graph": graph },
    null,
    2,
  )}\n</script>`;
}

function optimizeImages(html, htmlFile, rel) {
  let seenHero = false;
  return html.replace(/<!--[\s\S]*?-->|<img\b([^>]*)>/gi, (match, attrs) => {
    if (match.startsWith("<!--")) return match;

    let updatedAttrs = attrs;
    const srcMatch = updatedAttrs.match(/\bsrc=["']([^"']+)["']/i);
    const src = srcMatch ? srcMatch[1] : "";
    const altMatch = updatedAttrs.match(/\balt=["']([^"']*)["']/i);
    const isHeaderLogo = /logo-globalmarco/i.test(src);
    const isHeroImg =
      !isHeaderLogo &&
      !seenHero &&
      (/hero-main|hero-/i.test(src) ||
        /class=["'][^"']*\bgm-hero-img\b/i.test(updatedAttrs) ||
        (BLOG_POST_FIXES[rel] && /assets\/img\/blog\//i.test(src)));

    if (isHeroImg) seenHero = true;

    if (!altMatch || !altMatch[1].trim()) {
      let newAlt = "GlobalMarco B2B data and software services";
      if (/clients\/client-/i.test(src)) newAlt = "GlobalMarco client partner logo";
      else if (/blog-author/i.test(src)) newAlt = "GlobalMarco editorial author";
      else if (/comments-/i.test(src)) newAlt = "Blog reader avatar";
      else if (src) {
        const base = path.basename(src, path.extname(src)).replace(/[-_]+/g, " ").trim();
        if (base) newAlt = base;
      }
      if (altMatch) {
        updatedAttrs = updatedAttrs.replace(/\balt=["'][^"']*["']/i, `alt="${escapeAttr(newAlt)}"`);
      } else {
        updatedAttrs += ` alt="${escapeAttr(newAlt)}"`;
      }
    }

    const assetKey = resolveLocalAssetKey(src, htmlFile);
    const dims = assetKey ? imageDims[assetKey] : null;
    if (dims && dims.width > 0 && dims.height > 0) {
      const wMatch = updatedAttrs.match(/\bwidth=["']([^"']*)["']/i);
      const hMatch = updatedAttrs.match(/\bheight=["']([^"']*)["']/i);
      const wValid = wMatch && /^\d+$/.test(wMatch[1].trim());
      const hValid = hMatch && /^\d+$/.test(hMatch[1].trim());
      if (wMatch && !wValid) {
        updatedAttrs = updatedAttrs.replace(/\bwidth=["'][^"']*["']/i, `width="${dims.width}"`);
      } else if (!wMatch) {
        updatedAttrs += ` width="${dims.width}"`;
      }
      if (hMatch && !hValid) {
        updatedAttrs = updatedAttrs.replace(/\bheight=["'][^"']*["']/i, `height="${dims.height}"`);
      } else if (!hMatch) {
        updatedAttrs += ` height="${dims.height}"`;
      }
    }

    if (!/\bdecoding=/i.test(updatedAttrs)) {
      updatedAttrs += ' decoding="async"';
    }
    if (isHeroImg) {
      updatedAttrs = updatedAttrs.replace(/\s*\bloading=["'][^"']*["']/gi, "");
      if (!/\bfetchpriority=/i.test(updatedAttrs)) {
        updatedAttrs += ' fetchpriority="high"';
      }
    } else if (!isHeaderLogo && !/\bloading=/i.test(updatedAttrs)) {
      updatedAttrs += ' loading="lazy"';
    }

    return `<img${updatedAttrs}>`;
  });
}

async function collectHtmlFiles(dir, rel = "") {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".") || entry.name === "_external" || entry.name === "assets") continue;
    const full = path.join(dir, entry.name);
    const nextRel = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...(await collectHtmlFiles(full, nextRel)));
    } else if (entry.name.endsWith(".html")) {
      results.push({ full, rel: nextRel });
    }
  }
  return results;
}

const files = await collectHtmlFiles(siteRoot);
let modifiedCount = 0;

for (const { full, rel } of files) {
  if (rel === "404.html") continue;

  const original = await fs.readFile(full, "utf8");
  let html = original;

  if (
    rel.startsWith("ai-development-automation/") ||
    rel.startsWith("custom-software-development/") ||
    rel.startsWith("erp-crm-development-services/") ||
    rel.startsWith("mobile-app-development/")
  ) {
    const stub = buildRedirectStub(rel);
    if (stub !== original) {
      await fs.writeFile(full, stub, "utf8");
      modifiedCount++;
    }
    continue;
  }

  html = html.replace(
    /services\/ai-development-automation\/rpa-business-process-automation/g,
    "services/rpa-business-process-automation",
  );
  html = html.replace(/href=(["'])\.\.\/index\/index\.html\1/gi, 'href=$1../index.html$1');

  if (rel.startsWith("services/") && rel !== "services/index.html") {
    html = html.replace(
      /href=(["'])\.\.\/Contact-us\/index\.html(#[^"']*)?\1/gi,
      'href=$1/Contact-us/index.html$2$1',
    );
  }

  if (rel.startsWith("web-development/")) {
    if (rel === "web-development/index.html") {
      html = html.replace(/src=(["'])\.\.\/\.\.\/assets\/img\/web-development\//gi, 'src=$1/assets/img/web-development/');
      html = html.replace(/href=(["'])\.\.\/\.\.\//g, "href=$1../");
    } else {
      html = html.replace(/href=(["'])\.\.\/\.\.\/\.\.\//g, "href=$1../../");
      html = html.replace(
        /href=(["'])\.\.\/Contact-us\/index\.html(#[^"']*)?\1/gi,
        'href=$1/Contact-us/index.html$2$1',
      );
    }
  }

  if (rel === "blog/index.html" || rel === "blog2/index.html") {
    html = html.replace(/<li[^>]*>\s*<a\b[^>]*>\s*3\s*<\/a>\s*<\/li>\s*/gi, "");
  }

  if (rel === "fortune-contacts-reviews/index.html") {
    html = html.replace(
      /<title>GlobalMarco Reviews \| Email List Services\/title>/i,
      "<title>GlobalMarco Client Reviews &amp; Testimonials | GlobalMarco</title>",
    );
  }
  html = html.replace(/"alternateName"\s*:\s*"FortuneContacts"/g, '"alternateName": "GlobalMarco"');

  if (rel === "index.html") {
    html = html.replace(/GlobalMarco\s*\(\s*GlobalMarco\s*\)/g, "GlobalMarco");
    html = html.replace(/GlobalMarco\s*\|\s*GlobalMarco/g, "GlobalMarco");
    html = html.replace(
      /"alternateName"\s*:\s*\[\s*"GlobalMarco"\s*,\s*"globalmarco"\s*,\s*"GlobalMarco"\s*\]/g,
      '"alternateName": "GlobalMarco"',
    );
    html = html.replace(
      /alt="GlobalMarco - GlobalMarco B2B email lists"/i,
      'alt="GlobalMarco B2B email lists and verified database"',
    );
  }

  if (BLOG_POST_FIXES[rel]) {
    const fix = BLOG_POST_FIXES[rel];
    html = html.replace(
      /(<section class="breadcrumbs">[\s\S]*?<\/ol>\s*)<h1\b[^>]*>([\s\S]*?)<\/h1>/i,
      '$1<p class="breadcrumb-title">$2</p>',
    );
    html = html.replace(
      /<h2\b([^>]*class=["'][^"']*\bentry-title\b[^"']*["'][^>]*)>([\s\S]*?)<\/h2>/i,
      "<h1$1>$2</h1>",
    );
    html = html.replace(
      /(<div class="entry-meta">[\s\S]*?<time\b[^>]*\bdatetime=)["'][^"']*["']/i,
      `$1"${fix.date}"`,
    );
    html = html.replace(
      /(<div class="entry-img">[\s\S]*?<img\b[^>]*\balt=)["'][^"']*["']/i,
      `$1"${escapeAttr(fix.alt)}"`,
    );
  }

  const override = PAGE_OVERRIDES[rel] || {};
  if (override.h1Override) {
    html = html.replace(/<h1\b([^>]*)>[\s\S]*?<\/h1>/i, `<h1$1>${escapeAttr(override.h1Override)}</h1>`);
  }

  html = html.replace(
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
    (fullTag, jsonBody) => {
      if (/data-seo=["']globalmarco["']/i.test(fullTag)) return "";
      try {
        const parsed = JSON.parse(jsonBody);
        const fixNode = (node) => {
          if (!node || typeof node !== "object") return;
          if (Array.isArray(node)) {
            node.forEach(fixNode);
            return;
          }
          if (node["@type"] === "WebSite" && node.potentialAction) {
            delete node.potentialAction;
          }
          if (node["@type"] === "BreadcrumbList" && Array.isArray(node.itemListElement)) {
            for (const el of node.itemListElement) {
              if (el && typeof el.item === "string") {
                el.item = toAbsolutePageUrl(el.item, full);
              }
            }
          }
          if (node["@graph"]) fixNode(node["@graph"]);
        };
        fixNode(parsed);
        return `<script type="application/ld+json">\n${JSON.stringify(parsed, null, 2)}\n</script>`;
      } catch {
        return fullTag;
      }
    },
  );

  const headMatch = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
  if (headMatch) {
    let head = headMatch[1];

    head = head.replace(/\s*<!-- SEO Meta \(GlobalMarco\) -->[\s\S]*?<!-- \/SEO Meta \(GlobalMarco\) -->\s*/gi, "\n");
    head = head.replace(/\s*<script[^>]+data-seo=["']globalmarco["'][^>]*>[\s\S]*?<\/script>\s*/gi, "\n");

    if (/googleFonts\.css/i.test(head)) {
      head = head.replace(/^\s*<!--\s*Google Fonts\s*-->\s*<link[^>]+fonts\.googleapis\.com[^>]*>\s*$/gim, "");
      head = head.replace(/<link[^>]+fonts\.googleapis\.com[^>]*>\s*/gi, "");
    }

    head = head.replace(/<script\b([^>]*\bsrc=["'][^"']+["'][^>]*)>/gi, (m, attrs) => {
      if (/\b(defer|async)\b/i.test(attrs)) return m;
      return `<script${attrs} defer>`;
    });

    const curTitle = extractTitle(head);
    const curDesc = extractMetaTagContent(head, "name", "description");
    const curKeywords = extractMetaTagContent(head, "name", "keywords");
    const curOgImage = extractMetaTagContent(head, "property", "og:image");

    const h1Match = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
    const h1Text = h1Match ? stripTags(h1Match[1]) : "";

    const urlPath = toUrlPath(rel);
    const defaultCanonical = rel.startsWith("web-development/")
      ? `${SITE_URL}/services/${urlPath.slice(1)}`
      : `${SITE_URL}${urlPath}`;
    const canonicalUrl = override.canonical || defaultCanonical;

    const finalTitle = override.title || decodeEntities(curTitle) || `${h1Text || "GlobalMarco"} | GlobalMarco`;
    let finalDesc = override.description || decodeEntities(curDesc);
    if (!finalDesc) {
      finalDesc = `Explore ${h1Text || finalTitle.replace(/\s*\|\s*GlobalMarco.*$/i, "")} from GlobalMarco — verified B2B data and software solutions.`;
    }
    const finalKeywords = override.keywords || decodeEntities(curKeywords);
    const noindex = isNoindexPage(rel);
    const finalRobots =
      override.robots ||
      (noindex
        ? "noindex, follow"
        : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1");

    let finalOgImage = override.ogImage || toAbsoluteAssetUrl(curOgImage, full);
    if (!curOgImage && !override.ogImage) {
      const firstBodyImg = html
        .replace(/^[\s\S]*?<main\b/i, "<main")
        .match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i);
      if (firstBodyImg && !/logo-globalmarco/i.test(firstBodyImg[1])) {
        finalOgImage = toAbsoluteAssetUrl(firstBodyImg[1], full);
      } else {
        finalOgImage = ORG_INFO.defaultImage;
      }
    }

    const ogType = BLOG_POST_FIXES[rel] ? "article" : "website";
    const ogTitle = override.ogTitle || finalTitle;

    head = removeHeadTag(head, /<title[^>]*>[\s\S]*?<\/title>\s*/gi);
    head = removeHeadTag(head, /<meta[^>]+name=["'](?:description|robots|keywords|twitter:[^"']+)["'][^>]*>\s*/gi);
    head = removeHeadTag(head, /<meta[^>]+property=["'](?:og:[^"']+|twitter:[^"']+)["'][^>]*>\s*/gi);
    head = removeHeadTag(head, /<meta[^>]+itemprop=["'][^"']+["'][^>]*>\s*/gi);
    head = removeHeadTag(head, /<link[^>]+rel=["'](?:canonical|prev|next)["'][^>]*>\s*/gi);
    head = removeHeadTag(head, /<!--\s*(?:Facebook|Twitter|Google\s*\/\s*Search Engine|Meta Tags Generated)[^>]*-->\s*/gi);

    const seoBlockLines = [
      `  <!-- SEO Meta (GlobalMarco) -->`,
      `  <title>${escapeAttr(finalTitle)}</title>`,
      `  <meta name="description" content="${escapeAttr(finalDesc)}">`,
      `  <meta name="robots" content="${escapeAttr(finalRobots)}">`,
      `  <link rel="canonical" href="${escapeAttr(canonicalUrl)}">`,
    ];
    if (override.prevUrl) seoBlockLines.push(`  <link rel="prev" href="${escapeAttr(override.prevUrl)}">`);
    if (override.nextUrl) seoBlockLines.push(`  <link rel="next" href="${escapeAttr(override.nextUrl)}">`);
    if (finalKeywords) seoBlockLines.push(`  <meta name="keywords" content="${escapeAttr(finalKeywords)}">`);
    seoBlockLines.push(
      `  <meta property="og:locale" content="en_US">`,
      `  <meta property="og:site_name" content="GlobalMarco">`,
      `  <meta property="og:type" content="${ogType}">`,
      `  <meta property="og:url" content="${escapeAttr(canonicalUrl)}">`,
      `  <meta property="og:title" content="${escapeAttr(ogTitle)}">`,
      `  <meta property="og:description" content="${escapeAttr(finalDesc)}">`,
      `  <meta property="og:image" content="${escapeAttr(finalOgImage)}">`,
      `  <meta name="twitter:card" content="summary_large_image">`,
      `  <meta name="twitter:domain" content="globalmarco.com">`,
      `  <meta name="twitter:url" content="${escapeAttr(canonicalUrl)}">`,
      `  <meta name="twitter:title" content="${escapeAttr(ogTitle)}">`,
      `  <meta name="twitter:description" content="${escapeAttr(finalDesc)}">`,
      `  <meta name="twitter:image" content="${escapeAttr(finalOgImage)}">`,
      `  <!-- /SEO Meta (GlobalMarco) -->`,
    );

    if (/<meta[^>]+name=["']viewport["'][^>]*>/i.test(head)) {
      head = head.replace(
        /(<meta[^>]+name=["']viewport["'][^>]*>\s*)/i,
        `$1${seoBlockLines.join("\n")}\n`,
      );
    } else {
      head = `\n${seoBlockLines.join("\n")}\n${head}`;
    }

    if (!noindex) {
      const ldBlock = buildSeoJsonLd(rel, html, full, canonicalUrl, finalTitle, finalDesc, finalOgImage, h1Text);
      if (ldBlock) {
        head = `${head.trimEnd()}\n${ldBlock}\n`;
      }
    }

    html = html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i, `<head>${head}</head>`);
  }

  html = optimizeImages(html, full, rel);

  if (html !== original) {
    await fs.writeFile(full, html, "utf8");
    modifiedCount++;
  }
}

console.log(`Processed ${files.length} HTML files. Modified ${modifiedCount} files.`);
