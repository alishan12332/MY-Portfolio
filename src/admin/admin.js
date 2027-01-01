import {
  canDeleteRepliedContactRequest,
  canDeleteCompletedMeeting,
  countPendingReviews,
  countScheduledMeetings,
  getMeetingStatusLabel
} from "../lib/meeting-metrics.js?v=20261230-3";
import {
  getAdsenseReadySiteCount,
  getAdsenseSitePreview
} from "../lib/adsense-sites.js?v=20261231-1";
import { createAdsenseSiteCard } from "./adsense-site-cards.js?v=20261231-1";
import { normalizeContactEmail } from "../lib/contact-email.js?v=20261231-1";
import {
  DEFAULT_PORTFOLIO_APPEARANCE,
  getPortfolioAppearance,
  normalizePortfolioGradientColors,
  normalizePortfolioImageUrl,
  normalizePortfolioTheme
} from "../lib/portfolio-appearance.js?v=20270102-2";
import {
  filterContactRequests,
  filterMeetingBookings
} from "../lib/admin-inbox.js?v=20270101-1";

const adminConfig = window.PORTFOLIO_SUPABASE_CONFIG;
const adminMessage = document.querySelector("#admin-message");
const setupPanel = document.querySelector("#backend-setup");
const loginPanel = document.querySelector("#login-panel");
const dashboard = document.querySelector("#admin-dashboard");
const projectForm = document.querySelector("#project-form");
const projectList = document.querySelector("#admin-project-list");
const adsenseSiteList = document.querySelector("#adsense-site-list");
const adsenseSiteViewAll = document.querySelector("#adsense-site-view-all");
const adsenseSitesMessage = document.querySelector("#adsense-sites-message");
const adminAdsenseReadyCount = document.querySelector("#admin-adsense-ready-count");
const adsenseGoogleConnection = document.querySelector("#adsense-google-connection");
const connectAdsenseGoogleButton = document.querySelector("#connect-adsense-google");
const syncAdsenseGoogleButton = document.querySelector("#sync-adsense-google");
const testimonialForm = document.querySelector("#testimonial-admin-form");
const testimonialList = document.querySelector("#testimonial-admin-list");
const testimonialMessage = document.querySelector("#testimonial-admin-message");
const clearTestimonialFormButton = document.querySelector("#clear-testimonial-form");
const requestList = document.querySelector("#admin-request-list");
const requestMessage = document.querySelector("#admin-request-message");
const refreshRequestsButton = document.querySelector("#refresh-requests-button");
const requestSearch = document.querySelector("#request-search");
const requestStatusFilter = document.querySelector("#request-status-filter");
const requestResultsSummary = document.querySelector("#request-results-summary");
const requestDetailsDialog = document.querySelector("#request-details-dialog");
const emailSentToast = document.querySelector("#email-sent-toast");
const emailSentToastMessage = document.querySelector("#email-sent-toast-message");
const emailSentToastClose = document.querySelector("#email-sent-toast-close");
const clientContactCount = document.querySelector("#clients-contact-count");
const clientPendingReviewsCount = document.querySelector("#clients-pending-reviews-count");
const clientScheduledMeetingsCount = document.querySelector("#clients-scheduled-meetings-count");
const clientProjectCount = document.querySelector("#clients-project-count");
const clientOrderForm = document.querySelector("#client-order-form");
const clientOrderList = document.querySelector("#client-order-list");
const clientOrdersMessage = document.querySelector("#client-orders-message");
const refreshClientOrdersButton = document.querySelector("#refresh-client-orders");
const meetingSettingsToggle = document.querySelector("#meeting-auto-scheduling");
const meetingSettingsStatus = document.querySelector("#meeting-settings-status");
const meetingScheduleSummary = document.querySelector("#meeting-schedule-summary");
const saveMeetingSettingsButton = document.querySelector("#save-meeting-settings");
const meetingBookingList = document.querySelector("#meeting-booking-list");
const meetingBookingsMessage = document.querySelector("#meeting-bookings-message");
const refreshMeetingsButton = document.querySelector("#refresh-meetings-button");
const meetingSearch = document.querySelector("#meeting-search");
const meetingStatusFilter = document.querySelector("#meeting-status-filter");
const meetingResultsSummary = document.querySelector("#meeting-results-summary");
const contactEmailForm = document.querySelector("#contact-email-settings-form");
const contactEmailSettingsStatus = document.querySelector("#contact-email-settings-status");
const portfolioAppearanceForm = document.querySelector("#portfolio-appearance-form");
const portfolioThemeSelect = document.querySelector("#portfolio-theme-select");
const portfolioThemePreview = document.querySelector("#portfolio-theme-preview");
const portfolioGradientEnabled = document.querySelector("#portfolio-gradient-enabled");
const portfolioGradientInputs = document.querySelector("#portfolio-gradient-inputs");
const portfolioGradientColor1 = document.querySelector("#portfolio-gradient-color-1");
const portfolioGradientColor2 = document.querySelector("#portfolio-gradient-color-2");
const portfolioGradientThirdEnabled = document.querySelector("#portfolio-gradient-third-enabled");
const portfolioGradientColor3Field = document.querySelector("#portfolio-gradient-color-3-field");
const portfolioGradientColor3 = document.querySelector("#portfolio-gradient-color-3");
const portfolioGradientFields = [
  portfolioGradientEnabled,
  portfolioGradientColor1,
  portfolioGradientColor2,
  portfolioGradientThirdEnabled,
  portfolioGradientColor3
];
const portfolioHeroImageSelect = document.querySelector("#portfolio-hero-image-select");
const portfolioHeroImageFile = document.querySelector("#portfolio-hero-image-file");
const portfolioHeroImagePreview = document.querySelector("#portfolio-hero-image-preview");
const portfolioAppearanceStatus = document.querySelector("#portfolio-appearance-status");
let adminSupabase;
let savedProjects = [];
let contactRequests = [];
let meetingBookings = [];
let clientOrders = [];
let adsenseSites = [];
let adsenseGoogleConnected = false;
let clientTestimonials = [];
let emailSentToastTimer;
let portfolioHeroPreviewObjectUrl = "";
let portfolioGradientStorageAvailable = true;
const bundledHeroImages = [
  { label: "LinkedIn portrait (PNG)", value: "assets/profile/haseeb-linkedin.png" },
  { label: "LinkedIn portrait (JPG)", value: "assets/profile/haseeb-linkedin.jpg" },
  { label: "Sharp portrait (JPG)", value: "assets/profile/haseeb-linkedin-sharp.jpg" },
  { label: "Noisora hero image", value: "assets/noisora/noisora-hero.png" },
  { label: "Noisora logo", value: "assets/noisora/noisora-wordmark.png" },
  { label: "Noisora app image", value: "assets/noisora/noisora.png" },
  { label: "WorkWise project image", value: "assets/workwise/workwise-post.jpg" },
  { label: "WorkWise app icon", value: "assets/workwise/workwise-app-icon.png" },
  { label: "WorkWise Play image", value: "assets/workwise/workwise-play.png" },
  { label: "WorkWise Play listing", value: "assets/workwise/workwise-play-listing.png" },
  { label: "POS Five Liard preview", value: "assets/pos-five-liard-preview.jpg" },
  { label: "QR Punch", value: "assets/ess/qr-punch.png" },
  { label: "Manual Punch", value: "assets/ess/manual-punch.png" },
  { label: "FlowWise app image", value: "assets/ess/flowwise-play.png" },
  { label: "FlowWise Play listing", value: "assets/ess/flowwise-play-listing.png" },
  { label: "FlowWise app icon", value: "assets/ess/flowwise-app-icon.png" },
  { label: "Face Attendance", value: "assets/ess/face-attendance.png" },
  { label: "Attendance terminal", value: "assets/ess/attendance-terminal.png" },
  { label: "Dawacare preview", value: "assets/dawacare-preview.jpg" }
];

function showEmailSentToast(message) {
  window.clearTimeout(emailSentToastTimer);
  emailSentToastMessage.textContent = message;
  emailSentToast.hidden = false;
  requestAnimationFrame(() => emailSentToast.classList.add("is-visible"));
  emailSentToastTimer = window.setTimeout(() => {
    emailSentToast.classList.remove("is-visible");
    window.setTimeout(() => {
      emailSentToast.hidden = true;
    }, 180);
  }, 6500);
}

function dismissEmailSentToast() {
  window.clearTimeout(emailSentToastTimer);
  emailSentToast.classList.remove("is-visible");
  window.setTimeout(() => {
    emailSentToast.hidden = true;
  }, 180);
}

emailSentToastClose.addEventListener("click", dismissEmailSentToast);

function setAdminMessage(message, kind) {
  adminMessage.textContent = message;
  adminMessage.dataset.kind = kind || "info";
  adminMessage.hidden = !message;
}

function escapeAdminHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function storageObjectPath(imageUrl) {
  if (typeof imageUrl !== "string") return "";
  try {
    const path = new URL(imageUrl).pathname;
    const prefix = "/storage/v1/object/public/portfolio-projects/";
    return path.startsWith(prefix) ? decodeURIComponent(path.slice(prefix.length)) : "";
  } catch {
    return "";
  }
}

function clearProjectForm() {
  projectForm.reset();
  projectForm.elements.id.value = "";
  projectForm.elements.slug.value = "";
  projectForm.elements.published.checked = true;
  projectForm.elements.sort_order.value = "0";
  setProjectFormHeading("Add a project");
}

function setProjectFormHeading(label) {
  const heading = document.querySelector("#project-form-heading");
  const icon = heading.querySelector(".admin-panel-icon");
  heading.replaceChildren(icon, document.createTextNode(label));
}

function setProjectForm(project) {
  projectForm.elements.id.value = project.id;
  projectForm.elements.slug.value = project.slug;
  projectForm.elements.title.value = project.title || "";
  projectForm.elements.description.value = project.description || "";
  projectForm.elements.project_type.value = project.project_type;
  projectForm.elements.category.value = project.category;
  const serviceCategorySelect = projectForm.elements.category_label;
  if (project.category_label && ![...serviceCategorySelect.options].some((option) => option.value === project.category_label)) {
    const customCategory = document.createElement("option");
    customCategory.value = project.category_label;
    customCategory.textContent = project.category_label;
    serviceCategorySelect.append(customCategory);
  }
  serviceCategorySelect.value = project.category_label || "";
  projectForm.elements.company.value = project.company || "";
  projectForm.elements.image_url.value = project.image_url || "";
  projectForm.elements.image_alt.value = project.image_alt || "";
  projectForm.elements.live_url.value = project.live_url || "";
  projectForm.elements.store_url.value = project.store_url || "";
  projectForm.elements.status.value = project.status || "";
  projectForm.elements.tags.value = Array.isArray(project.tags) ? project.tags.join(", ") : "";
  projectForm.elements.sort_order.value = String(project.sort_order ?? 0);
  projectForm.elements.published.checked = Boolean(project.published);
  projectForm.elements.image_file.value = "";
  setProjectFormHeading("Edit project");
  projectForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderSavedProjects(projects) {
  projectList.replaceChildren();
  if (!projects.length) {
    const empty = document.createElement("p");
    empty.className = "admin-empty-list";
    empty.textContent = "No projects have been added yet.";
    projectList.append(empty);
    return;
  }

  projects.forEach((project) => {
    const item = document.createElement("article");
    item.className = "admin-project-item";
    const details = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = project.title;
    const subtitle = document.createElement("p");
    subtitle.textContent = [
      project.project_type === "company" ? "Company" : "Personal",
      { mobile: "Mobile", adsense: "AdSense readiness", web: "Web" }[project.category] || "Web",
      project.category_label,
      project.published ? "Published" : "Draft"
    ].filter(Boolean).join(" · ");
    details.append(title, subtitle);

    const actions = document.createElement("div");
    actions.className = "admin-project-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => setProjectForm(project));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "admin-delete-button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteProject(project));
    actions.append(edit, remove);
    item.append(details, actions);
    projectList.append(item);
  });
}

async function loadSavedProjects() {
  const { data, error } = await adminSupabase
    .from("projects")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  savedProjects = data;
  renderSavedProjects(savedProjects);
  clientProjectCount.textContent = String(savedProjects.length);
}

function setAdsenseSitesMessage(message, kind = "") {
  adsenseSitesMessage.textContent = message;
  adsenseSitesMessage.dataset.kind = kind;
}

function setContactEmailSettingsMessage(message, kind = "") {
  contactEmailSettingsStatus.textContent = message;
  contactEmailSettingsStatus.dataset.kind = kind;
}

async function loadContactEmailSetting() {
  try {
    const { data, error } = await adminSupabase
      .from("portfolio_settings")
      .select("contact_email")
      .eq("id", 1)
      .single();
    if (error) throw error;
    contactEmailForm.elements.contact_email.value = normalizeContactEmail(data.contact_email);
    setContactEmailSettingsMessage("Current public email loaded.", "success");
  } catch (error) {
    setContactEmailSettingsMessage(
      `Could not load the public contact email. Apply the portfolio contact email migration, then refresh. Details: ${error.message || error}`,
      "error"
    );
  }
}

function setPortfolioAppearanceMessage(message, kind = "") {
  portfolioAppearanceStatus.textContent = message;
  portfolioAppearanceStatus.dataset.kind = kind;
}

function setPortfolioGradientStorageAvailable(available) {
  portfolioGradientStorageAvailable = available;
  portfolioGradientFields.forEach((field) => {
    field.disabled = !available;
  });
}

function isAbsoluteWebImageUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
}

function refreshPortfolioHeroPreview() {
  portfolioThemePreview.dataset.portfolioTheme = portfolioThemeSelect.value;
  const gradientColors = portfolioGradientEnabled.checked
    ? normalizePortfolioGradientColors([
      portfolioGradientColor1.value,
      portfolioGradientColor2.value,
      ...(portfolioGradientThirdEnabled.checked ? [portfolioGradientColor3.value] : [])
    ])
    : null;
  portfolioThemePreview.dataset.customGradient = String(Boolean(gradientColors));
  [
    ["--portfolio-gradient-color-1", gradientColors?.[0]],
    ["--portfolio-gradient-color-2", gradientColors?.[1]],
    ["--portfolio-gradient-color-3", gradientColors?.[2]]
  ].forEach(([property, value]) => {
    if (value) portfolioThemePreview.style.setProperty(property, value);
    else portfolioThemePreview.style.removeProperty(property);
  });
  if (portfolioHeroImageFile.files?.[0]) return;
  if (portfolioHeroPreviewObjectUrl) {
    URL.revokeObjectURL(portfolioHeroPreviewObjectUrl);
    portfolioHeroPreviewObjectUrl = "";
  }
  const imageUrl = normalizePortfolioImageUrl(portfolioHeroImageSelect.value);
  portfolioHeroImagePreview.src = new URL(imageUrl, window.location.href).href;
}

function populatePortfolioHeroImages(currentImageUrl = "") {
  const options = [...bundledHeroImages];
  const seen = new Set(options.map(({ value }) => value));

  savedProjects.forEach((project) => {
    const imageUrl = typeof project.image_url === "string" ? project.image_url.trim() : "";
    if (!imageUrl || !isAbsoluteWebImageUrl(imageUrl) || seen.has(imageUrl)) return;
    seen.add(imageUrl);
    options.push({
      label: `${project.title || "Saved project"} image`,
      value: imageUrl
    });
  });

  const selectedImageUrl = currentImageUrl || DEFAULT_PORTFOLIO_APPEARANCE.hero_image_url;
  if (!seen.has(selectedImageUrl)) {
    options.push({ label: "Current custom hero image", value: selectedImageUrl });
  }

  portfolioHeroImageSelect.replaceChildren();
  options.forEach(({ label, value }) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    portfolioHeroImageSelect.append(option);
  });
  portfolioHeroImageSelect.value = selectedImageUrl;
  refreshPortfolioHeroPreview();
}

function setPortfolioGradientControls(value) {
  const colors = normalizePortfolioGradientColors(value);
  portfolioGradientEnabled.checked = Boolean(colors);
  portfolioGradientInputs.hidden = !colors;
  portfolioGradientThirdEnabled.checked = colors?.length === 3;
  portfolioGradientColor3Field.hidden = !portfolioGradientThirdEnabled.checked;
  if (colors) {
    portfolioGradientColor1.value = colors[0];
    portfolioGradientColor2.value = colors[1];
    if (colors[2]) portfolioGradientColor3.value = colors[2];
  }
  refreshPortfolioHeroPreview();
}

async function loadPortfolioAppearanceSettings() {
  try {
    const appearance = await getPortfolioAppearance(adminSupabase);
    setPortfolioGradientStorageAvailable(appearance.gradient_storage_available);
    portfolioThemeSelect.value = appearance.theme_key;
    setPortfolioGradientControls(appearance.gradient_colors);
    populatePortfolioHeroImages(appearance.hero_image_url);
    setPortfolioAppearanceMessage(
      appearance.gradient_storage_available
        ? "Current site appearance loaded."
        : "Theme and hero loaded. Apply the custom gradient migration to enable the color picker.",
      appearance.gradient_storage_available ? "success" : "warning"
    );
  } catch (error) {
    populatePortfolioHeroImages();
    setPortfolioAppearanceMessage(
      `Could not load site appearance. Apply the portfolio appearance and custom gradient migrations if needed, then refresh. Details: ${error.message || error}`,
      "error"
    );
  }
}

async function savePortfolioAppearance(event) {
  event.preventDefault();
  const submitButton = portfolioAppearanceForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  let uploadedImageUrl = "";

  try {
    const themeKey = normalizePortfolioTheme(portfolioThemeSelect.value);
    const gradientColors = portfolioGradientStorageAvailable && portfolioGradientEnabled.checked
      ? normalizePortfolioGradientColors([
        portfolioGradientColor1.value,
        portfolioGradientColor2.value,
        ...(portfolioGradientThirdEnabled.checked ? [portfolioGradientColor3.value] : [])
      ])
      : null;
    const selectedImageUrl = normalizePortfolioImageUrl(portfolioHeroImageSelect.value);
    const file = portfolioHeroImageFile.files?.[0];
    uploadedImageUrl = await uploadProjectImage(file);
    const heroImageUrl = normalizePortfolioImageUrl(uploadedImageUrl || selectedImageUrl);
    const appearanceUpdate = {
      theme_key: themeKey,
      hero_image_url: heroImageUrl,
      updated_at: new Date().toISOString()
    };
    if (portfolioGradientStorageAvailable) appearanceUpdate.gradient_colors = gradientColors;
    const selectColumns = portfolioGradientStorageAvailable
      ? "theme_key, hero_image_url, gradient_colors"
      : "theme_key, hero_image_url";
    const { data, error } = await adminSupabase
      .from("portfolio_settings")
      .update(appearanceUpdate)
      .eq("id", 1)
      .select(selectColumns)
      .single();

    if (error) {
      const uploadedPath = storageObjectPath(uploadedImageUrl);
      if (uploadedPath) {
        const { error: cleanupError } = await adminSupabase.storage
          .from("portfolio-projects")
          .remove([uploadedPath]);
        if (cleanupError) {
          throw new Error(`${error.message}. The new hero image could not be removed: ${cleanupError.message}`);
        }
      }
      throw error;
    }

    const savedAppearance = {
      theme_key: normalizePortfolioTheme(data.theme_key),
      hero_image_url: normalizePortfolioImageUrl(data.hero_image_url),
      gradient_colors: normalizePortfolioGradientColors(data.gradient_colors),
      gradient_storage_available: portfolioGradientStorageAvailable
    };
    portfolioThemeSelect.value = savedAppearance.theme_key;
    setPortfolioGradientStorageAvailable(savedAppearance.gradient_storage_available);
    setPortfolioGradientControls(savedAppearance.gradient_colors);
    portfolioHeroImageFile.value = "";
    if (portfolioHeroPreviewObjectUrl) {
      URL.revokeObjectURL(portfolioHeroPreviewObjectUrl);
      portfolioHeroPreviewObjectUrl = "";
    }
    populatePortfolioHeroImages(savedAppearance.hero_image_url);
    setPortfolioAppearanceMessage(
      savedAppearance.gradient_storage_available
        ? "Appearance saved. Refresh the portfolio to see the updated theme and hero image."
        : "Theme and hero saved. Apply the custom gradient migration to enable custom colors.",
      savedAppearance.gradient_storage_available ? "success" : "warning"
    );
  } catch (error) {
    setPortfolioAppearanceMessage(`Could not save the site appearance: ${error.message || error}`, "error");
  } finally {
    submitButton.disabled = false;
  }
}

async function saveContactEmailSetting(event) {
  event.preventDefault();
  const submitButton = contactEmailForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const contactEmail = normalizeContactEmail(contactEmailForm.elements.contact_email.value);
    const { data, error } = await adminSupabase
      .from("portfolio_settings")
      .update({ contact_email: contactEmail, updated_at: new Date().toISOString() })
      .eq("id", 1)
      .select("contact_email")
      .single();
    if (error) throw error;
    contactEmailForm.elements.contact_email.value = normalizeContactEmail(data.contact_email);
    setContactEmailSettingsMessage(
      "Public contact email saved. Refresh the portfolio to see the updated address.",
      "success"
    );
  } catch (error) {
    setContactEmailSettingsMessage(`Could not save the public contact email: ${error.message || error}`, "error");
  } finally {
    submitButton.disabled = false;
  }
}

function renderAdsenseSites(sites) {
  adsenseSiteList.replaceChildren();
  const { visibleSites, hasMore } = getAdsenseSitePreview(sites);
  adsenseSiteViewAll.hidden = !hasMore;
  adsenseSiteViewAll.textContent = `View all ${sites.length} sites`;
  if (!sites.length) {
    const empty = document.createElement("p");
    empty.className = "admin-empty-list";
    empty.textContent = "No AdSense sites have been synced from Google yet.";
    adsenseSiteList.append(empty);
    return;
  }

  visibleSites.forEach((site) => {
    adsenseSiteList.append(createAdsenseSiteCard(site, deleteUnsyncedAdsenseSite));
  });
}

async function deleteUnsyncedAdsenseSite(site, button) {
  if (!window.confirm(`Remove the unsynced record for ${site.website_url}?`)) return;
  button.disabled = true;
  try {
    const { error } = await adminSupabase
      .from("adsense_approved_sites")
      .delete()
      .eq("id", site.id);
    if (error) throw error;
    if (await loadAdsenseSites()) {
      setAdsenseSitesMessage("Unsynced record removed.", "success");
    }
  } catch (error) {
    setAdsenseSitesMessage(`Could not remove the record: ${error.message || error}`, "error");
  } finally {
    button.disabled = false;
  }
}

async function loadAdsenseSites() {
  setAdsenseSitesMessage("Loading AdSense sites...");
  adminAdsenseReadyCount.textContent = "—";
  try {
    const { data, error } = await adminSupabase
      .from("adsense_approved_sites")
      .select("id, website_url, approval_status, verified_at, source, google_site_name, last_synced_at")
      .order("created_at", { ascending: false });
    if (error) throw error;

    adsenseSites = data || [];
    renderAdsenseSites(adsenseSites);
    const count = await getAdsenseReadySiteCount(adminSupabase);
    adminAdsenseReadyCount.textContent = String(count);
    setAdsenseSitesMessage(`Showing ${adsenseSites.length} tracked site${adsenseSites.length === 1 ? "" : "s"}.`);
    return true;
  } catch (error) {
    adsenseSiteList.replaceChildren();
    setAdsenseSitesMessage(
      `Could not load AdSense sites. Run the AdSense site tracker migrations in supabase/SETUP.md. Details: ${error.message || error}`,
      "error"
    );
    return false;
  }
}

async function loadAdsenseGoogleStatus() {
  adsenseGoogleConnection.textContent = "Checking Google connection...";
  syncAdsenseGoogleButton.disabled = true;
  try {
    const { data, error } = await adminSupabase.functions.invoke("adsense-google-status", {
      body: {}
    });
    if (error) throw new Error(await getFunctionErrorMessage(error, "Could not check the Google connection."));

    adsenseGoogleConnected = data?.connected === true;
    if (!adsenseGoogleConnected) {
      adsenseGoogleConnection.textContent = "Google account not connected";
      connectAdsenseGoogleButton.textContent = "Connect Google AdSense";
      return true;
    }

    const lastSync = data.last_synced_at
      ? ` · Last sync ${new Date(data.last_synced_at).toLocaleString()}`
      : "";
    adsenseGoogleConnection.textContent = `Connected: ${data.connected_email}${lastSync}`;
    connectAdsenseGoogleButton.textContent = "Reconnect Google account";
    syncAdsenseGoogleButton.disabled = false;
    return true;
  } catch (error) {
    adsenseGoogleConnected = false;
    adsenseGoogleConnection.textContent = `Connection status unavailable: ${error.message || error}`;
    connectAdsenseGoogleButton.textContent = "Connect Google AdSense";
    return false;
  }
}

function showAdsenseOAuthResult() {
  const url = new URL(window.location.href);
  const result = url.searchParams.get("adsense_oauth");
  const openAdsenseTracker = url.searchParams.get("view") === "adsense";
  if (!result && !openAdsenseTracker) return;
  document.querySelector("#projects-tab").click();
  if (result) url.searchParams.delete("adsense_oauth");
  if (openAdsenseTracker) url.searchParams.delete("view");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  document.querySelector("#adsense-sites-title").scrollIntoView({ behavior: "smooth", block: "start" });
  if (!result) return;
  if (result === "connected") {
    setAdsenseSitesMessage("Google AdSense connected. Use Sync now to import the current site statuses.", "success");
  } else if (result === "cancelled") {
    setAdsenseSitesMessage("Google account connection was cancelled.", "error");
  } else {
    setAdsenseSitesMessage("Google account connection failed. Check OAuth setup and try again.", "error");
  }
}

async function connectAdsenseGoogle() {
  connectAdsenseGoogleButton.disabled = true;
  setAdsenseSitesMessage("Starting secure Google authorization...");
  try {
    const { data, error } = await adminSupabase.functions.invoke("adsense-oauth-start", {
      body: {}
    });
    if (error) throw new Error(await getFunctionErrorMessage(error, "Could not start Google authorization."));
    if (!data?.authorization_url) throw new Error("Google did not return an authorization URL.");
    window.location.assign(data.authorization_url);
  } catch (error) {
    setAdsenseSitesMessage(`Could not connect Google AdSense: ${error.message || error}`, "error");
    connectAdsenseGoogleButton.disabled = false;
  }
}

async function syncAdsenseGoogle() {
  if (!adsenseGoogleConnected) {
    setAdsenseSitesMessage("Connect a Google AdSense account before syncing.", "error");
    return;
  }
  syncAdsenseGoogleButton.disabled = true;
  setAdsenseSitesMessage("Reading site statuses from Google AdSense...");
  try {
    const { data, error } = await adminSupabase.functions.invoke("adsense-sync", {
      body: {}
    });
    if (error) throw new Error(await getFunctionErrorMessage(error, "Could not sync AdSense sites."));
    if (!Number.isSafeInteger(Number(data?.synced_count)) || Number(data.synced_count) < 1) {
      throw new Error("Google sync returned an invalid site count.");
    }
    if (!await loadAdsenseSites()) return;
    await loadAdsenseGoogleStatus();
    setAdsenseSitesMessage(
      `Synced ${Number(data.synced_count)} site${Number(data.synced_count) === 1 ? "" : "s"} from Google. The public Ready count is refreshed.`,
      "success"
    );
  } catch (error) {
    setAdsenseSitesMessage(`Could not sync AdSense sites: ${error.message || error}`, "error");
  } finally {
    syncAdsenseGoogleButton.disabled = !adsenseGoogleConnected;
  }
}

function setTestimonialMessage(message, kind = "") {
  testimonialMessage.textContent = message;
  testimonialMessage.dataset.kind = kind;
}

function clearTestimonialForm() {
  testimonialForm.reset();
  testimonialForm.elements.namedItem("id").value = "";
  document.querySelector("#testimonial-form-title").textContent = "Add a testimonial";
  testimonialForm.querySelector('button[type="submit"]').textContent = "Save feedback";
}

function editTestimonial(testimonial) {
  testimonialForm.elements.namedItem("id").value = testimonial.id;
  testimonialForm.elements.namedItem("testimonial").value = testimonial.testimonial;
  testimonialForm.elements.namedItem("client_name").value = testimonial.client_name;
  testimonialForm.elements.namedItem("client_title").value = testimonial.client_title || "";
  testimonialForm.elements.namedItem("company_name").value = testimonial.company_name || "";
  testimonialForm.elements.namedItem("project_name").value = testimonial.project_name || "";
  testimonialForm.elements.namedItem("published").checked = testimonial.published;
  testimonialForm.elements.namedItem("permission_confirmed").checked = testimonial.permission_confirmed;
  document.querySelector("#testimonial-form-title").textContent = "Edit testimonial";
  testimonialForm.querySelector('button[type="submit"]').textContent = "Update feedback";
  testimonialForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderClientTestimonials(testimonials) {
  testimonialList.replaceChildren();
  if (!testimonials.length) {
    const empty = document.createElement("p");
    empty.className = "admin-empty-list";
    empty.textContent = "No client feedback has been added yet.";
    testimonialList.append(empty);
    return;
  }

  testimonials.forEach((testimonial) => {
    const item = document.createElement("article");
    item.className = "testimonial-admin-item";
    const quote = document.createElement("blockquote");
    quote.textContent = testimonial.testimonial;
    const attribution = document.createElement("p");
    attribution.className = "testimonial-admin-attribution";
    attribution.textContent = [
      testimonial.client_name,
      testimonial.client_title,
      testimonial.company_name,
      testimonial.project_name ? `Project: ${testimonial.project_name}` : null
    ].filter(Boolean).join(" · ");

    const meta = document.createElement("p");
    meta.className = "testimonial-admin-meta";
    meta.textContent = `${testimonial.published ? "Published" : "Draft"} · ${
      testimonial.permission_confirmed ? "Permission confirmed" : "Permission not confirmed"
    }`;

    const actions = document.createElement("div");
    actions.className = "testimonial-admin-item-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "admin-secondary-button";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => editTestimonial(testimonial));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "admin-delete-button";
    remove.textContent = "Delete";
    remove.addEventListener("click", async () => {
      if (!window.confirm(`Delete the testimonial from ${testimonial.client_name}?`)) return;
      remove.disabled = true;
      try {
        const { error } = await adminSupabase
          .from("client_testimonials")
          .delete()
          .eq("id", testimonial.id);
        if (error) throw error;
        if (await loadAdminTestimonials()) {
          setTestimonialMessage("Client feedback deleted.", "success");
        }
      } catch (error) {
        setTestimonialMessage(`Could not delete the feedback: ${error.message || error}`, "error");
      } finally {
        remove.disabled = false;
      }
    });

    actions.append(edit, remove);
    item.append(quote, attribution, meta, actions);
    testimonialList.append(item);
  });
}

async function loadAdminTestimonials() {
  setTestimonialMessage("Loading client feedback...");
  try {
    const { data, error } = await adminSupabase
      .from("client_testimonials")
      .select("id, testimonial, client_name, client_title, company_name, project_name, permission_confirmed, published, published_at, created_at")
      .order("created_at", { ascending: false });
    if (error) throw error;

    clientTestimonials = data || [];
    renderClientTestimonials(clientTestimonials);
    setTestimonialMessage(`Showing all ${clientTestimonials.length} testimonial${clientTestimonials.length === 1 ? "" : "s"} (drafts included).`);
    return true;
  } catch (error) {
    testimonialList.replaceChildren();
    setTestimonialMessage(
      `Could not load client feedback. Run supabase/migrations/20261231122500_client_testimonials.sql. Details: ${error.message || error}`,
      "error"
    );
    return false;
  }
}

function setClientOrdersMessage(message, kind = "") {
  clientOrdersMessage.textContent = message;
  clientOrdersMessage.dataset.kind = kind;
}

function formatOrderDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "Date unavailable" : date.toLocaleString();
}

function renderClientOrders(orders) {
  clientOrderList.replaceChildren();
  if (!orders.length) {
    const empty = document.createElement("p");
    empty.className = "admin-empty-list";
    empty.textContent = "No client orders have been added yet.";
    clientOrderList.append(empty);
    return;
  }

  orders.forEach((order) => {
    const item = document.createElement("article");
    item.className = "client-order-item";

    const heading = document.createElement("div");
    heading.className = "client-order-heading";
    const project = document.createElement("h3");
    project.textContent = order.project_name;
    const email = document.createElement("a");
    email.href = `mailto:${order.client_email}`;
    email.textContent = `${order.client_name} · ${order.client_email}`;
    heading.append(project, email);

    const status = document.createElement("p");
    status.className = "client-order-status";
    if (order.feedback_received_at) {
      status.textContent = `Feedback received ${formatOrderDate(order.feedback_received_at)}. Review it in Projects → Client feedback.`;
      status.dataset.kind = "success";
    } else if (order.feedback_request_state === "sending") {
      status.textContent = "Feedback email is being sent.";
    } else if (order.feedback_request_state === "unknown") {
      status.textContent = order.feedback_request_error || "Email delivery is uncertain. Check Gmail Sent before retrying.";
      status.dataset.kind = "error";
    } else if (order.feedback_request_state === "failed") {
      status.textContent = order.feedback_request_error || "Feedback email failed. Retry when the email settings are ready.";
      status.dataset.kind = "error";
    } else if (order.feedback_request_state === "sent") {
      status.textContent = `Feedback request emailed ${formatOrderDate(order.feedback_requested_at)}.`;
    } else if (order.handover_at) {
      status.textContent = `Handed over ${formatOrderDate(order.handover_at)}. Feedback request not sent yet.`;
    } else {
      status.textContent = "In progress. Mark as handed over when delivery is complete.";
    }

    const actions = document.createElement("div");
    actions.className = "client-order-actions";
    if (!order.feedback_received_at && !["sending", "unknown"].includes(order.feedback_request_state)) {
      const requestButton = document.createElement("button");
      requestButton.type = "button";
      requestButton.className = "admin-request-open";
      requestButton.textContent = order.feedback_request_state === "sent"
        ? "Resend feedback link"
        : order.feedback_request_state === "failed"
          ? "Retry feedback email"
          : order.handover_at
            ? "Send feedback request"
            : "Mark handed over & send request";
      requestButton.addEventListener("click", () => requestClientFeedback(order, requestButton));
      actions.append(requestButton);
    }

    if (!order.handover_at) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "admin-delete-button";
      remove.textContent = "Delete order";
      remove.addEventListener("click", () => deleteClientOrder(order, remove));
      actions.append(remove);
    }

    item.append(heading, status, actions);
    clientOrderList.append(item);
  });
}

async function loadClientOrders() {
  refreshClientOrdersButton.disabled = true;
  setClientOrdersMessage("Loading client orders...");
  try {
    const { data, error } = await adminSupabase
      .from("client_orders")
      .select("id, client_name, client_email, project_name, handover_at, feedback_request_state, feedback_request_error, feedback_requested_at, feedback_received_at, created_at")
      .order("created_at", { ascending: false });
    if (error) throw error;

    clientOrders = data || [];
    renderClientOrders(clientOrders);
    setClientOrdersMessage(`Showing ${clientOrders.length} client order${clientOrders.length === 1 ? "" : "s"}.`);
    return true;
  } catch (error) {
    clientOrderList.replaceChildren();
    setClientOrdersMessage(
      `Could not load client orders. Run supabase/migrations/20261231123500_client_handover_feedback.sql. Details: ${error.message || error}`,
      "error"
    );
    return false;
  } finally {
    refreshClientOrdersButton.disabled = false;
  }
}

async function requestClientFeedback(order, button) {
  if (!order.handover_at && !window.confirm(
    `Confirm that ${order.project_name} has been handed over. A private feedback link will be emailed to ${order.client_email}.`
  )) {
    return;
  }
  if (order.feedback_request_state === "sent" && !window.confirm(
    `Send a new feedback link to ${order.client_email}? The previous link will stop working.`
  )) {
    return;
  }

  button.disabled = true;
  button.textContent = "Sending feedback link...";
  setClientOrdersMessage(`Sending a private feedback request to ${order.client_email}...`);
  try {
    const { data, error } = await adminSupabase.functions.invoke("feedback-request", {
      body: { order_id: order.id }
    });
    if (error) throw error;
    if (!data?.email_sent) throw new Error("The feedback request email was not sent.");
    if (await loadClientOrders()) {
      setClientOrdersMessage(`Feedback request sent to ${order.client_email}.`, "success");
    }
  } catch (error) {
    const message = await getFunctionErrorMessage(error, "The feedback request could not be sent.");
    await loadClientOrders();
    setClientOrdersMessage(`Feedback request failed: ${message}`, "error");
  }
}

async function deleteClientOrder(order, button) {
  if (!window.confirm(`Delete the in-progress order for ${order.client_name}?`)) return;
  button.disabled = true;
  try {
    const { error } = await adminSupabase
      .from("client_orders")
      .delete()
      .eq("id", order.id);
    if (error) throw error;
    if (await loadClientOrders()) setClientOrdersMessage("Client order deleted.", "success");
  } catch (error) {
    setClientOrdersMessage(`Could not delete the client order: ${error.message || error}`, "error");
  } finally {
    button.disabled = false;
  }
}

function setRequestMessage(message, kind) {
  requestMessage.textContent = message;
  requestMessage.dataset.kind = kind || "";
}

function renderContactRequests(requests) {
  requestList.replaceChildren();
  const filteredRequests = filterContactRequests(
    requests,
    requestSearch.value,
    requestStatusFilter.value
  );
  requestResultsSummary.textContent = filteredRequests.length === requests.length
    ? `Showing ${requests.length} request${requests.length === 1 ? "" : "s"}.`
    : `Showing ${filteredRequests.length} of ${requests.length} requests.`;
  if (!filteredRequests.length) {
    const empty = document.createElement("p");
    empty.className = "admin-empty-list";
    empty.textContent = requests.length ? "No requests match these filters." : "No contact requests yet.";
    requestList.append(empty);
    return;
  }

  filteredRequests.forEach((request) => {
    const item = document.createElement("article");
    item.className = "admin-request-item";

    const heading = document.createElement("div");
    heading.className = "admin-request-heading";
    const name = document.createElement("h3");
    name.textContent = request.name;
    const received = document.createElement("time");
    received.dateTime = request.created_at;
    const receivedDate = new Date(request.created_at);
    received.textContent = Number.isNaN(receivedDate.valueOf())
      ? "Date unavailable"
      : receivedDate.toLocaleString();
    heading.append(name, received);

    const meta = document.createElement("p");
    meta.className = "admin-request-meta";
    meta.textContent = request.service;
    const email = document.createElement("a");
    email.className = "admin-request-email";
    email.href = `mailto:${request.email}`;
    email.textContent = request.email;
    const preview = document.createElement("p");
    preview.className = "admin-request-body";
    preview.textContent = request.message.length > 150
      ? `${request.message.slice(0, 147)}...`
      : request.message;
    const open = document.createElement("button");
    open.type = "button";
    open.className = "admin-request-open";
    open.textContent = "Open request";
    open.addEventListener("click", () => openRequestDetails(request));

    const actions = document.createElement("div");
    actions.className = "admin-request-actions";
    actions.append(open);

    const reply = document.createElement("a");
    reply.className = "admin-inbox-reply";
    reply.href = `mailto:${request.email}?subject=${encodeURIComponent(`Re: ${request.service} inquiry`)}`;
    reply.textContent = "Reply by email";
    actions.append(reply);

    if (request.status === "pending" || request.status === "failed") {
      const accept = document.createElement("button");
      accept.type = "button";
      accept.className = "admin-request-accept";
      accept.textContent = request.status === "failed" ? "Retry email" : "Confirm";
      accept.addEventListener("click", () => reviewContactRequest(request, accept));
      actions.append(accept);
    }

    if (canDeleteRepliedContactRequest(request)) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "admin-request-delete";
      remove.textContent = "Delete request";
      remove.addEventListener("click", () => deleteContactRequest(request, remove));
      actions.append(remove);
    }

    item.append(heading, meta, email, preview, actions);
    if (request.status) {
      const status = document.createElement("p");
      status.className = `admin-request-status is-${request.status}`;
      status.textContent = {
        pending: "Pending admin confirmation.",
        sending: request.email_error || "Email sending is in progress.",
        sent: `Scheduled — confirmation email sent${request.email_sent_at ? ` on ${new Date(request.email_sent_at).toLocaleString()}` : ""}.`,
        failed: `Email failed: ${request.email_error || "You can retry the email."}`
      }[request.status] || request.status;
      item.append(status);
    }
    requestList.append(item);
  });
}

async function reviewContactRequest(request, button) {
  button.disabled = true;
  button.textContent = "Sending email...";
  setRequestMessage("Sending the WhatsApp contact details to the requester...");

  try {
    const { data, error } = await adminSupabase.functions.invoke("contact-confirm", {
      body: { id: request.id }
    });
    if (error) throw error;
    if (!data?.email_sent) throw new Error("The confirmation email was not sent.");

    await loadContactRequests();
    showEmailSentToast(`Confirmation email sent to ${request.email}.`);
  } catch (error) {
    const message = await getFunctionErrorMessage(error);
    await loadContactRequests();
    setRequestMessage(
      `Confirmation email was not sent: ${message}`,
      "error"
    );
    button.disabled = false;
    button.textContent = request.status === "failed" ? "Retry email" : "Confirm";
  }
}

async function deleteContactRequest(request, button) {
  if (!window.confirm(`Delete the replied request from ${request.name}? This cannot be undone.`)) return;

  button.disabled = true;
  button.textContent = "Deleting...";
  setRequestMessage("Deleting replied contact request...");

  try {
    const { data, error } = await adminSupabase.functions.invoke("contact-confirm", {
      body: { id: request.id, action: "delete" }
    });
    if (error) throw error;
    if (!data?.deleted) throw new Error("The request was not deleted.");

    await loadContactRequests();
    if (requestMessage.dataset.kind !== "error") {
      setRequestMessage("Replied contact request deleted.", "success");
    }
  } catch (error) {
    const message = await getFunctionErrorMessage(error, "The server could not delete the request.");
    await loadContactRequests();
    setRequestMessage(`Could not delete the replied request: ${message}`, "error");
  }
}

async function getFunctionErrorMessage(error, fallback = "The server could not send the email.") {
  const response = error?.context;
  if (response && typeof response.clone === "function") {
    try {
      const body = await response.clone().json();
      if (typeof body?.error === "string") return body.error;
    } catch {
      return error?.message || fallback;
    }
  }
  return error?.message || fallback;
}

function openRequestDetails(request) {
  document.querySelector("#request-detail-name").textContent = request.name;
  const email = document.querySelector("#request-detail-email");
  email.href = `mailto:${request.email}`;
  email.textContent = request.email;
  document.querySelector("#request-detail-service").textContent = request.service;
  const receivedDate = new Date(request.created_at);
  document.querySelector("#request-detail-date").textContent = Number.isNaN(receivedDate.valueOf())
    ? "Date unavailable"
    : receivedDate.toLocaleString();
  document.querySelector("#request-detail-message").textContent = request.message;
  requestDetailsDialog.showModal();
}

function updateScheduledMeetingsCount() {
  clientScheduledMeetingsCount.textContent = String(
    countScheduledMeetings(contactRequests, meetingBookings)
  );
}

function updatePendingReviewsCount() {
  clientPendingReviewsCount.textContent = String(
    countPendingReviews(contactRequests, meetingBookings)
  );
}

async function loadContactRequests() {
  refreshRequestsButton.disabled = true;
  setRequestMessage("Loading contact requests…");
  try {
    const { data, error } = await adminSupabase
      .from("contact_requests")
      .select("id, name, email, service, message, created_at, status, email_sent_at, email_error")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    contactRequests = data;
    renderContactRequests(contactRequests);
    clientContactCount.textContent = String(contactRequests.length);
    updateScheduledMeetingsCount();
    updatePendingReviewsCount();
    setRequestMessage(`Showing the latest ${data.length} request${data.length === 1 ? "" : "s"}.`);
  } catch (error) {
    requestList.replaceChildren();
    setRequestMessage(
      `Could not load requests. Run supabase/migrations/20261230160100_contact_requests.sql in the Supabase SQL Editor. Details: ${error.message || error}`,
      "error"
    );
  } finally {
    refreshRequestsButton.disabled = false;
  }
}

function formatMeetingSchedule(startValue, endValue, timeZone) {
  const start = new Date(startValue);
  const end = new Date(endValue);
  if (Number.isNaN(start.valueOf()) || Number.isNaN(end.valueOf())) {
    return { date: "Date unavailable", start: "Time unavailable", end: "Time unavailable" };
  }
  const date = new Intl.DateTimeFormat("en", {
    dateStyle: "full",
    timeZone
  }).format(start);
  const timeFormatter = new Intl.DateTimeFormat("en", {
    hour: "numeric",
    minute: "2-digit",
    timeZone
  });
  return {
    date,
    start: timeFormatter.format(start),
    end: timeFormatter.format(end)
  };
}

function formatMeetingDateTimeInput(value, timeZone) {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "";
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function renderMeetingBookings(bookings) {
  meetingBookingList.replaceChildren();
  const filteredBookings = filterMeetingBookings(
    bookings,
    meetingSearch.value,
    meetingStatusFilter.value
  );
  meetingResultsSummary.textContent = filteredBookings.length === bookings.length
    ? `Showing ${bookings.length} meeting${bookings.length === 1 ? "" : "s"}.`
    : `Showing ${filteredBookings.length} of ${bookings.length} meetings.`;
  if (!filteredBookings.length) {
    const empty = document.createElement("p");
    empty.className = "admin-empty-list";
    empty.textContent = bookings.length ? "No meetings match these filters." : "No client meetings have been booked yet.";
    meetingBookingList.append(empty);
    return;
  }

  const groups = [
    {
      title: "Needs your review",
      statuses: ["pending", "confirming"],
      bookings: filteredBookings.filter((booking) =>
        booking.status === "pending" || booking.status === "confirming"
      )
    },
    {
      title: "Scheduled meetings",
      statuses: ["confirmed"],
      bookings: filteredBookings
        .filter((booking) => booking.status === "confirmed")
        .sort((a, b) => new Date(a.start_at).valueOf() - new Date(b.start_at).valueOf())
    },
    {
      title: "Completed and declined",
      statuses: ["completed", "declined"],
      bookings: filteredBookings.filter((booking) =>
        booking.status === "completed" || booking.status === "declined"
      )
    }
  ];

  const groupLists = new Map();
  groups.forEach((group) => {
    if (!group.bookings.length) return;
    const section = document.createElement("section");
    section.className = "admin-meeting-group";
    const groupHeading = document.createElement("div");
    groupHeading.className = "admin-meeting-group-heading";
    const groupTitle = document.createElement("h3");
    groupTitle.textContent = group.title;
    const groupCount = document.createElement("span");
    groupCount.className = "admin-meeting-group-count";
    groupCount.textContent = String(group.bookings.length);
    groupHeading.append(groupTitle, groupCount);
    const groupList = document.createElement("div");
    groupList.className = "meeting-booking-list";
    section.append(groupHeading, groupList);
    meetingBookingList.append(section);
    group.statuses.forEach((status) => groupLists.set(status, groupList));
  });

  filteredBookings.forEach((booking) => {
    const item = document.createElement("article");
    item.className = "admin-meeting-item";
    const heading = document.createElement("div");
    heading.className = "admin-meeting-heading";
    const client = document.createElement("div");
    client.className = "admin-meeting-client";
    const title = document.createElement("h3");
    title.textContent = booking.name;
    const status = document.createElement("span");
    const isScheduled = booking.status === "confirmed" && booking.client_confirmation_status === "sent";
    status.className = `admin-meeting-status${isScheduled || booking.status === "completed" ? " is-completed" : ""}`;
    status.textContent = getMeetingStatusLabel(booking);
    const email = document.createElement("a");
    email.className = "admin-request-email";
    email.href = `mailto:${booking.email}`;
    email.textContent = booking.email;
    const reply = document.createElement("a");
    reply.className = "admin-inbox-reply admin-meeting-reply";
    reply.href = `mailto:${booking.email}?subject=${encodeURIComponent(`Re: ${booking.service} meeting`)}`;
    reply.textContent = "Email client";
    client.append(title, email, reply);
    heading.append(client, status);

    const schedule = document.createElement("div");
    schedule.className = "admin-meeting-schedule";
    const formattedSchedule = formatMeetingSchedule(
      booking.start_at,
      booking.end_at,
      booking.timezone
    );
    const dateField = document.createElement("div");
    dateField.className = "admin-meeting-schedule-field is-date";
    const dateLabel = document.createElement("span");
    dateLabel.className = "admin-meeting-schedule-label";
    dateLabel.textContent = "Meeting date";
    const dateValue = document.createElement("strong");
    dateValue.className = "admin-meeting-schedule-value";
    dateValue.textContent = formattedSchedule.date;
    dateField.append(dateLabel, dateValue);

    const startField = document.createElement("div");
    startField.className = "admin-meeting-schedule-field";
    const startLabel = document.createElement("span");
    startLabel.className = "admin-meeting-schedule-label";
    startLabel.textContent = "Starts";
    const startValue = document.createElement("strong");
    startValue.className = "admin-meeting-schedule-value";
    startValue.textContent = formattedSchedule.start;
    startField.append(startLabel, startValue);

    const endField = document.createElement("div");
    endField.className = "admin-meeting-schedule-field";
    const endLabel = document.createElement("span");
    endLabel.className = "admin-meeting-schedule-label";
    endLabel.textContent = "Ends";
    const endValue = document.createElement("strong");
    endValue.className = "admin-meeting-schedule-value";
    endValue.textContent = formattedSchedule.end;
    endField.append(endLabel, endValue);

    const duration = Math.round(
      (new Date(booking.end_at).valueOf() - new Date(booking.start_at).valueOf()) / 60000
    );
    const durationField = document.createElement("div");
    durationField.className = "admin-meeting-schedule-field";
    const durationLabel = document.createElement("span");
    durationLabel.className = "admin-meeting-schedule-label";
    durationLabel.textContent = "Duration / time zone";
    const meetingDuration = document.createElement("strong");
    meetingDuration.className = "admin-meeting-duration";
    meetingDuration.textContent = `${duration > 0 ? duration : 30} minutes · ${booking.timezone}`;
    durationField.append(durationLabel, meetingDuration);
    schedule.append(dateField, startField, endField, durationField);

    const serviceDetails = document.createElement("div");
    serviceDetails.className = "admin-meeting-detail";
    const serviceLabel = document.createElement("span");
    serviceLabel.className = "admin-meeting-label";
    serviceLabel.textContent = "Service";
    const service = document.createElement("p");
    service.className = "admin-meeting-service";
    service.textContent = booking.service;
    serviceDetails.append(serviceLabel, service);

    const project = document.createElement("div");
    project.className = "admin-meeting-project";
    const projectLabel = document.createElement("span");
    projectLabel.className = "admin-meeting-label";
    projectLabel.textContent = "Project brief";
    const summary = document.createElement("p");
    summary.className = "admin-meeting-summary";
    summary.textContent = booking.project_summary;
    project.append(projectLabel, summary);
    item.append(heading, schedule, serviceDetails, project);

    if (booking.meeting_url) {
      const meetingLink = document.createElement("a");
      meetingLink.className = "admin-meeting-link";
      meetingLink.href = booking.meeting_url;
      meetingLink.target = "_blank";
      meetingLink.rel = "noopener noreferrer";
      meetingLink.textContent = "Open meeting";
      item.append(meetingLink);
    }

    const notifications = document.createElement("div");
    notifications.className = "admin-meeting-notifications";
    const adminNotification = document.createElement("p");
    adminNotification.className = `admin-notification-status is-${booking.admin_notification_status}`;
    adminNotification.textContent = booking.admin_notification_status === "sent"
      ? "Admin email sent"
      : booking.admin_notification_status === "failed"
        ? `Admin email failed: ${booking.admin_notification_error || "check Supabase function logs"}`
        : "Admin email pending";

    const clientNotification = document.createElement("p");
    clientNotification.className = `admin-notification-status is-${booking.client_confirmation_status}`;
    clientNotification.textContent = booking.client_confirmation_status === "sent"
      ? booking.status === "declined"
        ? "Client notified that the request was declined"
        : "Client confirmation email sent"
      : booking.client_confirmation_status === "failed"
        ? `Client email failed: ${booking.client_confirmation_error || "check Supabase function logs"}`
        : booking.status === "pending"
          ? "Client email will be sent after admin confirmation"
          : "Client email pending";
    notifications.append(adminNotification, clientNotification);
    item.append(notifications);

    let hasUnsavedScheduleChanges = false;
    let confirmButton;
    if (booking.status === "pending") {
      const editor = document.createElement("details");
      editor.className = "admin-meeting-editor";
      const editorTitle = document.createElement("summary");
      editorTitle.textContent = "Change date, time or duration";
      const editorFields = document.createElement("div");
      editorFields.className = "admin-meeting-editor-fields";
      const startLabel = document.createElement("label");
      startLabel.className = "admin-meeting-field";
      startLabel.textContent = `Date and time (${booking.timezone})`;
      const startInput = document.createElement("input");
      startInput.type = "datetime-local";
      startInput.required = true;
      startInput.step = "900";
      startInput.value = formatMeetingDateTimeInput(booking.start_at, booking.timezone);
      startLabel.append(startInput);
      const durationLabel = document.createElement("label");
      durationLabel.className = "admin-meeting-field";
      durationLabel.textContent = "Meeting duration";
      const durationSelect = document.createElement("select");
      const currentDuration = duration > 0 ? duration : 30;
      const originalStart = startInput.value;
      for (let minutes = 15; minutes <= 120; minutes += 15) {
        const option = document.createElement("option");
        option.value = String(minutes);
        option.textContent = `${minutes} minutes`;
        option.selected = minutes === currentDuration;
        durationSelect.append(option);
      }
      if (currentDuration > 120 || currentDuration % 15 !== 0) {
        const option = document.createElement("option");
        option.value = String(currentDuration);
        option.textContent = `${currentDuration} minutes (current)`;
        option.selected = true;
        durationSelect.append(option);
      }
      durationLabel.append(durationSelect);
      const updateUnsavedScheduleState = () => {
        hasUnsavedScheduleChanges =
          startInput.value !== originalStart || Number(durationSelect.value) !== currentDuration;
        if (confirmButton) {
          confirmButton.disabled = hasUnsavedScheduleChanges;
          confirmButton.title = hasUnsavedScheduleChanges
            ? "Save schedule changes before confirming."
            : "";
        }
      };
      startInput.addEventListener("input", updateUnsavedScheduleState);
      durationSelect.addEventListener("change", updateUnsavedScheduleState);
      editorFields.append(startLabel, durationLabel);
      const editorHelp = document.createElement("p");
      editorHelp.className = "admin-meeting-editor-help";
      editorHelp.textContent = `A 60-minute gap is kept between meetings. The request stays pending until you confirm it.`;
      const saveSchedule = document.createElement("button");
      saveSchedule.type = "button";
      saveSchedule.className = "admin-request-open";
      saveSchedule.textContent = "Save schedule";
      saveSchedule.addEventListener("click", () => {
        if (!startInput.reportValidity()) return;
        reviewMeeting(booking, "reschedule", {
          start_local: startInput.value,
          duration_minutes: Number(durationSelect.value)
        });
      });
      editor.append(editorTitle, editorFields, editorHelp, saveSchedule);
      item.append(editor);

      const actions = document.createElement("div");
      actions.className = "admin-meeting-actions";
      const confirm = document.createElement("button");
      confirm.type = "button";
      confirm.className = "admin-request-open";
      confirm.textContent = "Confirm & email client";
      confirmButton = confirm;
      confirm.disabled = hasUnsavedScheduleChanges;
      confirm.title = hasUnsavedScheduleChanges ? "Save schedule changes before confirming." : "";
      confirm.addEventListener("click", () => reviewMeeting(booking, "confirm"));
      const decline = document.createElement("button");
      decline.type = "button";
      decline.className = "admin-delete-button";
      decline.textContent = "Decline request";
      decline.addEventListener("click", () => reviewMeeting(booking, "decline"));
      actions.append(confirm, decline);
      item.append(actions);
    } else if (booking.status === "confirming") {
      const confirmation = document.createElement("p");
      confirmation.className = "admin-meeting-summary";
      confirmation.textContent = "Google Calendar is processing this confirmation.";
      item.append(confirmation);
    } else if (booking.status === "confirmed" && booking.client_confirmation_status === "failed") {
      const resend = document.createElement("button");
      resend.type = "button";
      resend.className = "admin-request-open";
      resend.textContent = "Resend client email";
      resend.addEventListener("click", () => reviewMeeting(booking, "resend"));
      const actions = document.createElement("div");
      actions.className = "admin-meeting-actions";
      actions.append(resend);
      item.append(actions);
    }

    if (booking.status === "confirmed") {
      const actions = document.createElement("div");
      actions.className = "admin-meeting-actions";
      const complete = document.createElement("button");
      complete.type = "button";
      complete.className = "admin-request-open";
      complete.textContent = "Mark meeting complete";
      complete.addEventListener("click", () => reviewMeeting(booking, "complete"));
      actions.append(complete);
      item.append(actions);
    }

    if (canDeleteCompletedMeeting(booking)) {
      const actions = document.createElement("div");
      actions.className = "admin-meeting-actions";
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "admin-delete-button";
      remove.textContent = "Delete completed meeting";
      remove.addEventListener("click", () => reviewMeeting(booking, "delete"));
      actions.append(remove);
      item.append(actions);
    }
    groupLists.get(booking.status).append(item);
  });
}

function setMeetingBookingsMessage(message, kind) {
  meetingBookingsMessage.textContent = message;
  meetingBookingsMessage.dataset.kind = kind || "";
}

async function loadMeetingBookings() {
  refreshMeetingsButton.disabled = true;
  setMeetingBookingsMessage("Loading client meetings...");
  try {
    const { data, error } = await adminSupabase
      .from("meeting_bookings")
      .select("id, name, email, service, project_summary, start_at, end_at, timezone, status, meeting_url, admin_notification_status, admin_notification_error, client_confirmation_status, client_confirmation_error")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    meetingBookings = data;
    renderMeetingBookings(meetingBookings);
    updateScheduledMeetingsCount();
    updatePendingReviewsCount();
    setMeetingBookingsMessage(`Showing ${meetingBookings.length} client meeting${meetingBookings.length === 1 ? "" : "s"}.`);
  } catch (error) {
    meetingBookingList.replaceChildren();
    setMeetingBookingsMessage(
      `Could not load client meetings. Run supabase/migrations/20261230160200_meeting_bookings.sql and deploy the booking functions. Details: ${error.message || error}`,
      "error"
    );
  } finally {
    refreshMeetingsButton.disabled = false;
  }
}

async function loadMeetingSettings() {
  try {
    const { data, error } = await adminSupabase
      .from("meeting_settings")
      .select("enabled, timezone, weekdays, opening_time, closing_time, slot_minutes")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("No meeting settings row was found.");
    meetingSettingsToggle.checked = data.enabled;
    const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const days = data.weekdays.map((day) => dayNames[day - 1]).filter(Boolean).join(", ");
    meetingScheduleSummary.textContent =
      `${days}, ${data.opening_time.slice(0, 5)}-${data.closing_time.slice(0, 5)} ${data.timezone}, ${data.slot_minutes}-minute meetings, with a 60-minute gap between meetings.`;
    meetingSettingsStatus.textContent = "Schedule is ready. Configure Google Calendar and email secrets before enabling.";
    meetingSettingsStatus.dataset.kind = "";
  } catch (error) {
    meetingSettingsStatus.textContent = `Could not load meeting settings. Run supabase/migrations/20261230160200_meeting_bookings.sql. Details: ${error.message || error}`;
    meetingSettingsStatus.dataset.kind = "error";
    saveMeetingSettingsButton.disabled = true;
  }
}

async function saveMeetingSettings() {
  saveMeetingSettingsButton.disabled = true;
  meetingSettingsStatus.textContent = "Saving meeting settings...";
  meetingSettingsStatus.dataset.kind = "";
  try {
    const { error } = await adminSupabase
      .from("meeting_settings")
      .update({
        enabled: meetingSettingsToggle.checked,
        updated_at: new Date().toISOString()
      })
      .eq("id", 1);
    if (error) throw error;
    meetingSettingsStatus.textContent = meetingSettingsToggle.checked
      ? "Automatic scheduling is enabled."
      : "Automatic scheduling is disabled.";
    meetingSettingsStatus.dataset.kind = "success";
  } catch (error) {
    meetingSettingsStatus.textContent = `Could not save meeting settings: ${error.message || error}`;
    meetingSettingsStatus.dataset.kind = "error";
  } finally {
    saveMeetingSettingsButton.disabled = false;
  }
}

async function reviewMeeting(booking, action, changes = {}) {
  if (action === "delete" && !window.confirm(
    "Delete this completed meeting from the admin list? Its Google Calendar event will remain."
  )) {
    return;
  }

  const progressMessages = {
    confirm: "Confirming meeting and emailing the client...",
    reschedule: "Checking availability and saving the new schedule...",
    delete: "Deleting completed meeting..."
  };
  setMeetingBookingsMessage(progressMessages[action] || "Updating meeting request...");
  let finalMessage;
  let finalKind = "";
  try {
    const { data, error } = await adminSupabase.functions.invoke("meeting-confirm", {
      body: { id: booking.id, action, ...changes }
    });
    if (error) {
      let message = error.message || "The meeting request could not be updated.";
      if (error.context?.json) {
        try {
          const details = await error.context.json();
          if (details.error) message = details.error;
        } catch {
          message = error.message || message;
        }
      }
      throw new Error(message);
    }
    if (action === "delete") {
      finalMessage = "Completed meeting deleted from the admin list. Its Google Calendar event was left unchanged.";
    } else if (data?.client_notified === false) {
      finalMessage = "Meeting status updated, but the client email failed. Check the notification status and retry.";
    } else if (action === "confirm") {
      finalMessage = "Meeting confirmed and client email sent.";
    } else if (action === "decline") {
      finalMessage = "Request declined and the client was notified.";
    } else if (action === "reschedule") {
      finalMessage = "Schedule saved. The meeting request is still pending your confirmation.";
      finalKind = "success";
    } else {
      finalMessage = "Meeting updated.";
    }
  } catch (error) {
    finalMessage = error.message || "The meeting request could not be updated.";
    finalKind = "error";
  }
  await loadMeetingBookings();
  if (finalMessage) setMeetingBookingsMessage(finalMessage, finalKind);
}

async function verifyAdmin(session) {
  if (!session) {
    dashboard.hidden = true;
    loginPanel.hidden = false;
    return;
  }

  const { data: isAdmin, error } = await adminSupabase.rpc("is_portfolio_admin");
  if (error) {
    setAdminMessage(`Could not verify admin access: ${error.message}`, "error");
    await adminSupabase.auth.signOut();
    return;
  }
  if (!isAdmin) {
    setAdminMessage("This account is not authorized to manage portfolio projects.", "error");
    await adminSupabase.auth.signOut();
    return;
  }

  loginPanel.hidden = true;
  dashboard.hidden = false;
  document.querySelector("#admin-email").textContent = session.user.email || "";
  setAdminMessage("", "");
  try {
    await loadSavedProjects();
  } catch (error) {
    setAdminMessage(`Could not load saved projects: ${error.message || error}`, "error");
  }
  await Promise.all([
    loadContactRequests(),
    loadMeetingBookings(),
    loadMeetingSettings(),
    loadClientOrders(),
    loadAdsenseSites(),
    loadAdsenseGoogleStatus(),
    loadAdminTestimonials(),
    loadContactEmailSetting(),
    loadPortfolioAppearanceSettings()
  ]);
  showAdsenseOAuthResult();
}

document.querySelector("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  setAdminMessage("", "");
  const formData = new FormData(event.currentTarget);
  const submitButton = event.currentTarget.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const { error } = await adminSupabase.auth.signInWithPassword({
      email: formData.get("email"),
      password: formData.get("password")
    });
    if (error) throw error;
    setAdminMessage("Signed in. Verifying admin access…", "info");
  } catch (error) {
    setAdminMessage(`Sign-in failed: ${error.message || error}`, "error");
  } finally {
    submitButton.disabled = false;
  }
});

document.querySelector("#sign-out-button").addEventListener("click", async () => {
  const { error } = await adminSupabase.auth.signOut();
  if (error) setAdminMessage(`Sign-out failed: ${error.message}`, "error");
  else setAdminMessage("You have signed out.", "success");
});

document.querySelector("#reset-form-button").addEventListener("click", clearProjectForm);
refreshRequestsButton.addEventListener("click", loadContactRequests);
requestSearch.addEventListener("input", () => renderContactRequests(contactRequests));
requestStatusFilter.addEventListener("change", () => renderContactRequests(contactRequests));
refreshMeetingsButton.addEventListener("click", loadMeetingBookings);
meetingSearch.addEventListener("input", () => renderMeetingBookings(meetingBookings));
meetingStatusFilter.addEventListener("change", () => renderMeetingBookings(meetingBookings));
refreshClientOrdersButton.addEventListener("click", loadClientOrders);
saveMeetingSettingsButton.addEventListener("click", saveMeetingSettings);
contactEmailForm.addEventListener("submit", saveContactEmailSetting);
portfolioAppearanceForm.addEventListener("submit", savePortfolioAppearance);
portfolioThemeSelect.addEventListener("change", refreshPortfolioHeroPreview);
portfolioGradientEnabled.addEventListener("change", () => {
  portfolioGradientInputs.hidden = !portfolioGradientEnabled.checked;
  refreshPortfolioHeroPreview();
});
portfolioGradientThirdEnabled.addEventListener("change", () => {
  portfolioGradientColor3Field.hidden = !portfolioGradientThirdEnabled.checked;
  refreshPortfolioHeroPreview();
});
[portfolioGradientColor1, portfolioGradientColor2, portfolioGradientColor3].forEach((input) => {
  input.addEventListener("input", refreshPortfolioHeroPreview);
});
portfolioHeroImageSelect.addEventListener("change", refreshPortfolioHeroPreview);
portfolioHeroImageFile.addEventListener("change", () => {
  const file = portfolioHeroImageFile.files?.[0];
  if (!file) {
    refreshPortfolioHeroPreview();
    return;
  }
  if (portfolioHeroPreviewObjectUrl) URL.revokeObjectURL(portfolioHeroPreviewObjectUrl);
  portfolioHeroPreviewObjectUrl = URL.createObjectURL(file);
  portfolioHeroImagePreview.src = portfolioHeroPreviewObjectUrl;
});

clientOrderForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(clientOrderForm);
  const submitButton = clientOrderForm.querySelector('button[type="submit"]');
  const clientName = String(formData.get("client_name") || "").trim();
  const clientEmail = String(formData.get("client_email") || "").trim();
  const projectName = String(formData.get("project_name") || "").trim();

  submitButton.disabled = true;
  setClientOrdersMessage("Adding client order...");
  try {
    const { error } = await adminSupabase
      .from("client_orders")
      .insert({
        client_name: clientName,
        client_email: clientEmail,
        project_name: projectName
      });
    if (error) throw error;

    clientOrderForm.reset();
    if (await loadClientOrders()) {
      setClientOrdersMessage("Client order added. Mark it handed over when delivery is complete.", "success");
    }
  } catch (error) {
    setClientOrdersMessage(`Could not add the client order: ${error.message || error}`, "error");
  } finally {
    submitButton.disabled = false;
  }
});

const workspaceTabs = [
  { button: document.querySelector("#clients-tab"), panel: document.querySelector("#clients-view") },
  { button: document.querySelector("#projects-tab"), panel: document.querySelector("#projects-view") }
];
workspaceTabs.forEach(({ button }) => {
  button.addEventListener("click", () => {
    workspaceTabs.forEach((tab) => {
      const selected = tab.button === button;
      tab.button.setAttribute("aria-selected", String(selected));
      tab.panel.hidden = !selected;
    });
  });
  button.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const currentIndex = workspaceTabs.findIndex((tab) => tab.button === button);
    const nextIndex = event.key === "Home"
      ? 0
      : event.key === "End"
        ? workspaceTabs.length - 1
        : (currentIndex + (event.key === "ArrowRight" ? 1 : workspaceTabs.length - 1)) % workspaceTabs.length;
    workspaceTabs[nextIndex].button.click();
    workspaceTabs[nextIndex].button.focus();
  });
});

async function uploadProjectImage(file) {
  if (!file || !file.name) return "";
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
    throw new Error("Use a JPG, PNG, WebP, or GIF image.");
  }
  if (file.size > 8 * 1024 * 1024) throw new Error("Images must be 8 MB or smaller.");

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
  const path = `${crypto.randomUUID()}-${safeName}`;
  const { error } = await adminSupabase.storage
    .from("portfolio-projects")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;

  const { data } = adminSupabase.storage.from("portfolio-projects").getPublicUrl(path);
  return data.publicUrl;
}

projectForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setAdminMessage("", "");
  const formData = new FormData(projectForm);
  const id = String(formData.get("id") || "");
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const company = String(formData.get("company") || "").trim();
  const selectedFile = formData.get("image_file");
  const file = selectedFile instanceof File && selectedFile.name ? selectedFile : null;
  const submitButton = projectForm.querySelector('button[type="submit"]');

  if (!title || !description) {
    setAdminMessage("Project name and description are required.", "error");
    return;
  }
  if (formData.get("project_type") === "company" && !company) {
    setAdminMessage("Enter the company name for a company project.", "error");
    return;
  }

  submitButton.disabled = true;
  try {
    const uploadedImageUrl = await uploadProjectImage(file);
    const project = {
      slug: String(formData.get("slug") || `${slugify(title)}-${Date.now().toString(36)}`),
      title,
      description,
      project_type: formData.get("project_type"),
      category: formData.get("category"),
      category_label: String(formData.get("category_label") || "").trim() || null,
      company: company || null,
      image_url: uploadedImageUrl || String(formData.get("image_url") || "").trim() || null,
      image_alt: String(formData.get("image_alt") || "").trim() || title,
      live_url: String(formData.get("live_url") || "").trim() || null,
      store_url: String(formData.get("store_url") || "").trim() || null,
      status: String(formData.get("status") || "").trim() || null,
      tags: String(formData.get("tags") || "")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      sort_order: Number(formData.get("sort_order")) || 0,
      published: formData.get("published") === "on",
      updated_at: new Date().toISOString()
    };

    const result = id
      ? await adminSupabase.from("projects").update(project).eq("id", id)
      : await adminSupabase.from("projects").insert(project);
    if (result.error) {
      const uploadedPath = storageObjectPath(uploadedImageUrl);
      if (uploadedPath) {
        const { error: cleanupError } = await adminSupabase.storage
          .from("portfolio-projects")
          .remove([uploadedPath]);
        if (cleanupError) {
          throw new Error(`${result.error.message}. The newly uploaded image could not be removed: ${cleanupError.message}`);
        }
      }
      throw result.error;
    }
    clearProjectForm();
    await loadSavedProjects();
    setAdminMessage("Project saved. Published changes are now available on the portfolio.", "success");
  } catch (error) {
    setAdminMessage(`Could not save the project: ${error.message || error}`, "error");
  } finally {
    submitButton.disabled = false;
  }
});

connectAdsenseGoogleButton.addEventListener("click", connectAdsenseGoogle);
syncAdsenseGoogleButton.addEventListener("click", syncAdsenseGoogle);

testimonialForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(testimonialForm);
  const id = String(formData.get("id") || "");
  const testimonialText = String(formData.get("testimonial") || "").trim();
  const clientName = String(formData.get("client_name") || "").trim();
  const clientTitle = String(formData.get("client_title") || "").trim();
  const companyName = String(formData.get("company_name") || "").trim();
  const projectName = String(formData.get("project_name") || "").trim();
  const published = formData.get("published") === "on";
  const permissionConfirmed = formData.get("permission_confirmed") === "on";
  const submitButton = testimonialForm.querySelector('button[type="submit"]');

  if (published && !permissionConfirmed) {
    setTestimonialMessage("Confirm the client’s permission before publishing this feedback.", "error");
    return;
  }

  const now = new Date().toISOString();
  const existing = clientTestimonials.find((item) => item.id === id);
  const testimonial = {
    testimonial: testimonialText,
    client_name: clientName,
    client_title: clientTitle || null,
    company_name: companyName || null,
    project_name: projectName || null,
    published,
    permission_confirmed: permissionConfirmed,
    published_at: published
      ? existing?.published && existing.published_at
        ? existing.published_at
        : now
      : null,
    updated_at: now
  };

  submitButton.disabled = true;
  try {
    const result = id
      ? await adminSupabase.from("client_testimonials").update(testimonial).eq("id", id)
      : await adminSupabase.from("client_testimonials").insert(testimonial);
    if (result.error) throw result.error;

    clearTestimonialForm();
    if (await loadAdminTestimonials()) {
      setTestimonialMessage(
        published ? "Feedback saved and published on the portfolio." : "Feedback saved as a draft.",
        "success"
      );
    }
  } catch (error) {
    setTestimonialMessage(`Could not save client feedback: ${error.message || error}`, "error");
  } finally {
    submitButton.disabled = false;
  }
});

clearTestimonialFormButton.addEventListener("click", () => {
  clearTestimonialForm();
  setTestimonialMessage("");
});

async function deleteProject(project) {
  if (!window.confirm(`Delete "${project.title}"? This cannot be undone.`)) return;
  setAdminMessage("", "");
  const { error } = await adminSupabase.from("projects").delete().eq("id", project.id);
  if (error) {
    setAdminMessage(`Could not delete the project: ${error.message}`, "error");
    return;
  }
  const objectPath = storageObjectPath(project.image_url);
  if (objectPath) {
    const { error: storageError } = await adminSupabase.storage.from("portfolio-projects").remove([objectPath]);
    if (storageError) setAdminMessage(`Project deleted, but its image could not be removed: ${storageError.message}`, "error");
  }
  try {
    await loadSavedProjects();
  } catch (loadError) {
    setAdminMessage(`Project deleted, but the list could not refresh: ${loadError.message}`, "error");
    return;
  }
  if (!adminMessage.textContent) setAdminMessage("Project deleted.", "success");
}

async function initializeAdmin() {
  if (!adminConfig?.url || !adminConfig?.anonKey) {
    setupPanel.hidden = false;
    setAdminMessage("Supabase is not configured yet. The public portfolio still shows its saved preview projects.", "info");
    return;
  }
  const supabaseClient = window.getPortfolioSupabaseClient?.();
  if (!supabaseClient) {
    setAdminMessage("The Supabase client could not load. Check your internet connection and refresh.", "error");
    return;
  }

  adminSupabase = supabaseClient;
  const { data, error } = await adminSupabase.auth.getSession();
  if (error) {
    setAdminMessage(`Could not check your sign-in: ${error.message}`, "error");
    loginPanel.hidden = false;
    return;
  }
  await verifyAdmin(data.session);
  adminSupabase.auth.onAuthStateChange((_event, session) => {
    window.setTimeout(() => verifyAdmin(session), 0);
  });
}

initializeAdmin();
