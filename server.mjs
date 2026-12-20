import "dotenv/config";
import express from "express";
import nodemailer from "nodemailer";
import fs from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();

const port = Number.parseInt(process.env.PORT || "4173", 10);
const siteRoot = path.join(__dirname, "site");
const siteName = process.env.SITE_NAME || "GlobalMarco";
const senderEmail = process.env.SMTP_USER || "info@globalmarco.com";
const recipients = (process.env.CONTACT_RECIPIENTS ||
  "info@globalmarco.com")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtpout.secureserver.net",
  port: Number.parseInt(process.env.SMTP_PORT || "465", 10),
  secure: (process.env.SMTP_SECURE || "true").toLowerCase() === "true",
  auth: {
    user: senderEmail,
    pass: process.env.SMTP_PASS || "",
  },
});

app.disable("x-powered-by");

// Lightweight gzip/brotli response compression using Node's built-in zlib
const COMPRESSIBLE_RE = /^(text\/|application\/(javascript|json|xml|xhtml\+xml)|image\/svg\+xml)/i;
app.use((req, res, next) => {
  const acceptEncoding = String(req.headers["accept-encoding"] || "");
  if (!/\b(br|gzip)\b/i.test(acceptEncoding)) {
    next();
    return;
  }

  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);
  const chunks = [];
  let bypassed = false;

  function shouldCompress() {
    if (res.headersSent) return false;
    if (res.getHeader("Content-Encoding")) return false;
    const ct = String(res.getHeader("Content-Type") || "");
    return COMPRESSIBLE_RE.test(ct);
  }

  res.write = (chunk, encoding, cb) => {
    if (bypassed) return origWrite(chunk, encoding, cb);
    if (chunk) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding || "utf8"));
    }
    if (typeof encoding === "function") encoding();
    else if (typeof cb === "function") cb();
    return true;
  };

  res.end = (chunk, encoding, cb) => {
    if (bypassed) return origEnd(chunk, encoding, cb);
    if (chunk) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding || "utf8"));
    }
    const body = Buffer.concat(chunks);
    if (body.length < 1024 || !shouldCompress()) {
      bypassed = true;
      if (body.length > 0 && !res.headersSent) {
        res.setHeader("Content-Length", body.length);
      }
      return origEnd(body, typeof encoding === "function" ? encoding : cb);
    }

    const useBr = /\bbr\b/i.test(acceptEncoding);
    const compressed = useBr ? zlib.brotliCompressSync(body) : zlib.gzipSync(body);
    res.setHeader("Content-Encoding", useBr ? "br" : "gzip");
    res.setHeader("Vary", "Accept-Encoding");
    res.setHeader("Content-Length", compressed.length);
    bypassed = true;
    return origEnd(compressed, typeof encoding === "function" ? encoding : cb);
  };

  next();
});

// Security, caching, and indexing-control headers
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  if (req.path.startsWith("/api/") || req.path.startsWith("/_external/")) {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
  } else if (req.path.startsWith("/search") || req.path.startsWith("/index-2")) {
    res.setHeader("X-Robots-Tag", "noindex, follow");
  }

  if (req.path.startsWith("/assets/") || req.path.startsWith("/_external/")) {
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  } else if (req.path.startsWith("/api/")) {
    res.setHeader("Cache-Control", "no-store");
  } else if (req.path === "/sitemap.xml" || req.path === "/robots.txt") {
    res.setHeader("Cache-Control", "public, max-age=3600, must-revalidate");
  } else {
    res.setHeader("Cache-Control", "public, max-age=300, must-revalidate");
  }

  next();
});

// 301 Redirects for legacy / duplicate routes to canonical URLs
const LEGACY_PREFIX_REDIRECTS = [
  ["/services/ai-development-automation/rpa-business-process-automation", "/services/rpa-business-process-automation"],
  ["/ai-development-automation/rpa-business-process-automation", "/services/rpa-business-process-automation"],
  ["/ai-development-automation", "/services/ai-development-automation"],
  ["/custom-software-development", "/services/custom-software-development"],
  ["/erp-crm-development-services", "/services/erp-crm-development-services"],
  ["/mobile-app-development", "/services/mobile-app-development"],
  ["/web-development", "/services/web-development"],
];

app.use((req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    next();
    return;
  }

  const reqPath = req.path;
  const query = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";

  if (reqPath === "/index-2" || reqPath.startsWith("/index-2/")) {
    res.redirect(301, `/${query}`);
    return;
  }

  if (reqPath === "/fortune-contacts-reviews" || reqPath.startsWith("/fortune-contacts-reviews/")) {
    const rest = reqPath.slice("/fortune-contacts-reviews".length);
    res.redirect(301, `/reviews${rest || "/"}${query}`);
    return;
  }

  for (const [prefix, target] of LEGACY_PREFIX_REDIRECTS) {
    if (reqPath === prefix || reqPath.startsWith(`${prefix}/`)) {
      const rest = reqPath.slice(prefix.length).replace(/index\.html$/i, "");
      const destination = `${target}${rest || "/"}`.replace(/\/{2,}/g, "/");
      res.redirect(301, `${destination}${query}`);
      return;
    }
  }

  next();
});

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

function normalizeFieldKey(value) {
  return String(value || "")
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^./, (char) => char.toUpperCase());
}

function collectFields(body) {
  const rawFields =
    body && typeof body.fields === "object" && body.fields !== null ? body.fields : body;
  const fields = [];

  for (const [key, value] of Object.entries(rawFields || {})) {
    const trimmedValue = String(value ?? "").trim();
    if (!trimmedValue) {
      continue;
    }
    fields.push({
      key: normalizeFieldKey(key),
      value: trimmedValue,
    });
  }

  return fields;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildEmailContent(payloadFields, pageTitle, pageUrl) {
  const textLines = [
    `New enquiry from ${siteName}`,
    "",
    `Page title: ${pageTitle}`,
    `Page URL: ${pageUrl}`,
    "",
    "Submitted fields:",
    ...payloadFields.map((field) => `${field.key}: ${field.value}`),
  ];

  const htmlRows = payloadFields
    .map(
      (field) =>
        `<tr><td style="padding:8px 12px;border:1px solid #dbe2ea;font-weight:700;">${escapeHtml(field.key)}</td><td style="padding:8px 12px;border:1px solid #dbe2ea;">${escapeHtml(field.value)}</td></tr>`,
    )
    .join("");

  const html = `
    <div style="font-family:Arial,sans-serif;color:#222;">
      <h2 style="margin-bottom:8px;">New enquiry from ${escapeHtml(siteName)}</h2>
      <p style="margin:4px 0;"><strong>Page title:</strong> ${escapeHtml(pageTitle)}</p>
      <p style="margin:4px 0 16px;"><strong>Page URL:</strong> ${escapeHtml(pageUrl)}</p>
      <table style="border-collapse:collapse;width:100%;max-width:720px;">
        <tbody>${htmlRows}</tbody>
      </table>
    </div>
  `;

  return {
    text: textLines.join("\n"),
    html,
  };
}

const submissionsFile = path.join(__dirname, "data", "contact-submissions.jsonl");

async function saveSubmissionFallback(pageTitle, pageUrl, payloadFields) {
  await fs.mkdir(path.dirname(submissionsFile), { recursive: true });
  const entry = {
    receivedAt: new Date().toISOString(),
    pageTitle,
    pageUrl,
    fields: Object.fromEntries(payloadFields.map((field) => [field.key, field.value])),
  };
  await fs.appendFile(submissionsFile, `${JSON.stringify(entry)}\n`, "utf8");
}

app.post("/api/contact", async (req, res) => {
  const pageTitle = String(req.body.pageTitle || `${siteName} enquiry`).trim();
  const pageUrl = String(req.body.pageUrl || "").trim();
  const payloadFields = collectFields(req.body);

  if (!payloadFields.length) {
    res.status(400).json({ ok: false, error: "No form data provided." });
    return;
  }

  const replyToField = payloadFields.find((field) => field.key.toLowerCase() === "email");
  const subjectField = payloadFields.find((field) => field.key.toLowerCase() === "subject");
  const emailContent = buildEmailContent(payloadFields, pageTitle, pageUrl);

  if (!process.env.SMTP_PASS) {
    try {
      await saveSubmissionFallback(pageTitle, pageUrl, payloadFields);
      res.json({ ok: true, stored: true });
      return;
    } catch (error) {
      console.error("Failed to store contact form submission:", error);
      res.status(500).json({ ok: false, error: "Unable to save your enquiry right now." });
      return;
    }
  }

  try {
    await transporter.sendMail({
      from: `${siteName} <${senderEmail}>`,
      to: recipients,
      replyTo: replyToField ? replyToField.value : undefined,
      subject: subjectField ? `${siteName}: ${subjectField.value}` : `${siteName} website enquiry`,
      text: emailContent.text,
      html: emailContent.html,
    });

    res.json({ ok: true });
  } catch (error) {
    console.error("Failed to send contact form email:", error);

    try {
      await saveSubmissionFallback(pageTitle, pageUrl, payloadFields);
      res.json({ ok: true, stored: true });
    } catch (storeError) {
      console.error("Failed to store contact form submission after SMTP error:", storeError);
      res.status(500).json({ ok: false, error: "Failed to send email." });
    }
  }
});

app.use(express.static(siteRoot, { maxAge: 0 }));

app.use(async (req, res, next) => {
  if (req.path.startsWith("/api/")) {
    next();
    return;
  }

  const normalizedPath = req.path.replace(/^\/+/, "");
  const candidates = [
    path.join(siteRoot, normalizedPath),
    path.join(siteRoot, normalizedPath, "index.html"),
  ];

  for (const candidate of candidates) {
    try {
      const stats = await fs.stat(candidate);
      if (stats.isFile()) {
        res.sendFile(candidate);
        return;
      }
    } catch {
      // Continue to the next candidate.
    }
  }

  next();
});

app.use(async (req, res) => {
  const notFoundPage = path.join(siteRoot, "404.html");
  try {
    await fs.access(notFoundPage);
    res.status(404).sendFile(notFoundPage);
  } catch {
    res.status(404).send("Not found");
  }
});

app.listen(port, () => {
  console.log(`${siteName} server running at http://127.0.0.1:${port}/`);
  transporter.verify().then(
    () => {
      console.log("SMTP connection verified.");
    },
    (error) => {
      console.warn("SMTP verification failed:", error.message);
    },
  );
});
