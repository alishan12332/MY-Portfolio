import { countProjectCategories } from "../lib/project-categories.js";
import { getAdsenseReadySiteCount } from "../lib/adsense-sites.js";
import { getPublicContactEmail } from "../lib/contact-email.js?v=20261231-1";
import { applyPortfolioAppearance } from "../lib/portfolio-appearance.js?v=20270102-1";

const servicesShowreel = document.querySelector("#services-showreel");
if (servicesShowreel && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const clips = [
    "assets/videos/devices.mp4",
    "assets/videos/mobile-shopping.mp4",
    "assets/videos/tablet-browsing.mp4"
  ];
  let clipIndex = 0;
  let isSwitchingClip = false;

  const playNextClip = () => {
    if (isSwitchingClip) return;
    isSwitchingClip = true;
    clipIndex = (clipIndex + 1) % clips.length;
    servicesShowreel.classList.add("is-transitioning");
    servicesShowreel.src = clips[clipIndex];
    servicesShowreel.load();
  };

  servicesShowreel.addEventListener("loadeddata", () => {
    isSwitchingClip = false;
    servicesShowreel.classList.remove("is-transitioning");
    const playback = servicesShowreel.play();
    if (playback) playback.catch(() => servicesShowreel.classList.add("is-paused"));
  });
  servicesShowreel.addEventListener("timeupdate", () => {
    if (servicesShowreel.currentTime >= 6) playNextClip();
  });
  servicesShowreel.addEventListener("ended", playNextClip);
  servicesShowreel.src = clips[clipIndex];
  servicesShowreel.load();
}

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("visible");
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll(".reveal").forEach((element) => revealObserver.observe(element));

const filterButtons = [...document.querySelectorAll(".project-filters button")];
let activeProjectFilter = "all";

function updateProjectCounts() {
  const projectCards = [...document.querySelectorAll(".project-card")];
  const counts = countProjectCategories(projectCards.map((card) => card.dataset.category));
  filterButtons.forEach((button) => {
    const count = button.querySelector("[data-filter-count]");
    if (!count) return;
    count.textContent = String(counts[button.dataset.filter] || 0);
  });
}

function applyProjectFilter() {
  const projectCards = [...document.querySelectorAll(".project-card")];
  const projectGroups = [...document.querySelectorAll(".project-group")];

  updateProjectCounts();
  projectCards.forEach((card) => {
    card.classList.toggle(
      "hidden",
      activeProjectFilter !== "all" && card.dataset.category !== activeProjectFilter
    );
  });

  projectGroups.forEach((group) => {
    group.hidden = !group.querySelector(".project-card:not(.hidden)");
  });
}

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    filterButtons.forEach((item) => {
      item.classList.remove("active");
      item.setAttribute("aria-pressed", "false");
    });
    button.classList.add("active");
    button.setAttribute("aria-pressed", "true");
    activeProjectFilter = button.dataset.filter;
    applyProjectFilter();
  });
});

updateProjectCounts();

async function loadPublicContactEmail() {
  const links = document.querySelectorAll("[data-public-contact-email]");
  if (!links.length) return;
  try {
    const supabase = window.getPortfolioSupabaseClient?.();
    if (!supabase) throw new Error("The Supabase client could not load.");
    const email = await getPublicContactEmail(supabase);
    links.forEach((link) => {
      link.href = `mailto:${email}`;
      const label = link.querySelector("[data-contact-email-label]");
      if (label) label.textContent = `${label.dataset.contactEmailPrefix || ""}${email}`;
    });
  } catch (error) {
    console.error("Could not load the public contact email:", error);
  }
}

loadPublicContactEmail();

async function loadPortfolioAppearance() {
  try {
    const supabase = window.getPortfolioSupabaseClient?.();
    if (!supabase) throw new Error("The Supabase client could not load.");
    await applyPortfolioAppearance(supabase);
  } catch (error) {
    console.error("Could not load the public portfolio appearance:", error);
  }
}

loadPortfolioAppearance();

let adsenseCountRequestPending = false;
async function loadAdsenseReadySiteCount() {
  const countElement = document.querySelector("#adsense-ready-site-count");
  const message = document.querySelector("#adsense-approval-message");
  if (!countElement || !message || adsenseCountRequestPending) return;

  adsenseCountRequestPending = true;
  try {
    if (!window.PORTFOLIO_SUPABASE_CONFIG?.url || !window.PORTFOLIO_SUPABASE_CONFIG?.anonKey) {
      throw new Error("The public count needs a Supabase connection.");
    }
    const supabase = window.getPortfolioSupabaseClient?.();
    if (!supabase) throw new Error("The Supabase client could not load.");
    const count = await getAdsenseReadySiteCount(supabase);
    countElement.textContent = String(count);
    message.hidden = true;
  } catch (error) {
    countElement.textContent = "—";
    message.textContent = `AdSense site count unavailable: ${error.message || error}`;
    message.hidden = false;
  } finally {
    adsenseCountRequestPending = false;
  }
}

loadAdsenseReadySiteCount();
window.setInterval(() => {
  if (document.visibilityState === "visible") loadAdsenseReadySiteCount();
}, 60_000);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") loadAdsenseReadySiteCount();
});

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function safeProjectUrl(value) {
  if (typeof value !== "string" || value.trim() === "") return "";
  try {
    const url = new URL(value.trim(), window.location.href);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function projectTags(project) {
  if (!Array.isArray(project.tags)) return "";
  return project.tags
    .filter((tag) => typeof tag === "string" && tag.trim())
    .map((tag) => `<span>${escapeHtml(tag.trim())}</span>`)
    .join("");
}

function renderProject(project, index) {
  const title = escapeHtml(project.title);
  const description = escapeHtml(project.description);
  const category = ["web", "mobile", "adsense"].includes(project.category) ? project.category : "web";
  const imageUrl = safeProjectUrl(project.image_url);
  const imageAlt = escapeHtml(project.image_alt || project.title);
  const image = (className) => imageUrl
    ? `<img class="${className}" src="${escapeHtml(imageUrl)}" alt="${imageAlt}" loading="lazy" />`
    : "";
  const tags = projectTags(project);
  const isCompany = project.project_type === "company";

  if (isCompany) {
    const company = escapeHtml(project.company || "Company project");
    const storeUrl = safeProjectUrl(project.store_url);
    const liveUrl = safeProjectUrl(project.live_url);
    const destinations = [
      storeUrl && {
        url: storeUrl,
        icon: "play_arrow",
        label: "Available on Google Play"
      },
      liveUrl && {
        url: liveUrl,
        icon: "arrow_outward",
        label: "Visit website"
      }
    ].filter(Boolean);
    return `
      <article class="project-card company-logo-card reveal" data-category="${category}">
        <div class="project-visual company-logo-visual visual-blue">${image("company-logo")}</div>
        <div class="project-info">
          <div>
            <p class="project-company">${company}</p>
            ${project.category_label ? `<p class="project-service-category">${escapeHtml(project.category_label)}</p>` : ""}
            <h3>${title}</h3>
            <p class="project-description">${description}</p>
            ${destinations.map(({ url, icon, label }) => `<a class="project-platform" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"><span class="material-symbols-rounded" aria-hidden="true">${icon}</span> ${label}</a>`).join("")}
            <div class="project-tags">${tags}</div>
          </div>
          ${project.status ? `<span class="project-complete"><span class="material-symbols-rounded" aria-hidden="true">check</span> ${escapeHtml(project.status)}</span>` : ""}
        </div>
      </article>`;
  }

  const liveUrl = safeProjectUrl(project.live_url);
  const accentClasses = ["visual-peach", "visual-mint", "visual-purple"];
  const accentClass = accentClasses[index % accentClasses.length];
  const status = escapeHtml(project.status || "Project");
  const categoryLabel = category === "mobile"
    ? "Mobile experience"
    : category === "adsense"
      ? "Google AdSense readiness"
      : "Web experience";
  return `
    <article class="project-card reveal" data-category="${category}">
      <div class="project-visual ${accentClass}">
        <span class="project-index">${String(index + 1).padStart(2, "0")}</span>
        <div class="project-status">${status}</div>
        ${image("project-preview-image")}
      </div>
      <div class="project-info">
        <div>
          <p>${escapeHtml(project.category_label || categoryLabel)}</p>
          <h3>${title}</h3>
          <p class="project-description">${description}</p>
          <div class="project-tags">${tags}</div>
        </div>
        ${liveUrl ? `<a class="project-arrow" href="${escapeHtml(liveUrl)}" target="_blank" rel="noopener noreferrer" aria-label="View ${title}"><span class="material-symbols-rounded" aria-hidden="true">arrow_outward</span></a>` : ""}
      </div>
    </article>`;
}

function showProjectDataStatus(message, kind) {
  const status = document.querySelector("#project-data-status");
  if (!status) return;
  status.textContent = message;
  status.dataset.kind = kind || "info";
  status.hidden = false;
}

async function loadDatabaseProjects() {
  const config = window.PORTFOLIO_SUPABASE_CONFIG;
  if (!config?.url || !config?.anonKey || !document.querySelector("#personal-project-grid")) return;
  if (!window.supabase?.createClient) {
    showProjectDataStatus("Project database client did not load. Check your internet connection and refresh.", "error");
    return;
  }

  const supabase = window.getPortfolioSupabaseClient?.();
  if (!supabase) {
    showProjectDataStatus("The database client could not load. Check your internet connection and refresh.", "error");
    return;
  }
  try {
    const { data, error } = await supabase
      .from("projects")
      .select("id, title, description, project_type, category, category_label, company, image_url, image_alt, live_url, store_url, tags, status, sort_order")
      .eq("published", true)
      .order("sort_order", { ascending: true });

    if (error) throw error;

    const personalProjects = data.filter((project) => project.project_type === "personal");
    const companyProjects = data.filter((project) => project.project_type === "company");
    document.querySelector("#personal-project-grid").innerHTML = personalProjects
      .map((project, index) => renderProject(project, index))
      .join("");
    document.querySelector("#company-project-grid").innerHTML = companyProjects
      .map((project, index) => renderProject(project, index))
      .join("");

    document.querySelectorAll(".project-card.reveal").forEach((card) => revealObserver.observe(card));
    applyProjectFilter();
    if (!data.length) showProjectDataStatus("No published projects are in the database yet.", "info");
  } catch (error) {
    showProjectDataStatus(`Could not load projects from the database: ${error.message || error}`, "error");
  }
}

loadDatabaseProjects();

function renderClientTestimonials(testimonials) {
  const section = document.querySelector("#client-feedback");
  const grid = document.querySelector("#client-testimonial-grid");
  const status = document.querySelector("#client-testimonial-status");
  grid.replaceChildren();

  testimonials.forEach((testimonial) => {
    const card = document.createElement("article");
    card.className = "client-testimonial-card reveal";

    const quoteIcon = document.createElement("span");
    quoteIcon.className = "material-symbols-rounded testimonial-quote-icon";
    quoteIcon.setAttribute("aria-hidden", "true");
    quoteIcon.textContent = "format_quote";

    const quote = document.createElement("blockquote");
    quote.textContent = testimonial.testimonial;

    const attribution = document.createElement("div");
    attribution.className = "testimonial-attribution";
    const client = document.createElement("strong");
    client.textContent = testimonial.client_name;
    attribution.append(client);

    const details = [testimonial.client_title, testimonial.company_name].filter(Boolean).join(" · ");
    if (details) {
      const detailLine = document.createElement("p");
      detailLine.textContent = details;
      attribution.append(detailLine);
    }

    if (testimonial.project_name) {
      const project = document.createElement("p");
      project.className = "testimonial-project";
      project.textContent = `Project: ${testimonial.project_name}`;
      attribution.append(project);
    }

    card.append(quoteIcon, quote, attribution);
    grid.append(card);
  });

  section.hidden = testimonials.length === 0;
  status.hidden = true;
  grid.querySelectorAll(".reveal").forEach((card) => revealObserver.observe(card));
}

async function loadClientTestimonials() {
  const section = document.querySelector("#client-feedback");
  const status = document.querySelector("#client-testimonial-status");
  if (!section || !status) return;
  if (!window.PORTFOLIO_SUPABASE_CONFIG?.url || !window.PORTFOLIO_SUPABASE_CONFIG?.anonKey) return;

  try {
    const supabase = window.getPortfolioSupabaseClient?.();
    if (!supabase) throw new Error("The database client could not load.");
    const { data, error } = await supabase
      .from("client_testimonials")
      .select("testimonial, client_name, client_title, company_name, project_name, created_at")
      .eq("published", true)
      .eq("permission_confirmed", true)
      .order("published_at", { ascending: false })
      .limit(5);
    if (error) throw error;
    renderClientTestimonials(data || []);
  } catch {
    section.hidden = false;
    status.textContent = "Client feedback is temporarily unavailable.";
    status.hidden = false;
  }
}

loadClientTestimonials();

const contactForm = document.querySelector("#contact-form");
contactForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = contactForm.querySelector('button[type="submit"]');
  const status = document.querySelector("#contact-form-status");
  const config = window.PORTFOLIO_SUPABASE_CONFIG;
  if (!config?.url || !config?.anonKey) {
    status.textContent = "The contact form is not connected to the database yet. Please use the email link below.";
    status.dataset.kind = "error";
    status.hidden = false;
    return;
  }
  const supabase = window.getPortfolioSupabaseClient?.();
  if (!supabase) {
    status.textContent = "The database client could not load. Please try again or use the email link below.";
    status.dataset.kind = "error";
    status.hidden = false;
    return;
  }

  const formData = new FormData(contactForm);
  const request = {
    name: String(formData.get("name") || "").trim(),
    email: String(formData.get("email") || "").trim(),
    service: String(formData.get("service") || "").trim(),
    message: String(formData.get("message") || "").trim()
  };
  if (request.name.length < 2 || request.message.length < 5) {
    status.textContent = "Enter your name and a project description before sending.";
    status.dataset.kind = "error";
    status.hidden = false;
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = "Sending request...";
  status.hidden = true;

  try {
    const { error } = await supabase.from("contact_requests").insert(request);
    if (error) throw error;
    contactForm.reset();
    status.textContent = "Thanks for reaching out. Your request is pending admin review. After approval, check your Spam folder too if you don't see the confirmation email.";
    status.dataset.kind = "success";
    status.hidden = false;
  } catch (error) {
    status.textContent = `Could not send your request: ${error.message || error}. Please try again or use the email link below.`;
    status.dataset.kind = "error";
    status.hidden = false;
  } finally {
    submitButton.disabled = false;
    submitButton.innerHTML = 'Send project request <span class="material-symbols-rounded" aria-hidden="true">arrow_forward</span>';
  }
});

document.querySelector("#year").textContent = new Date().getFullYear();
