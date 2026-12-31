import { getAdSenseRedirectUri, hashAdSenseState } from "../_shared/adsense.js";
import { supabaseRequest } from "../_shared/meeting.js";

function adminRedirect(env, status) {
  const adminUrl = new URL(env.ADMIN_SITE_URL);
  const allowedOrigins = (env.ALLOWED_ORIGINS || "").split(",").map((origin) => origin.trim());
  if (adminUrl.protocol !== "https:" || !allowedOrigins.includes(adminUrl.origin)) {
    throw new Error("The admin URL is not configured as an allowed HTTPS origin.");
  }
  adminUrl.searchParams.set("adsense_oauth", status);
  return Response.redirect(adminUrl.href, 303);
}

Deno.serve(async (request) => {
  if (request.method !== "GET") {
    return new Response("Method not allowed.", { status: 405 });
  }

  const env = Deno.env.toObject();
  try {
    const url = new URL(request.url);
    const state = url.searchParams.get("state");
    if (!state || state.length > 200) return adminRedirect(env, "failed");

    const stateHash = await hashAdSenseState(state);
    const states = await supabaseRequest(
      env,
      `adsense_oauth_states?state_hash=eq.${encodeURIComponent(stateHash)}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&select=state_hash`,
      { method: "DELETE", headers: { Prefer: "return=representation" } }
    );
    if (!states?.length) return adminRedirect(env, "failed");
    if (url.searchParams.has("error")) return adminRedirect(env, "cancelled");

    const code = url.searchParams.get("code");
    if (!code || !env.GOOGLE_ADSENSE_CLIENT_ID || !env.GOOGLE_ADSENSE_CLIENT_SECRET) {
      return adminRedirect(env, "failed");
    }

    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.GOOGLE_ADSENSE_CLIENT_ID,
        client_secret: env.GOOGLE_ADSENSE_CLIENT_SECRET,
        code,
        grant_type: "authorization_code",
        redirect_uri: getAdSenseRedirectUri(env)
      })
    });
    const token = await tokenResponse.json();
    if (!tokenResponse.ok || !token.access_token || !token.refresh_token) {
      console.error("Google AdSense OAuth exchange failed:", token?.error || tokenResponse.status);
      return adminRedirect(env, "failed");
    }

    const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${token.access_token}` }
    });
    const profile = await profileResponse.json();
    if (!profileResponse.ok || !profile.email || profile.email_verified !== true) {
      console.error("Could not verify the connected Google account email.");
      return adminRedirect(env, "failed");
    }

    await supabaseRequest(env, "adsense_google_credentials?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({
        id: 1,
        refresh_token: token.refresh_token,
        connected_email: profile.email,
        connected_at: new Date().toISOString()
      })
    });
    return adminRedirect(env, "connected");
  } catch (error) {
    console.error("AdSense OAuth callback failed:", error);
    try {
      return adminRedirect(env, "failed");
    } catch (redirectError) {
      console.error("Could not return to the admin dashboard:", redirectError);
      return new Response("AdSense authorization could not be completed. Check the Supabase function logs.", {
        status: 500,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }
  }
});
