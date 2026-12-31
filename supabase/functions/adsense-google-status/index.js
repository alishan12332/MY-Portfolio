import { isPortfolioAdmin } from "../_shared/admin-auth.js";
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
    if (!await isPortfolioAdmin(env, request.headers.get("authorization") || "")) {
      return jsonResponse({ error: "Only an authorized portfolio admin can view AdSense connection status." }, 403, headers);
    }

    const records = await supabaseRequest(
      env,
      "adsense_google_credentials?select=connected_email,connected_at,last_synced_at&id=eq.1"
    );
    const connection = records?.[0];
    return jsonResponse({
      connected: Boolean(connection),
      connected_email: connection?.connected_email || null,
      connected_at: connection?.connected_at || null,
      last_synced_at: connection?.last_synced_at || null
    }, 200, headers);
  } catch (error) {
    console.error("Could not read AdSense connection status:", error);
    return jsonResponse({ error: error.message || "Could not read AdSense connection status." }, 500, headers);
  }
});
