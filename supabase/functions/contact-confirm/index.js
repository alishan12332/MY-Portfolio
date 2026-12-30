import { isPortfolioAdmin } from "../_shared/admin-auth.js";
import { buildContactAcceptanceEmail } from "../_shared/contact-request.js";
import { sendEmail } from "../_shared/email.js";
import { corsHeaders, jsonResponse, supabaseRequest } from "../_shared/meeting.js";

const CONTACT_REQUEST_FIELDS = "id,name,email,service,status,email_error,email_sent_at";

async function getContactRequest(env, id) {
  const requests = await supabaseRequest(
    env,
    `contact_requests?select=${CONTACT_REQUEST_FIELDS}&id=eq.${encodeURIComponent(id)}`
  );
  return requests?.[0] || null;
}

async function updateContactRequest(env, id, statusFilter, update) {
  return await supabaseRequest(
    env,
    `contact_requests?id=eq.${encodeURIComponent(id)}&status=${statusFilter}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(update)
    }
  );
}

async function deleteContactRequest(env, id) {
  return await supabaseRequest(
    env,
    `contact_requests?id=eq.${encodeURIComponent(id)}&status=eq.sent&select=id`,
    {
      method: "DELETE",
      headers: { Prefer: "return=representation" }
    }
  );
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
      return jsonResponse({ error: "Only an authorized portfolio admin can manage contact requests." }, 403, headers);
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
    const action = body.action || "confirm";
    if (!["confirm", "delete"].includes(action)) {
      return jsonResponse({ error: "Choose confirm or delete." }, 400, headers);
    }
    const contactRequest = await getContactRequest(env, body.id);
    if (!contactRequest) return jsonResponse({ error: "Contact request not found." }, 404, headers);

    if (action === "delete") {
      if (contactRequest.status !== "sent") {
        return jsonResponse({ error: "Only replied contact requests can be deleted." }, 409, headers);
      }
      const deleted = await deleteContactRequest(env, contactRequest.id);
      if (!deleted?.length) {
        return jsonResponse({ error: "This replied contact request was already removed or updated." }, 409, headers);
      }
      return jsonResponse({ deleted: true }, 200, headers);
    }

    const email = buildContactAcceptanceEmail(contactRequest, env);
    const claimed = await updateContactRequest(env, contactRequest.id, "in.(pending,failed)", {
      status: "sending",
      email_error: null
    });
    if (!claimed?.length) {
      const latest = await getContactRequest(env, contactRequest.id);
      if (latest?.status === "sent") {
        return jsonResponse({ error: "This request has already been emailed.", status: "sent" }, 409, headers);
      }
      if (latest?.status === "sending") {
        return jsonResponse({
          error: "Email delivery is already in progress or needs checking. Retry is blocked to avoid duplicates.",
          status: "sending"
        }, 409, headers);
      }
      return jsonResponse({ error: "This request is not available for confirmation.", status: latest?.status }, 409, headers);
    }

    try {
      await sendEmail(
        env,
        contactRequest.email,
        email.subject,
        email.text,
        env.ADMIN_NOTIFICATION_EMAIL,
        email.html
      );
    } catch (error) {
      const uncertain = error?.deliveryState === "unknown";
      const status = uncertain ? "sending" : "failed";
      const message = uncertain
        ? "Email delivery is uncertain. Check Gmail Sent before retrying; retry is blocked to avoid duplicates."
        : "Gmail could not send the email. Check the SMTP settings, then retry.";

      let failureRecorded = false;
      try {
        const updated = await updateContactRequest(env, contactRequest.id, "eq.sending", {
          status,
          email_error: message
        });
        failureRecorded = Boolean(updated?.length);
      } catch (updateError) {
        console.error("Could not record contact email failure:", updateError);
      }
      console.error("Contact request email failed:", error);
      if (!failureRecorded) {
        return jsonResponse({
          error: "Gmail could not send the email, but the delivery status could not be saved. Retry is blocked until the request status is checked.",
          status: "sending"
        }, 503, headers);
      }
      return jsonResponse({ error: message, status }, 503, headers);
    }

    let sent;
    try {
      sent = await updateContactRequest(env, contactRequest.id, "eq.sending", {
        status: "sent",
        email_sent_at: new Date().toISOString(),
        email_error: null
      });
    } catch (error) {
      console.error("Gmail accepted the contact email, but its sent status could not be saved:", error);
      return jsonResponse({
        error: "Gmail may have accepted the email, but its status could not be saved. Check Gmail Sent; retry is blocked.",
        status: "sending"
      }, 503, headers);
    }
    if (!sent?.length) {
      return jsonResponse({
        error: "Gmail accepted the email, but its status could not be confirmed. Check Gmail Sent; retry is blocked.",
        status: "sending"
      }, 503, headers);
    }

    return jsonResponse({ email_sent: true, status: "sent" }, 200, headers);
  } catch (error) {
    console.error("Contact request acceptance failed:", error);
    return jsonResponse({ error: error.message || "Could not confirm the contact request." }, 503, headers);
  }
});
