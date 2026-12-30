import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = process.argv[2];
const outputDirectory = path.join(repoRoot, "dist", target ?? "");

const siteUrls = {
  portfolio: getSiteUrl(
    process.env.PORTFOLIO_SITE_URL,
    "https://haseebtech-portfolio.vercel.app",
    "PORTFOLIO_SITE_URL",
  ),
  admin: getSiteUrl(
    process.env.ADMIN_SITE_URL,
    "https://haseebtech-admin.vercel.app",
    "ADMIN_SITE_URL",
  ),
};

function getSiteUrl(value, fallback, variableName) {
  try {
    const url = new URL(value || fallback);
    if (url.protocol !== "https:" || url.username || url.password) {
      throw new Error();
    }
    return url.origin;
  } catch {
    throw new Error(`${variableName} must be a valid HTTPS URL.`);
  }
}

function copyFile(source, destination = source) {
  const destinationPath = path.join(outputDirectory, destination);
  mkdirSync(path.dirname(destinationPath), { recursive: true });
  copyFileSync(path.join(repoRoot, source), destinationPath);
}

function copyImages(sourceDirectory, destinationDirectory = sourceDirectory) {
  const sourcePath = path.join(repoRoot, sourceDirectory);
  for (const entry of readdirSync(sourcePath, { withFileTypes: true })) {
    const source = path.join(sourceDirectory, entry.name);
    const destination = path.join(destinationDirectory, entry.name);
    if (entry.isDirectory()) {
      copyImages(source, destination);
    } else if (/\.(avif|gif|jpe?g|png|svg|webp)$/i.test(entry.name)) {
      copyFile(source, destination);
    }
  }
}

if (target !== "portfolio" && target !== "admin") {
  throw new Error('Choose a build target: "portfolio" or "admin".');
}

mkdirSync(outputDirectory, { recursive: true });
copyFile("supabase-config.js");
copyImages("assets");

if (target === "portfolio") {
  for (const file of ["index.html", "services.html", "styles.css", "script.js", "booking-chat.js"]) {
    copyFile(file);
  }

  const indexPath = path.join(outputDirectory, "index.html");
  const indexHtml = readFileSync(indexPath, "utf8");
  const adminLink = '<a href="admin.html">Admin</a>';
  if (!indexHtml.includes(adminLink)) {
    throw new Error("Could not find the portfolio admin link to update.");
  }
  const updatedIndex = indexHtml.replace(
    adminLink,
    `<a href="${siteUrls.admin}/">Admin</a>`,
  );
  writeFileSync(indexPath, updatedIndex);
} else {
  for (const file of ["admin.css", "admin.js", "meeting-metrics.js", "styles.css", "supabase/SETUP.md"]) {
    copyFile(file);
  }
  copyFile("admin.html", "index.html");

  const indexPath = path.join(outputDirectory, "index.html");
  const indexHtml = readFileSync(indexPath, "utf8");
  if (!indexHtml.includes('href="index.html"')) {
    throw new Error("Could not find the admin links to update.");
  }
  const updatedIndex = indexHtml.replace(
    /href="index\.html"/g,
    `href="${siteUrls.portfolio}/"`,
  );
  writeFileSync(indexPath, updatedIndex);
}
