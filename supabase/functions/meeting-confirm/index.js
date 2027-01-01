import { isPortfolioAdmin } from "../_shared/admin-auth.js";
import {
  availableMeetingSlots,
  corsHeaders,
  createCalendarEvent,
  deleteCalendarEvent,
  getMeetingSettings,
  isMeetingTimeAvailable,
  isMeetingTimeWithinSchedule,
  jsonResponse,
  parseLocalDateTime,
  sendAdminNotification,
  sendClientMeetingEmail,
  supabaseRequest
} from "../_shared/meeting.js";

async function getBooking(env, id) {
  const bookings = await supabaseRequest(
    env,
    `meeting_bookings?select=id,name,email,service,project_summary,start_at,end_at,timezone,status,google_event_id,meeting_url,admin_notification_status,client_confirmation_status,updated_at&id=eq.${encodeURIComponent(id)}`
  );
  return bookings?.[0] || null;
}

async function updateBooking(env, id, values, expectedStatus) {
  const statusFilter = expectedStatus ? `&status=eq.${expectedStatus}` : "";
  const bookings = await supabaseRequest(
    env,
    `meeting_bookings?id=eq.${encodeURIComponent(id)}${statusFilter}&select=id,name,email,service,project_summary,start_at,end_at,timezone,status,google_event_id,meeting_url,admin_notification_status,client_confirmation_status,updated_at`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ ...values, updated_at: new Date().toISOString() })
    }
  );
  return bookings?.[0] || null;
}

async function sendDeclineNotice(env, booking, settings) {
  let clientNotified = false;
  try {
    await sendClientMeetingEmail(env, booking, settings, false);
    clientNotified = true;
  } catch (error) {
    console.error("Client decline email failed:", error);
  }
  try {
    await supabaseRequest(env, `meeting_bookings?id=eq.${encodeURIComponent(booking.id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        client_confirmation_status: clientNotified ? "sent" : "failed",
        client_confirmation_error: clientNotified ? null : "Check Resend configuration and Supabase function logs.",
        updated_at: new Date().toISOString()
      })
    });
  } catch (error) {
    console.error("Could not save client email status:", error);
  }
  return clientNotified;
}

async function approveMeeting(env, booking, settings, headers) {
  if (!await isMeetingTimeAvailable(
    env,
    settings,
    booking.start_at,
    booking.end_at,
    booking.id
  )) {
    const durationMinutes =
      (new Date(booking.end_at).valueOf() - new Date(booking.start_at).valueOf()) / 60000;
    const alternatives = await availableMeetingSlots(
      env,
      settings,
      new Date(),
      booking.id,
      durationMinutes
    );
    if (alternatives.length) {
      const next = alternatives[0];
      const updated = await updateBooking(env, booking.id, {
        start_at: next.start,
        end_at: next.end,
        timezone: settings.timezone,
        status: "pending",
        admin_notification_status: "pending",
        admin_notification_error: null
      });
      if (!updated) throw new Error("Could not update the proposed meeting time.");
      try {
        await sendAdminNotification(env, updated, settings);
        await supabaseRequest(env, `meeting_bookings?id=eq.${encodeURIComponent(booking.id)}`, {
          method: "PATCH",
          body: JSON.stringify({
            admin_notification_status: "sent",
            admin_notification_error: null,
            updated_at: new Date().toISOString()
          })
        });
      } catch (error) {
        console.error("Updated meeting proposal email failed:", error);
      }
      return jsonResponse({
        error: "The original time is no longer free. A new time was proposed; review it and confirm again.",
        booking: updated
      }, 409, headers);
    }
    await updateBooking(env, booking.id, { status: "pending" });
    return jsonResponse({ error: "That time is no longer free and no new times are available." }, 409, headers);
  }

  let event;
  try {
    event = await createCalendarEvent(env, booking, settings);
  } catch (error) {
    await updateBooking(env, booking.id, { status: "pending" });
    throw error;
  }
  if (!event.meetingUrl) {
    try {
      await deleteCalendarEvent(env, event.id);
    } catch (error) {
      console.error("Could not remove event without a meeting link:", error);
    }
    await updateBooking(env, booking.id, { status: "pending" });
    throw new Error("Google Calendar did not create a meeting link. Check your Calendar and Meet setup.");
  }

  let confirmed;
  try {
    confirmed = await updateBooking(env, booking.id, {
      status: "confirmed",
      google_event_id: event.id,
      meeting_url: event.meetingUrl,
      client_confirmation_status: "pending",
      client_confirmation_error: null
    }, "confirming");
    if (!confirmed) throw new Error("Could not save the confirmed meeting.");
  } catch (error) {
    try {
      await deleteCalendarEvent(env, event.id);
    } catch (cleanupError) {
      console.error("Could not clean up unconfirmed Google Calendar event:", cleanupError);
    }
    throw error;
  }

  let clientNotified = false;
  try {
    await sendClientMeetingEmail(env, confirmed, settings, true);
    clientNotified = true;
  } catch (error) {
    console.error("Client meeting confirmation email failed:", error);
  }
  try {
    await supabaseRequest(env, `meeting_bookings?id=eq.${encodeURIComponent(booking.id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        client_confirmation_status: clientNotified ? "sent" : "failed",
        client_confirmation_error: clientNotified ? null : "Check Resend configuration and Supabase function logs.",
        updated_at: new Date().toISOString()
      })
    });
  } catch (error) {
    console.error("Could not save client confirmation email status:", error);
  }
  return jsonResponse({
    booking: { ...confirmed, client_confirmation_status: clientNotified ? "sent" : "failed" },
    client_notified: clientNotified
  }, 200, headers);
}

Deno.serve(async (request) => {
  const env = Deno.env.toObject();
  const headers = corsHeaders(request, env);
  if (!headers) return new Response("Origin is not allowed.", { status: 403 });
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405, headers);
  }

  const authorization = request.headers.get("authorization") || "";
  let claimedBooking;
  try {
    if (!await isPortfolioAdmin(env, authorization)) {
      return jsonResponse({ error: "Only an authorized portfolio admin can update meeting requests." }, 403, headers);
    }

    const body = await request.json();
    if (typeof body.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id)) {
      return jsonResponse({ error: "A valid meeting request ID is required." }, 400, headers);
    }
    if (!["confirm", "decline", "resend", "complete", "delete", "reschedule"].includes(body.action)) {
      return jsonResponse({ error: "Choose confirm, decline, resend, complete, delete, or reschedule." }, 400, headers);
    }

    const booking = await getBooking(env, body.id);
    if (!booking) return jsonResponse({ error: "Meeting request not found." }, 404, headers);

    if (body.action === "reschedule") {
      if (booking.status !== "pending") {
        return jsonResponse({ error: "Only pending meeting requests can be rescheduled." }, 409, headers);
      }
      const settings = await getMeetingSettings(env);
      if (!settings) return jsonResponse({ error: "Meeting schedule is not configured." }, 503, headers);

      const start = parseLocalDateTime(body.start_local, settings.timezone);
      const durationMinutes = Number(body.duration_minutes);
      if (!start || !Number.isInteger(durationMinutes) || durationMinutes < 15
        || durationMinutes > 120) {
        return jsonResponse({ error: "Choose a valid date, time, and duration between 15 and 120 minutes." }, 400, headers);
      }
      const end = new Date(start.valueOf() + durationMinutes * 60000);
      const schedulingHorizon = Date.now() + 30 * 86400000;
      if (start.valueOf() <= Date.now()) {
        return jsonResponse({ error: "Choose a future meeting time." }, 400, headers);
      }
      if (start.valueOf() > schedulingHorizon) {
        return jsonResponse({ error: "Choose a time within the next 30 days." }, 400, headers);
      }
      if (!isMeetingTimeWithinSchedule(settings, start, end, durationMinutes)) {
        return jsonResponse({
          error: `Choose a start time during the configured business hours, on an offered ${settings.slot_minutes}-minute time boundary, with the full meeting duration before closing.`
        }, 400, headers);
      }
      if (!await isMeetingTimeAvailable(env, settings, start, end, booking.id)) {
        return jsonResponse({
          error: "That time does not leave the required one-hour gap from another meeting. Choose another available time."
        }, 409, headers);
      }
      const updated = await updateBooking(env, booking.id, {
        start_at: start.toISOString(),
        end_at: end.toISOString(),
        timezone: settings.timezone
      }, "pending");
      if (!updated) {
        return jsonResponse({ error: "This meeting request was updated by another admin. Refresh and try again." }, 409, headers);
      }
      return jsonResponse({ booking: updated }, 200, headers);
    }

    if (body.action === "resend") {
      if (booking.status !== "confirmed") {
        return jsonResponse({ error: "Only confirmed meetings can receive a confirmation email." }, 409, headers);
      }
      const settings = await getMeetingSettings(env);
      if (!settings) return jsonResponse({ error: "Meeting schedule is not configured." }, 503, headers);
      let clientNotified = false;
      try {
        await sendClientMeetingEmail(env, booking, settings, true);
        clientNotified = true;
      } catch (error) {
        console.error("Client confirmation resend failed:", error);
      }
      await supabaseRequest(env, `meeting_bookings?id=eq.${encodeURIComponent(booking.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          client_confirmation_status: clientNotified ? "sent" : "failed",
          client_confirmation_error: clientNotified ? null : "Check Resend configuration and Supabase function logs.",
          updated_at: new Date().toISOString()
        })
      });
      return jsonResponse({
        booking: { ...booking, client_confirmation_status: clientNotified ? "sent" : "failed" },
        client_notified: clientNotified
      }, 200, headers);
    }

    if (body.action === "complete") {
      if (booking.status !== "confirmed") {
        return jsonResponse({ error: "Only confirmed meetings can be marked complete." }, 409, headers);
      }
      const completed = await updateBooking(env, booking.id, { status: "completed" }, "confirmed");
      if (!completed) return jsonResponse({ error: "This meeting was already updated." }, 409, headers);
      return jsonResponse({ booking: completed }, 200, headers);
    }

    if (body.action === "delete") {
      if (booking.status !== "completed") {
        return jsonResponse({ error: "Only completed meetings can be deleted." }, 409, headers);
      }
      const deleted = await supabaseRequest(
        env,
        `meeting_bookings?id=eq.${encodeURIComponent(booking.id)}&status=eq.completed&select=id`,
        {
          method: "DELETE",
          headers: { Prefer: "return=representation" }
        }
      );
      if (!deleted?.length) {
        return jsonResponse({ error: "This completed meeting was already removed or updated." }, 409, headers);
      }
      return jsonResponse({ deleted: true }, 200, headers);
    }

    if (booking.status !== "pending") {
      return jsonResponse({ error: "This meeting request has already been reviewed." }, 409, headers);
    }
    const settings = await getMeetingSettings(env);
    if (!settings) return jsonResponse({ error: "Meeting schedule is not configured." }, 503, headers);

    if (body.action === "decline") {
      const declined = await updateBooking(env, booking.id, { status: "declined" }, "pending");
      if (!declined) return jsonResponse({ error: "Could not decline this meeting request." }, 503, headers);
      const clientNotified = await sendDeclineNotice(env, declined, settings);
      return jsonResponse({ booking: declined, client_notified: clientNotified }, 200, headers);
    }

    claimedBooking = await updateBooking(env, booking.id, { status: "confirming" }, "pending");
    if (!claimedBooking) {
      return jsonResponse({ error: "This meeting request is already being reviewed." }, 409, headers);
    }
    return await approveMeeting(env, claimedBooking, settings, headers);
  } catch (error) {
    console.error("Meeting approval failed:", error);
    if (claimedBooking?.id) {
      try {
        await updateBooking(env, claimedBooking.id, { status: "pending" }, "confirming");
      } catch (restoreError) {
        console.error("Could not restore pending meeting request:", restoreError);
      }
    }
    return jsonResponse({ error: error.message || "Could not update the meeting request." }, 503, headers);
  }
});
