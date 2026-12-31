import { isPortfolioAdmin } from "../_shared/admin-auth.js";
import {
  fetchGoogleApiJson,
  mapGoogleAdSenseSite,
  refreshGoogleAccessToken
} from "../_shared/adsense.js";
import { corsHeaders, jsonResponse, supabaseRequest } from "../_shared/meeting.js";

async function fetchAllPages(baseUrl, accessToken, resultKey) {
  const results = [];
  const visitedPageTokens = new Set();
  let pageToken = null;
  do {
    const url = new URL(baseUrl);
    url.searchParams.set("pageSize", "10000");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const response = await fetchGoogleApiJson(url.href, accessToken);
    results.push(...(response[resultKey] || []));
    pageToken = response.nextPageToken || null;
    if (pageToken && visitedPageTokens.has(pageToken)) {
      throw new Error("Google returned a repeated pagination token. Sync stopped without updating site records.");
    }
    if (pageToken) visitedPageTokens.add(pageToken);
  } while (pageToken);
  return results;
}

Deno.serve(async (request) => {
  const env = Deno.env.toObject();
  const headers = corsHeaders(request, env);
  if (!headers) return new Response("Origin is not allowed.", { status: 403 });
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405, headers);
  }

  try {
    if (!await isPortfolioAdmin(env, request.headers.get("authorization") || "")) {
      return jsonResponse({ error: "Only an authorized portfolio admin can sync AdSense sites." }, 403, headers);
    }
    if (!env.GOOGLE_ADSENSE_CLIENT_ID || !env.GOOGLE_ADSENSE_CLIENT_SECRET) {
      return jsonResponse({ error: "Google AdSense OAuth credentials are not configured in Supabase." }, 500, headers);
    }

    const connections = await supabaseRequest(
      env,
      "adsense_google_credentials?select=refresh_token&id=eq.1"
    );
    const connection = connections?.[0];
    if (!connection?.refresh_token) {
      return jsonResponse({ error: "Connect a Google AdSense account before syncing sites." }, 409, headers);
    }

    const accessToken = await refreshGoogleAccessToken(env, connection.refresh_token);
    const accounts = await fetchAllPages("https://adsense.googleapis.com/v2/accounts", accessToken, "accounts");
    if (!accounts.length) {
      return jsonResponse({ error: "Google returned no AdSense accounts. No tracked site data was changed." }, 502, headers);
    }

    const mappedSites = [];
    for (const account of accounts) {
      if (typeof account.name !== "string" || !/^accounts\/[A-Za-z0-9_-]+$/.test(account.name)) {
        throw new Error("Google returned an invalid AdSense account resource name.");
      }
      const sites = await fetchAllPages(`https://adsense.googleapis.com/v2/${account.name}/sites`, accessToken, "sites");
      mappedSites.push(...sites.map(mapGoogleAdSenseSite));
    }
    if (!mappedSites.length) {
      return jsonResponse({ error: "Google returned no AdSense sites. No tracked site data was changed." }, 502, headers);
    }

    const syncedCount = await supabaseRequest(env, "rpc/sync_adsense_sites", {
      method: "POST",
      body: JSON.stringify({ p_sites: mappedSites })
    });
    const lastSyncedAt = new Date().toISOString();
    return jsonResponse({
      synced_count: Number(syncedCount),
      last_synced_at: lastSyncedAt
    }, 200, headers);
  } catch (error) {
    console.error("AdSense site sync failed:", error);
    return jsonResponse({ error: error.message || "Could not sync AdSense sites." }, 500, headers);
  }
});
