import {
  canDeleteRepliedContactRequest,
  canDeleteCompletedMeeting,
  countPendingReviews,
  countScheduledMeetings,
  getMeetingStatusLabel
} from "../lib/meeting-metrics.js?v=20261230-3";
import {
  ADSENSE_SITE_STATUSES,
  getAdsenseReadySiteCount,
  normalizeAdsenseSiteUrl
} from "../lib/adsense-sites.js";

const adminConfig = window.PORTFOLIO_SUPABASE_CONFIG;
const adminMessage = document.querySelector("#admin-message");
const setupPanel = document.querySelector("#backend-setup");
const loginPanel = document.querySelector("#login-panel");
const dashboard = document.querySelector("#admin-dashboard");
const projectForm = document.querySelector("#project-form");
const projectList = document.querySelector("#admin-project-list");
const adsenseSiteForm = document.querySelector("#adsense-site-form");
const adsenseSiteStatus = document.querySelector("#adsense-site-status");
const adsenseSiteVerifiedAt = document.querySelector("#adsense-site-verified-at");
const adsenseSiteVerifiedCheck = document.querySelector("#adsense-site-verified-check");
const adsenseSiteList = document.querySelector("#adsense-site-list");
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
const requestDetailsDialog = document.querySelector("#request-details-dialog");
const emailSentToast = document.querySelector("#email-sent-toast");
const emailSentToastMessage = document.querySelector("#email-sent-toast-message");
const emailSentToastClose = document.querySelector("#email-sent-toast-close");
const clientContactCount = document.querySelector("#clients-contact-count");
const clientPendingReviewsCount = document.querySelector("#clients-pending-reviews-count");
const clientScheduledMeetingsCount = document.querySelector("#clients-scheduled-meetings-count");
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
let adminSupabase;
let savedProjects = [];
let contactRequests = [];
let meetingBookings = [];
let clientOrders = [];
let adsenseSites = [];
let adsenseGoogleConnected = false;
let clientTestimonials = [];
let emailSentToastTimer;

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
  document.querySelector("#project-form-heading").textContent = "Add a project";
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
  document.querySelector("#project-form-heading").textContent = "Edit project";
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
}

function currentDateInputValue() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

function configureAdsenseVerificationFields(statusSelect, dateInput, checkbox) {
  const ready = statusSelect.value === "ready";
  dateInput.required = ready;
  checkbox.disabled = !ready;
  checkbox.required = ready;
  if (!ready) checkbox.checked = false;
}

function setAdsenseSitesMessage(message, kind = "") {
  adsenseSitesMessage.textContent = message;
  adsenseSitesMessage.dataset.kind = kind;
}

function renderAdsenseSites(sites) {
  adsenseSiteList.replaceChildren();
  if (!sites.length) {
    const empty = document.createElement("p");
    empty.className = "admin-empty-list";
    empty.textContent = "No AdSense sites have been added yet.";
    adsenseSiteList.append(empty);
    return;
  }

  const statusLabels = Object.fromEntries(
    [
      ...ADSENSE_SITE_STATUSES,
      { value: "not_found", label: "Not found in connected Google account" }
    ].map(({ value, label }) => [value, label])
  );
  sites.forEach((site) => {
    const item = document.createElement("article");
    item.className = "adsense-site-item";

    const heading = document.createElement("div");
    heading.className = "adsense-site-heading";
    const link = document.createElement("a");
    link.href = site.website_url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = site.website_url;
    const details = document.createElement("p");
    details.textContent = `${site.source === "google" ? "Google AdSense · " : ""}${
      statusLabels[site.approval_status] || site.approval_status
    }${
      site.verified_at ? ` · Last checked ${new Date(`${site.verified_at}T00:00:00`).toLocaleDateString()}` : ""
    }${
      site.source === "google" && site.last_synced_at
        ? ` · Synced ${new Date(site.last_synced_at).toLocaleString()}`
        : ""
    }`;
    heading.append(link, details);

    if (site.source === "google") {
      item.append(heading);
      adsenseSiteList.append(item);
      return;
    }

    const controls = document.createElement("div");
    controls.className = "adsense-site-controls";
    const statusLabel = document.createElement("label");
    statusLabel.textContent = "Status";
    const statusSelect = document.createElement("select");
    statusSelect.setAttribute("aria-label", `AdSense status for ${site.website_url}`);
    ADSENSE_SITE_STATUSES.forEach(({ value, label }) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      statusSelect.append(option);
    });
    statusSelect.value = site.approval_status;
    statusLabel.append(statusSelect);

    const verifiedLabel = document.createElement("label");
    verifiedLabel.textContent = "Last checked";
    const verifiedAt = document.createElement("input");
    verifiedAt.type = "date";
    verifiedAt.value = site.verified_at || "";
    verifiedLabel.append(verifiedAt);

    const confirmedLabel = document.createElement("label");
    confirmedLabel.className = "admin-checkbox adsense-site-verification";
    const confirmed = document.createElement("input");
    confirmed.type = "checkbox";
    confirmed.disabled = site.approval_status !== "ready";
    confirmed.required = site.approval_status === "ready";
    confirmedLabel.append(confirmed, document.createTextNode("Verified as Ready in AdSense"));

    const save = document.createElement("button");
    save.type = "button";
    save.className = "admin-secondary-button";
    save.textContent = "Save status";
    save.addEventListener("click", async () => {
      if (statusSelect.value === "ready" && (!verifiedAt.value || !confirmed.checked)) {
        setAdsenseSitesMessage("Confirm the AdSense Ready status and enter the date you checked it.", "error");
        return;
      }
      save.disabled = true;
      try {
        const { error } = await adminSupabase
          .from("adsense_approved_sites")
          .update({
            approval_status: statusSelect.value,
            verified_at: verifiedAt.value || null,
            updated_at: new Date().toISOString()
          })
          .eq("id", site.id);
        if (error) throw error;
        if (await loadAdsenseSites()) {
          setAdsenseSitesMessage("AdSense site status updated.", "success");
        }
      } catch (error) {
        setAdsenseSitesMessage(`Could not update the site: ${error.message || error}`, "error");
      } finally {
        save.disabled = false;
      }
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "admin-delete-button";
    remove.textContent = "Delete";
    remove.addEventListener("click", async () => {
      if (!window.confirm(`Remove ${site.website_url} from the approval count?`)) return;
      remove.disabled = true;
      try {
        const { error } = await adminSupabase
          .from("adsense_approved_sites")
          .delete()
          .eq("id", site.id);
        if (error) throw error;
        if (await loadAdsenseSites()) {
          setAdsenseSitesMessage("AdSense site removed and the public count refreshed.", "success");
        }
      } catch (error) {
        setAdsenseSitesMessage(`Could not remove the site: ${error.message || error}`, "error");
      } finally {
        remove.disabled = false;
      }
    });

    statusSelect.addEventListener("change", () => {
      configureAdsenseVerificationFields(statusSelect, verifiedAt, confirmed);
    });
    controls.append(statusLabel, verifiedLabel, confirmedLabel, save, remove);
    item.append(heading, controls);
    adsenseSiteList.append(item);
  });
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
  if (!result) return;
  url.searchParams.delete("adsense_oauth");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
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
  if (!requests.length) {
    const empty = document.createElement("p");
    empty.className = "admin-empty-list";
    empty.textContent = "No contact requests yet.";
    requestList.append(empty);
    return;
  }

  requests.forEach((request) => {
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

function formatMeetingTime(value, timeZone) {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "Time unavailable";
  return new Intl.DateTimeFormat("en", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone
  }).format(date);
}

function renderMeetingBookings(bookings) {
  meetingBookingList.replaceChildren();
  if (!bookings.length) {
    const empty = document.createElement("p");
    empty.className = "admin-empty-list";
    empty.textContent = "No client meetings have been booked yet.";
    meetingBookingList.append(empty);
    return;
  }

  bookings.forEach((booking) => {
    const item = document.createElement("article");
    item.className = "admin-meeting-item";
    const heading = document.createElement("div");
    heading.className = "admin-meeting-heading";
    const title = document.createElement("h3");
    title.textContent = booking.name;
    const status = document.createElement("span");
    const isScheduled = booking.status === "confirmed" && booking.client_confirmation_status === "sent";
    status.className = `admin-meeting-status${isScheduled || booking.status === "completed" ? " is-completed" : ""}`;
    status.textContent = getMeetingStatusLabel(booking);
    heading.append(title, status);

    const time = document.createElement("p");
    time.className = "admin-meeting-time";
    time.textContent = formatMeetingTime(booking.start_at, booking.timezone);
    const service = document.createElement("p");
    service.className = "admin-meeting-service";
    service.textContent = booking.service;
    const email = document.createElement("a");
    email.className = "admin-request-email";
    email.href = `mailto:${booking.email}`;
    email.textContent = booking.email;
    const summary = document.createElement("p");
    summary.className = "admin-meeting-summary";
    summary.textContent = booking.project_summary;
    item.append(heading, time);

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

    item.append(service, email, summary);

    if (booking.meeting_url) {
      const meetingLink = document.createElement("a");
      meetingLink.className = "admin-meeting-link";
      meetingLink.href = booking.meeting_url;
      meetingLink.target = "_blank";
      meetingLink.rel = "noopener noreferrer";
      meetingLink.textContent = "Open meeting";
      item.append(meetingLink);
    }

    const adminNotification = document.createElement("p");
    adminNotification.className = `admin-notification-status is-${booking.admin_notification_status}`;
    adminNotification.textContent = booking.admin_notification_status === "sent"
      ? "Admin email sent"
      : booking.admin_notification_status === "failed"
        ? `Admin email failed: ${booking.admin_notification_error || "check Supabase function logs"}`
        : "Admin email pending";
    item.append(adminNotification);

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
    item.append(clientNotification);

    if (booking.status === "pending") {
      const actions = document.createElement("div");
      actions.className = "admin-meeting-actions";
      const confirm = document.createElement("button");
      confirm.type = "button";
      confirm.className = "admin-request-open";
      confirm.textContent = "Confirm and email client";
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
      item.append(resend);
    }

    if (booking.status === "confirmed") {
      const complete = document.createElement("button");
      complete.type = "button";
      complete.className = "admin-request-open";
      complete.textContent = "Mark meeting complete";
      complete.addEventListener("click", () => reviewMeeting(booking, "complete"));
      item.append(complete);
    }
    meetingBookingList.append(item);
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
      `${days}, ${data.opening_time.slice(0, 5)}-${data.closing_time.slice(0, 5)} ${data.timezone}, ${data.slot_minutes}-minute meetings.`;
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

async function reviewMeeting(booking, action) {
  if (action === "delete" && !window.confirm(
    "Delete this completed meeting from the admin list? Its Google Calendar event will remain."
  )) {
    return;
  }

  setMeetingBookingsMessage(
    action === "confirm"
      ? "Confirming meeting and emailing the client..."
      : action === "delete"
        ? "Deleting completed meeting..."
        : "Updating meeting request..."
  );
  let finalMessage;
  let finalKind = "";
  try {
    const { data, error } = await adminSupabase.functions.invoke("meeting-confirm", {
      body: { id: booking.id, action }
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
    finalMessage = action === "delete"
      ? "Completed meeting deleted from the admin list. Its Google Calendar event was left unchanged."
      : data?.client_notified === false
        ? "Meeting status updated, but the client email failed. Check the notification status and retry."
        : action === "confirm"
          ? "Meeting confirmed and client email sent."
          : action === "decline"
            ? "Request declined and the client was notified."
            : "Meeting updated.";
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
    loadAdminTestimonials()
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
refreshMeetingsButton.addEventListener("click", loadMeetingBookings);
refreshClientOrdersButton.addEventListener("click", loadClientOrders);
saveMeetingSettingsButton.addEventListener("click", saveMeetingSettings);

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

adsenseSiteStatus.addEventListener("change", () => {
  configureAdsenseVerificationFields(
    adsenseSiteStatus,
    adsenseSiteVerifiedAt,
    adsenseSiteVerifiedCheck
  );
});
adsenseSiteVerifiedAt.value = currentDateInputValue();
adsenseSiteForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(adsenseSiteForm);
  const submitButton = adsenseSiteForm.querySelector('button[type="submit"]');
  const approvalStatus = String(formData.get("approval_status") || "");
  const verifiedAt = String(formData.get("verified_at") || "");
  let websiteUrl;

  try {
    websiteUrl = normalizeAdsenseSiteUrl(String(formData.get("website_url") || ""));
  } catch (error) {
    setAdsenseSitesMessage(error.message || String(error), "error");
    return;
  }
  if (approvalStatus === "ready" && (!verifiedAt || !adsenseSiteVerifiedCheck.checked)) {
    setAdsenseSitesMessage("Confirm the AdSense Ready status and enter the date you checked it.", "error");
    return;
  }

  submitButton.disabled = true;
  try {
    const { error } = await adminSupabase
      .from("adsense_approved_sites")
      .insert({
        website_url: websiteUrl,
        approval_status: approvalStatus,
        verified_at: verifiedAt || null
      });
    if (error) throw error;

    adsenseSiteForm.reset();
    adsenseSiteVerifiedAt.value = currentDateInputValue();
    configureAdsenseVerificationFields(
      adsenseSiteStatus,
      adsenseSiteVerifiedAt,
      adsenseSiteVerifiedCheck
    );
    if (await loadAdsenseSites()) {
      setAdsenseSitesMessage("Website added. Only verified Ready sites affect the public count.", "success");
    }
  } catch (error) {
    setAdsenseSitesMessage(`Could not add the website: ${error.message || error}`, "error");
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
