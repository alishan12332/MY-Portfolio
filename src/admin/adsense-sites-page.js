import { getAdsenseReadySiteCount } from "../lib/adsense-sites.js?v=20261231-1";
import { createAdsenseSiteCard } from "./adsense-site-cards.js?v=20261231-1";

const adminSupabase = window.getPortfolioSupabaseClient?.();
const connectionLabel = document.querySelector("#adsense-google-connection");
const connectLink = document.querySelector("#adsense-connect-link");
const syncButton = document.querySelector("#adsense-sync-button");
const readyCount = document.querySelector("#admin-adsense-ready-count");
const totalLabel = document.querySelector("#adsense-sites-total");
const siteList = document.querySelector("#adsense-site-list");
const message = document.querySelector("#adsense-sites-message");
let googleConnected = false;

function setMessage(text, kind = "") {
  message.textContent = text;
  message.dataset.kind = kind;
}

async function loadSites() {
  setMessage("Loading AdSense sites...");
  readyCount.textContent = "—";
  const { data, error } = await adminSupabase
    .from("adsense_approved_sites")
    .select("id, website_url, approval_status, verified_at, source, google_site_name, last_synced_at")
    .order("created_at", { ascending: false });
  if (error) throw error;

  const sites = data || [];
  siteList.replaceChildren();
  if (!sites.length) {
    const empty = document.createElement("p");
    empty.className = "admin-empty-list";
    empty.textContent = "No AdSense sites have been synced from Google yet.";
    siteList.append(empty);
  } else {
    sites.forEach((site) => {
      siteList.append(createAdsenseSiteCard(site, deleteUnsyncedSite));
    });
  }

  totalLabel.textContent = `Showing all ${sites.length} site${sites.length === 1 ? "" : "s"}.`;
  readyCount.textContent = String(await getAdsenseReadySiteCount(adminSupabase));
  setMessage("Site list loaded.", "success");
}

async function loadGoogleConnection() {
  try {
    const { data, error } = await adminSupabase.functions.invoke("adsense-google-status", {
      body: {}
    });
    if (error) throw new Error(error.message || error);

    googleConnected = data?.connected === true;
    connectionLabel.textContent = googleConnected
      ? `Connected: ${data.connected_email}`
      : "Google account not connected";
  } catch (error) {
    googleConnected = false;
    connectionLabel.textContent = `Connection status unavailable: ${error.message || error}`;
  }
  connectLink.hidden = googleConnected;
  syncButton.disabled = !googleConnected;
}

async function deleteUnsyncedSite(site, button) {
  if (!window.confirm(`Remove the unsynced record for ${site.website_url}?`)) return;
  button.disabled = true;
  try {
    const { error } = await adminSupabase
      .from("adsense_approved_sites")
      .delete()
      .eq("id", site.id);
    if (error) throw error;
    await loadSites();
    setMessage("Unsynced record removed.", "success");
  } catch (error) {
    setMessage(`Could not remove the record: ${error.message || error}`, "error");
  } finally {
    button.disabled = false;
  }
}

async function syncGoogleSites() {
  if (!googleConnected) {
    setMessage("Connect a Google AdSense account before syncing.", "error");
    return;
  }

  syncButton.disabled = true;
  setMessage("Reading site statuses from Google AdSense...");
  try {
    const { data, error } = await adminSupabase.functions.invoke("adsense-sync", {
      body: {}
    });
    if (error) throw new Error(`Could not sync AdSense sites: ${error.message || error}`);
    const syncedCount = Number(data?.synced_count);
    if (!Number.isSafeInteger(syncedCount) || syncedCount < 1) {
      throw new Error("Google sync returned an invalid site count.");
    }

    await loadSites();
    await loadGoogleConnection();
    setMessage(
      `Synced ${syncedCount} site${syncedCount === 1 ? "" : "s"} from Google. The public Ready count is refreshed.`,
      "success"
    );
  } catch (error) {
    setMessage(error.message || String(error), "error");
  } finally {
    syncButton.disabled = !googleConnected;
  }
}

async function initialize() {
  if (!adminSupabase) {
    throw new Error("The Supabase client could not load.");
  }

  const { data, error } = await adminSupabase.auth.getSession();
  if (error) throw error;
  if (!data.session) {
    window.location.replace("admin.html");
    return;
  }

  const { data: isAdmin, error: authorizationError } = await adminSupabase.rpc("is_portfolio_admin");
  if (authorizationError) throw authorizationError;
  if (!isAdmin) {
    window.location.replace("admin.html");
    return;
  }

  await Promise.all([loadGoogleConnection(), loadSites()]);
}

syncButton.addEventListener("click", syncGoogleSites);
initialize().catch((error) => {
  setMessage(`Could not load AdSense sites: ${error.message || error}`, "error");
});
