const adminConfig = window.PORTFOLIO_SUPABASE_CONFIG;
const adminMessage = document.querySelector("#admin-message");
const setupPanel = document.querySelector("#backend-setup");
const loginPanel = document.querySelector("#login-panel");
const dashboard = document.querySelector("#admin-dashboard");
const projectForm = document.querySelector("#project-form");
const projectList = document.querySelector("#admin-project-list");
const requestList = document.querySelector("#admin-request-list");
const requestMessage = document.querySelector("#admin-request-message");
const refreshRequestsButton = document.querySelector("#refresh-requests-button");
let adminSupabase;
let savedProjects = [];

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
      project.category === "mobile" ? "Mobile" : "Web",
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
    const message = document.createElement("p");
    message.className = "admin-request-body";
    message.textContent = request.message;

    item.append(heading, meta, email, message);
    requestList.append(item);
  });
}

async function loadContactRequests() {
  refreshRequestsButton.disabled = true;
  setRequestMessage("Loading contact requests…");
  try {
    const { data, error } = await adminSupabase
      .from("contact_requests")
      .select("id, name, email, service, message, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    renderContactRequests(data);
    setRequestMessage(`Showing the latest ${data.length} request${data.length === 1 ? "" : "s"}.`);
  } catch (error) {
    requestList.replaceChildren();
    setRequestMessage(
      `Could not load requests. Run supabase/contact-requests.sql in the Supabase SQL Editor. Details: ${error.message || error}`,
      "error"
    );
  } finally {
    refreshRequestsButton.disabled = false;
  }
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
  await loadContactRequests();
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
  if (!window.supabase?.createClient) {
    setAdminMessage("The Supabase client could not load. Check your internet connection and refresh.", "error");
    return;
  }

  adminSupabase = window.supabase.createClient(adminConfig.url, adminConfig.anonKey);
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
