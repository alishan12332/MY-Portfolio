import { isPortfolioAdmin } from "../_shared/admin-auth.js";
import {
  createAdSenseState,
  getAdSenseRedirectUri,
  hashAdSenseState
} from "../_shared/adsense.js";
import { corsHeaders, jsonResponse, supabaseRequest } from "../_shared/meeting.js";

Deno.serve(async (request) => {
  const env = Deno.env.toObject();
  const headers = corsHeaders(request, env);
  if (!headers) return new Response("Origin is not allowed.", { status: 403 });
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405, headers);
  }

  try {
    const authorization = request.headers.get("authorization") || "";
    if (!await isPortfolioAdmin(env, authorization)) {
      return jsonResponse({ error: "Only an authorized portfolio admin can connect AdSense." }, 403, headers);
    }
    if (!env.GOOGLE_ADSENSE_CLIENT_ID || !env.GOOGLE_ADSENSE_CLIENT_SECRET) {
      return jsonResponse({ error: "Google AdSense OAuth credentials are not configured in Supabase." }, 500, headers);
    }

    const state = createAdSenseState();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await supabaseRequest(env, `adsense_oauth_states?expires_at=lt.${encodeURIComponent(new Date().toISOString())}`, {
      method: "DELETE"
    });
    await supabaseRequest(env, "adsense_oauth_states", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        state_hash: await hashAdSenseState(state),
        expires_at: expiresAt
      })
    });

    const authorizationUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authorizationUrl.search = new URLSearchParams({
      client_id: env.GOOGLE_ADSENSE_CLIENT_ID,
      redirect_uri: getAdSenseRedirectUri(env),
      response_type: "code",
      scope: "openid email https://www.googleapis.com/auth/adsense.readonly",
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      state
    }).toString();

    return jsonResponse({ authorization_url: authorizationUrl.href }, 200, headers);
  } catch (error) {
    console.error("Could not start AdSense authorization:", error);
    return jsonResponse({ error: error.message || "Could not start AdSense authorization." }, 500, headers);
  }
});
