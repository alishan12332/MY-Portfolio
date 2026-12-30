import { isPortfolioAdmin } from "../_shared/admin-auth.js";
import { buildContactAcceptanceEmail } from "../_shared/contact-request.js";
import { sendEmail } from "../_shared/email.js";
import { corsHeaders, jsonResponse, supabaseRequest } from "../_shared/meeting.js";

const CONTACT_REQUEST_FIELDS = "id,name,email,service";

async function getContactRequest(env, id) {
  const requests = await supabaseRequest(
    env,
    `contact_requests?select=${CONTACT_REQUEST_FIELDS}&id=eq.${encodeURIComponent(id)}`
  );
  return requests?.[0] || null;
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
    const authorization = request.headers.get("authorization") || "";
    if (!await isPortfolioAdmin(env, authorization)) {
      return jsonResponse({ error: "Only an authorized portfolio admin can accept contact requests." }, 403, headers);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "A valid JSON request body is required." }, 400, headers);
    }
    if (!body || typeof body !== "object") {
      return jsonResponse({ error: "A valid contact request action is required." }, 400, headers);
    }
    if (typeof body.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id)) {
      return jsonResponse({ error: "A valid contact request ID is required." }, 400, headers);
    }
    const contactRequest = await getContactRequest(env, body.id);
    if (!contactRequest) return jsonResponse({ error: "Contact request not found." }, 404, headers);

    const email = buildContactAcceptanceEmail(contactRequest);
    await sendEmail(
      env,
      contactRequest.email,
      email.subject,
      email.text,
      env.ADMIN_NOTIFICATION_EMAIL
    );
    return jsonResponse({ email_sent: true }, 200, headers);
  } catch (error) {
    console.error("Contact request acceptance failed:", error);
    return jsonResponse({ error: error.message || "Could not accept the contact request." }, 503, headers);
  }
});
