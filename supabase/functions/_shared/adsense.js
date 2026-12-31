export function getAdSenseRedirectUri(env) {
  const projectUrl = new URL(env.SUPABASE_URL);
  return new URL("/functions/v1/adsense-oauth-callback", projectUrl).href;
}

export async function hashAdSenseState(state) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(state));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function createAdSenseState() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export async function refreshGoogleAccessToken(env, refreshToken) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_ADSENSE_CLIENT_ID,
      client_secret: env.GOOGLE_ADSENSE_CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: refreshToken
    })
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) {
    throw new Error("Google authorization expired or was revoked. Reconnect the AdSense account.");
  }
  return result.access_token;
}

export async function fetchGoogleApiJson(url, accessToken) {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  const result = await response.json();
  if (!response.ok) {
    console.error("Google AdSense API request failed:", response.status, result?.error?.status);
    throw new Error(
      `Google AdSense API request failed (HTTP ${response.status}). Verify that the AdSense Management API is enabled and the connected account can access AdSense.`
    );
  }
  return result;
}

export function mapGoogleAdSenseSite(site) {
  const statuses = {
    READY: "ready",
    GETTING_READY: "getting_ready",
    REQUIRES_REVIEW: "requires_review",
    NEEDS_ATTENTION: "needs_attention"
  };
  const approvalStatus = statuses[site?.state];
  if (!approvalStatus) {
    throw new Error(`Google returned an unsupported AdSense site state: ${site?.state || "unspecified"}.`);
  }
  if (typeof site.domain !== "string" || !site.domain.trim() || typeof site.name !== "string" || !site.name.trim()) {
    throw new Error("Google returned an AdSense site without a valid domain or resource name.");
  }

  let url;
  try {
    url = new URL(`https://${site.domain.trim()}`);
  } catch {
    throw new Error("Google returned an invalid AdSense site domain.");
  }
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("Google returned an invalid AdSense site domain.");
  }

  return {
    website_url: url.origin,
    approval_status: approvalStatus,
    google_site_name: site.name
  };
}
