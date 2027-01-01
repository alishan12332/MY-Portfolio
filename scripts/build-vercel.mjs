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
copyFile("public/favicon.svg", "favicon.svg");
copyFile("src/lib/supabase.js");
copyImages("src/assets/profile", "assets/profile");
copyImages("src/assets/projects", "assets");

if (target === "portfolio") {
  for (const [source, destination] of [
    ["public/index.html", "index.html"],
    ["public/services.html", "services.html"],
    ["public/feedback.html", "feedback.html"],
    ["src/styles/styles.css", "src/styles/styles.css"],
    ["src/sections/script.js", "src/sections/script.js"],
    ["src/sections/feedback.js", "src/sections/feedback.js"],
    ["src/sections/booking-chat.js", "src/sections/booking-chat.js"],
    ["src/components/navigation.js", "src/components/navigation.js"],
    ["src/lib/project-categories.js", "src/lib/project-categories.js"],
    ["src/lib/portfolio-appearance.js", "src/lib/portfolio-appearance.js"],
    ["src/lib/adsense-sites.js", "src/lib/adsense-sites.js"],
    ["src/lib/contact-email.js", "src/lib/contact-email.js"],
    ["public/assets/videos/devices.mp4", "assets/videos/devices.mp4"],
    ["public/assets/videos/mobile-shopping.mp4", "assets/videos/mobile-shopping.mp4"],
    ["public/assets/videos/tablet-browsing.mp4", "assets/videos/tablet-browsing.mp4"],
    ["public/assets/videos/poster.jpg", "assets/videos/poster.jpg"],
  ]) {
    copyFile(source, destination);
  }
} else {
  for (const [source, destination] of [
    ["src/styles/admin.css", "src/styles/admin.css"],
    ["src/admin/admin.js", "src/admin/admin.js"],
    ["src/admin/adsense-site-cards.js", "src/admin/adsense-site-cards.js"],
    ["src/admin/adsense-sites-page.js", "src/admin/adsense-sites-page.js"],
    ["src/lib/adsense-sites.js", "src/lib/adsense-sites.js"],
    ["src/lib/portfolio-appearance.js", "src/lib/portfolio-appearance.js"],
    ["src/lib/admin-inbox.js", "src/lib/admin-inbox.js"],
    ["src/lib/contact-email.js", "src/lib/contact-email.js"],
    ["src/lib/meeting-metrics.js", "src/lib/meeting-metrics.js"],
    ["src/styles/styles.css", "src/styles/styles.css"],
    ["supabase/SETUP.md", "supabase/SETUP.md"],
  ]) {
    copyFile(source, destination);
  }
  copyFile("public/admin.html", "index.html");
  copyFile("public/admin.html", "admin.html");
  copyFile("public/adsense-sites.html", "adsense-sites.html");

  const indexPath = path.join(outputDirectory, "index.html");
  const indexHtml = readFileSync(indexPath, "utf8");
  if (!indexHtml.includes('href="index.html"')) {
    throw new Error("Could not find the admin links to update.");
  }
  for (const file of ["index.html", "admin.html", "adsense-sites.html"]) {
    const pagePath = path.join(outputDirectory, file);
    const html = readFileSync(pagePath, "utf8");
    const updatedHtml = html
      .replaceAll("../src/assets/projects/", "assets/")
      .replaceAll("../src/assets/profile/", "assets/profile/")
      .replaceAll("../src/", "src/")
      .replaceAll("../supabase/", "supabase/")
      .replace(/href="index\.html"/g, `href="${siteUrls.portfolio}/"`);
    writeFileSync(pagePath, updatedHtml);
  }
}

if (target === "portfolio") {
  for (const file of ["index.html", "services.html", "feedback.html"]) {
    const pagePath = path.join(outputDirectory, file);
    const html = readFileSync(pagePath, "utf8");
    const updatedHtml = html
      .replaceAll("../src/assets/projects/", "assets/")
      .replaceAll("../src/assets/profile/", "assets/profile/")
      .replaceAll("../src/", "src/");
    writeFileSync(pagePath, updatedHtml);
  }
}
