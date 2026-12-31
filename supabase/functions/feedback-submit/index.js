import { hashFeedbackToken } from "../_shared/feedback.js";
import { corsHeaders, jsonResponse, supabaseRequest } from "../_shared/meeting.js";

Deno.serve(async (request) => {
  const env = Deno.env.toObject();
  const headers = corsHeaders(request, env);
  if (!headers) return new Response("Origin is not allowed.", { status: 403 });
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405, headers);
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 8192) {
    return jsonResponse({ error: "Feedback submission is too large." }, 413, headers);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "A valid JSON request body is required." }, 400, headers);
  }
  if (
    typeof body?.token !== "string"
    || !/^[A-Za-z0-9_-]{43}$/.test(body.token)
    || typeof body.testimonial !== "string"
    || body.testimonial.trim().length < 10
    || body.testimonial.trim().length > 1200
    || typeof body.permission_confirmed !== "boolean"
  ) {
    return jsonResponse({ error: "Enter feedback between 10 and 1,200 characters and choose whether it may be quoted publicly." }, 400, headers);
  }

  try {
    await supabaseRequest(env, "rpc/submit_client_feedback", {
      method: "POST",
      body: JSON.stringify({
        p_feedback_token_hash: await hashFeedbackToken(body.token),
        p_testimonial: body.testimonial.trim(),
        p_permission_confirmed: body.permission_confirmed
      })
    });
    return jsonResponse({ submitted: true }, 200, headers);
  } catch (error) {
    if (error.status === 400 || error.status === 404) {
      return jsonResponse({ error: "This feedback link is invalid, expired, or already used." }, 400, headers);
    }
    console.error("Could not save client feedback:", error);
    return jsonResponse({ error: "Could not save your feedback right now. Please try again later." }, 500, headers);
  }
});
