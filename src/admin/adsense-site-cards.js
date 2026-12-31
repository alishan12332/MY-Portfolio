import { ADSENSE_SITE_STATUSES } from "../lib/adsense-sites.js?v=20261231-1";

const statusLabels = Object.fromEntries(
  [
    ...ADSENSE_SITE_STATUSES,
    { value: "not_found", label: "Not found in connected Google account" }
  ].map(({ value, label }) => [value, label])
);

const statusIcons = {
  ready: "check_circle",
  getting_ready: "hourglass_top",
  requires_review: "rate_review",
  needs_attention: "error",
  not_found: "help"
};

export function createAdsenseSiteCard(site, onDelete) {
  const item = document.createElement("article");
  item.className = "adsense-site-item";

  const header = document.createElement("div");
  header.className = "adsense-site-header";
  const identity = document.createElement("div");
  identity.className = "adsense-site-identity";
  const siteIcon = document.createElement("span");
  siteIcon.className = "adsense-site-icon material-symbols-rounded";
  siteIcon.setAttribute("aria-hidden", "true");
  siteIcon.textContent = "language";

  const heading = document.createElement("div");
  heading.className = "adsense-site-heading";
  const link = document.createElement("a");
  link.className = "adsense-site-link";
  link.href = site.website_url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = site.website_url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const source = document.createElement("p");
  source.textContent = site.source === "google" ? "Google AdSense site" : "Not synced with Google";
  heading.append(link, source);
  identity.append(siteIcon, heading);

  const status = document.createElement("span");
  status.className = "adsense-site-status";
  const statusValue = site.source === "google" ? site.approval_status : "unsynced";
  status.dataset.status = statusValue;
  const statusIcon = document.createElement("span");
  statusIcon.className = "material-symbols-rounded";
  statusIcon.setAttribute("aria-hidden", "true");
  statusIcon.textContent = statusIcons[statusValue] || "sync_problem";
  const statusText = document.createElement("span");
  statusText.textContent = site.source === "google"
    ? statusLabels[site.approval_status] || site.approval_status
    : "Awaiting Google sync";
  status.append(statusIcon, statusText);
  header.append(identity, status);
  item.append(header);

  const meta = document.createElement("p");
  meta.className = "adsense-site-meta";
  const metaIcon = document.createElement("span");
  metaIcon.className = "material-symbols-rounded";
  metaIcon.setAttribute("aria-hidden", "true");
  metaIcon.textContent = site.source === "google" ? "sync" : "info";
  const metaText = document.createElement("span");
  metaText.textContent = site.source === "google"
    ? site.last_synced_at
      ? `Last synced ${new Date(site.last_synced_at).toLocaleString()}`
      : "Imported from Google AdSense"
    : "This record is excluded from the public Ready count.";
  meta.append(metaIcon, metaText);
  item.append(meta);

  if (site.source !== "google" && onDelete) {
    const actions = document.createElement("div");
    actions.className = "adsense-site-controls";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "admin-delete-button";
    remove.textContent = "Delete unsynced record";
    remove.addEventListener("click", () => onDelete(site, remove));
    actions.append(remove);
    item.append(actions);
  }

  return item;
}
