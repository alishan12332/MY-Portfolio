import {
  availableMeetingSlots,
  corsHeaders,
  getMeetingSettings,
  jsonResponse,
  sendAdminNotification,
  supabaseRequest
} from "../_shared/meeting.js";

const serviceOptions = new Set([
  "Mobile app development",
  "Web development",
  "Google AdSense readiness",
  "Web or app QA testing",
  "Something else"
]);

function validBooking(value) {
  return value
    && typeof value.name === "string"
    && value.name.trim().length >= 2
    && value.name.trim().length <= 100
    && typeof value.email === "string"
    && /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(value.email.trim())
    && value.email.trim().length <= 254
    && serviceOptions.has(value.service)
    && typeof value.project_summary === "string"
    && value.project_summary.trim().length >= 5
    && value.project_summary.trim().length <= 1500;
}

async function deletePendingBooking(env, id) {
  await supabaseRequest(env, `meeting_bookings?id=eq.${encodeURIComponent(id)}&status=eq.pending`, {
    method: "DELETE"
  });
}

Deno.serve(async (request) => {
  const env = Deno.env.toObject();
  const headers = corsHeaders(request, env);
  if (!headers) return new Response("Origin is not allowed.", { status: 403 });
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405, headers);
  }

  let reservation;
  try {
    const body = await request.json();
    if (!validBooking(body)) {
      return jsonResponse({ error: "Check your name, email, service, and project details." }, 400, headers);
    }

    const settings = await getMeetingSettings(env);
    if (!settings?.enabled) {
      return jsonResponse({ error: "Automated meeting booking is currently unavailable." }, 409, headers);
    }
    const slots = await availableMeetingSlots(env, settings);
    const slot = slots[0];
    if (!slot) {
      return jsonResponse({
        error: "No meeting times are available in the next 30 days. Please email us to arrange a time."
      }, 409, headers);
    }

    const rows = await supabaseRequest(env, "meeting_bookings?select=id,start_at,end_at", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        name: body.name.trim(),
        email: body.email.trim().toLowerCase(),
        service: body.service,
        project_summary: body.project_summary.trim(),
        start_at: slot.start,
        end_at: slot.end,
        timezone: settings.timezone,
        status: "pending",
        admin_notification_status: "pending",
        client_confirmation_status: "pending"
      })
    });
    reservation = rows?.[0];
    if (!reservation?.id) throw new Error("Could not save this meeting request.");

    const booking = {
      ...body,
      ...reservation,
      email: body.email.trim().toLowerCase(),
      service: body.service,
      project_summary: body.project_summary.trim(),
      timezone: settings.timezone
    };
    let adminNotified = false;
    try {
      await sendAdminNotification(env, booking, settings);
      adminNotified = true;
    } catch (notificationError) {
      console.error("Admin meeting request email failed:", notificationError);
    }

    try {
      await supabaseRequest(env, `meeting_bookings?id=eq.${encodeURIComponent(reservation.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          admin_notification_status: adminNotified ? "sent" : "failed",
          admin_notification_error: adminNotified ? null : "Check Resend configuration and Supabase function logs.",
          updated_at: new Date().toISOString()
        })
      });
    } catch (notificationUpdateError) {
      console.error("Could not save admin email status:", notificationUpdateError);
    }

    return jsonResponse({
      booking: {
        id: reservation.id,
        start_at: slot.start,
        end_at: slot.end,
        timezone: settings.timezone,
        status: "pending"
      },
      admin_notified: adminNotified
    }, 201, headers);
  } catch (error) {
    console.error("Meeting request failed:", error);
    if (reservation?.id) {
      try {
        await deletePendingBooking(env, reservation.id);
      } catch (cleanupError) {
        console.error("Could not remove pending meeting request:", cleanupError);
      }
    }
    if (error.code === "23505" || error.status === 409) {
      return jsonResponse({
        error: "The available time was just reserved. Please submit your request again."
      }, 409, headers);
    }
    return jsonResponse({ error: "Could not submit the meeting request. Please try again later." }, 503, headers);
  }
});
