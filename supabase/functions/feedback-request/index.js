import { isPortfolioAdmin } from "../_shared/admin-auth.js";
import { buildFeedbackRequestEmail, createFeedbackToken, hashFeedbackToken } from "../_shared/feedback.js";
import { sendEmail } from "../_shared/email.js";
import { corsHeaders, jsonResponse, supabaseRequest } from "../_shared/meeting.js";

async function updateOrder(env, orderId, update) {
  return await supabaseRequest(
    env,
    `client_orders?id=eq.${encodeURIComponent(orderId)}&feedback_request_state=in.(not_sent,failed,sent)&select=id`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(update)
    }
  );
}

async function setRequestFailure(env, orderId, state, message) {
  await supabaseRequest(
    env,
    `client_orders?id=eq.${encodeURIComponent(orderId)}&feedback_request_state=eq.sending`,
    {
      method: "PATCH",
      body: JSON.stringify({
        feedback_request_state: state,
        feedback_request_error: message,
        updated_at: new Date().toISOString()
      })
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
      return jsonResponse({ error: "Only an authorized portfolio admin can send feedback requests." }, 403, headers);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "A valid JSON request body is required." }, 400, headers);
    }
    if (typeof body?.order_id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.order_id)) {
      return jsonResponse({ error: "A valid client order ID is required." }, 400, headers);
    }
    if (!env.PORTFOLIO_SITE_URL) {
      return jsonResponse({ error: "The portfolio URL is not configured for feedback links." }, 500, headers);
    }

    const orders = await supabaseRequest(
      env,
      `client_orders?select=id,client_name,client_email,project_name,handover_at,feedback_request_state,feedback_received_at&id=eq.${encodeURIComponent(body.order_id)}`
    );
    const order = orders?.[0];
    if (!order) return jsonResponse({ error: "Client order not found." }, 404, headers);
    if (order.feedback_received_at) {
      return jsonResponse({ error: "This client has already submitted feedback." }, 409, headers);
    }
    if (["sending", "unknown"].includes(order.feedback_request_state)) {
      return jsonResponse({
        error: order.feedback_request_state === "sending"
          ? "A feedback email is already being sent."
          : "Email delivery is uncertain. Check Gmail Sent before trying again."
      }, 409, headers);
    }

    let portfolioUrl;
    try {
      portfolioUrl = new URL(env.PORTFOLIO_SITE_URL);
      if (portfolioUrl.protocol !== "https:" || portfolioUrl.username || portfolioUrl.password) {
        throw new Error();
      }
    } catch {
      return jsonResponse({ error: "PORTFOLIO_SITE_URL must be a valid HTTPS URL." }, 500, headers);
    }

    const token = createFeedbackToken();
    const tokenHash = await hashFeedbackToken(token);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const sentAttemptAt = new Date().toISOString();
    const claimed = await updateOrder(env, order.id, {
      handover_at: order.handover_at || sentAttemptAt,
      feedback_request_state: "sending",
      feedback_request_error: null,
      feedback_token_hash: tokenHash,
      feedback_token_expires_at: expiresAt,
      updated_at: sentAttemptAt
    });
    if (!claimed?.length) {
      return jsonResponse({ error: "This feedback request is already being processed. Refresh the orders list." }, 409, headers);
    }

    const feedbackUrl = new URL("/feedback.html", portfolioUrl.origin);
    feedbackUrl.hash = new URLSearchParams({ token }).toString();
    const email = buildFeedbackRequestEmail(order, feedbackUrl.href);
    try {
      await sendEmail(
        env,
        order.client_email,
        email.subject,
        email.text,
        env.ADMIN_NOTIFICATION_EMAIL,
        email.html
      );
    } catch (error) {
      const state = error?.deliveryState === "unknown" ? "unknown" : "failed";
      const message = state === "unknown"
        ? "Email delivery is uncertain. Check Gmail Sent before retrying."
        : "Gmail could not send the feedback request. Check SMTP settings and retry.";
      try {
        await setRequestFailure(env, order.id, state, message);
      } catch (updateError) {
        console.error("Could not record feedback email failure:", updateError);
      }
      return jsonResponse({ error: message }, state === "unknown" ? 503 : 502, headers);
    }

    try {
      await supabaseRequest(
        env,
        `client_orders?id=eq.${encodeURIComponent(order.id)}&feedback_request_state=eq.sending`,
        {
          method: "PATCH",
          body: JSON.stringify({
            feedback_request_state: "sent",
            feedback_request_error: null,
            feedback_requested_at: sentAttemptAt,
            updated_at: new Date().toISOString()
          })
        }
      );
    } catch (error) {
      console.error("Feedback email sent, but request status could not be recorded:", error);
      return jsonResponse({
        error: "The email was sent, but its status could not be saved. Check Gmail Sent before retrying."
      }, 500, headers);
    }

    return jsonResponse({ email_sent: true }, 200, headers);
  } catch (error) {
    console.error("Feedback request failed:", error);
    return jsonResponse({ error: error.message || "Could not send the feedback request." }, 500, headers);
  }
});
