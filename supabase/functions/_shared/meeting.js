import { sendEmail } from "./email.js";
import { getWhatsAppContact } from "./whatsapp.js";

let cachedToken;
let cachedTokenExpiresAt = 0;
export const MEETING_BUFFER_MINUTES = 60;

export function corsHeaders(request, env) {
  const origin = request.headers.get("origin");
  const allowedOrigins = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (origin && !allowedOrigins.includes(origin)) return null;
  const allowedOrigin = origin || allowedOrigins[0] || "";
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

export function jsonResponse(body, status, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json" }
  });
}

export async function supabaseRequest(env, path, options = {}) {
  const response = await fetch(
    `${env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/${path}`,
    {
      ...options,
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    }
  );
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error("Supabase returned an invalid response.");
    }
  }
  if (!response.ok) {
    const error = new Error(data?.message || "Supabase request failed.");
    error.status = response.status;
    error.code = data?.code;
    throw error;
  }
  return data;
}

export async function getMeetingSettings(env) {
  const settings = await supabaseRequest(
    env,
    "meeting_settings?select=id,enabled,timezone,weekdays,opening_time,closing_time,slot_minutes&id=eq.1"
  );
  return settings?.[0] || null;
}

function base64Url(bytes) {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function encodeJson(value) {
  return base64Url(new TextEncoder().encode(JSON.stringify(value)));
}

export async function googleAccessToken(env) {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedTokenExpiresAt > now + 60) return cachedToken;

  const privateKey = (env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || "")
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  if (!env.GOOGLE_SERVICE_ACCOUNT_EMAIL || !privateKey || !env.GOOGLE_CALENDAR_ID) {
    throw new Error("Google Calendar is not configured.");
  }

  const header = encodeJson({ alg: "RS256", typ: "JWT" });
  const payload = encodeJson({
    iss: env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    scope: "https://www.googleapis.com/auth/calendar",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600
  });
  const unsignedToken = `${header}.${payload}`;
  const keyBytes = Uint8Array.from(atob(privateKey), (character) => character.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8",
    keyBytes,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(unsignedToken)
  );
  const assertion = `${unsignedToken}.${base64Url(new Uint8Array(signature))}`;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    })
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) {
    throw new Error("Could not authenticate with Google Calendar.");
  }
  cachedToken = result.access_token;
  cachedTokenExpiresAt = now + Number(result.expires_in || 3600);
  return cachedToken;
}

export async function getCalendarBusyTimes(env, start, end) {
  const token = await googleAccessToken(env);
  const response = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      timeMin: start.toISOString(),
      timeMax: end.toISOString(),
      timeZone: "UTC",
      items: [{ id: env.GOOGLE_CALENDAR_ID }]
    })
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error("Could not read Google Calendar availability.");
  }
  const calendar = result.calendars?.[env.GOOGLE_CALENDAR_ID];
  if (!calendar || calendar.errors?.length) {
    throw new Error("The configured Google Calendar could not be read.");
  }
  return calendar.busy || [];
}

export async function createCalendarEvent(env, booking, settings) {
  const token = await googleAccessToken(env);
  const calendarId = encodeURIComponent(env.GOOGLE_CALENDAR_ID);
  const whatsapp = getWhatsAppContact(env);
  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?conferenceDataVersion=1&sendUpdates=all`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        summary: `Project meeting: ${booking.name}`,
        description: [
          `Service: ${booking.service}`,
          `Project details: ${booking.project_summary}`,
          `Client email: ${booking.email}`,
          `For meeting details, WhatsApp Haseeb at ${whatsapp.display}: ${whatsapp.url}`
        ].join("\n"),
        start: {
          dateTime: booking.start_at,
          timeZone: settings.timezone
        },
        end: {
          dateTime: booking.end_at,
          timeZone: settings.timezone
        },
        attendees: [{ email: booking.email }],
        conferenceData: {
          createRequest: {
            requestId: booking.id,
            conferenceSolutionKey: { type: "hangoutsMeet" }
          }
        }
      })
    }
  );
  const event = await response.json();
  if (!response.ok || !event.id) {
    const googleError = event.error || {};
    console.error("Google Calendar event creation failed:", {
      httpStatus: response.status,
      status: googleError.status || null,
      message: googleError.message || "No event ID was returned."
    });
    const detail = googleError.message ? ` ${googleError.message}` : "";
    throw new Error(`Could not create the Google Calendar event (${response.status}).${detail}`);
  }
  let meetingUrl = event.hangoutLink || event.conferenceData?.entryPoints?.find(
    (entry) => entry.entryPointType === "video"
  )?.uri || null;
  for (let attempt = 0; !meetingUrl && attempt < 3; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 750));
    const eventResponse = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(event.id)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!eventResponse.ok) break;
    const refreshedEvent = await eventResponse.json();
    meetingUrl = refreshedEvent.hangoutLink || refreshedEvent.conferenceData?.entryPoints?.find(
      (entry) => entry.entryPointType === "video"
    )?.uri || null;
  }
  return {
    id: event.id,
    meetingUrl
  };
}

export async function deleteCalendarEvent(env, eventId) {
  const token = await googleAccessToken(env);
  const calendarId = encodeURIComponent(env.GOOGLE_CALENDAR_ID);
  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(eventId)}?sendUpdates=all`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` }
    }
  );
  if (!response.ok && response.status !== 404) {
    throw new Error("Could not remove the Google Calendar event.");
  }
}

export function zonedParts(date, timeZone) {
  const values = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  return Object.fromEntries(values.map((part) => [part.type, part.value]));
}

export function localDateTimeToUtc(year, month, day, hour, minute, timeZone) {
  const desiredUtc = Date.UTC(year, month - 1, day, hour, minute);
  let timestamp = desiredUtc;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const local = zonedParts(new Date(timestamp), timeZone);
    const localAsUtc = Date.UTC(
      Number(local.year),
      Number(local.month) - 1,
      Number(local.day),
      Number(local.hour),
      Number(local.minute),
      Number(local.second)
    );
    const adjustment = desiredUtc - localAsUtc;
    timestamp += adjustment;
    if (!adjustment) break;
  }
  return new Date(timestamp);
}

export function parseLocalDateTime(value, timeZone) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value || "");
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const date = localDateTimeToUtc(year, month, day, hour, minute, timeZone);
  const local = zonedParts(date, timeZone);
  return Number(local.year) === year
    && Number(local.month) === month
    && Number(local.day) === day
    && Number(local.hour) === hour
    && Number(local.minute) === minute
    ? date
    : null;
}

function minutesOfDay(time) {
  const match = /^(\d{2}):(\d{2})/.exec(time || "");
  if (!match) throw new Error("The configured meeting hours are invalid.");
  return Number(match[1]) * 60 + Number(match[2]);
}

function overlapsWithMeetingBuffer(start, end, period) {
  const buffer = MEETING_BUFFER_MINUTES * 60000;
  const periodStart = new Date(period.start).valueOf() - buffer;
  const periodEnd = new Date(period.end).valueOf() + buffer;
  return start.valueOf() < periodEnd && end.valueOf() > periodStart;
}

export function createAvailableSlots(
  settings,
  busyTimes,
  now = new Date(),
  daysAhead = 30,
  durationMinutes = Number(settings.slot_minutes)
) {
  const timeZone = settings.timezone;
  const localNow = zonedParts(now, timeZone);
  const firstDay = Date.UTC(Number(localNow.year), Number(localNow.month) - 1, Number(localNow.day));
  const opening = minutesOfDay(settings.opening_time);
  const closing = minutesOfDay(settings.closing_time);
  const slotMinutes = Number(settings.slot_minutes);
  const weekdays = new Set(settings.weekdays || []);
  const busy = busyTimes.map((period) => ({
    start: new Date(period.start).valueOf(),
    end: new Date(period.end).valueOf()
  }));
  const slots = [];

  for (let dayOffset = 0; dayOffset < daysAhead; dayOffset += 1) {
    const date = new Date(firstDay + dayOffset * 86400000);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + 1;
    const day = date.getUTCDate();
    const weekday = date.getUTCDay() || 7;
    if (!weekdays.has(weekday)) continue;

    for (let minuteOfDay = opening; minuteOfDay + durationMinutes <= closing; minuteOfDay += slotMinutes) {
      const start = localDateTimeToUtc(
        year,
        month,
        day,
        Math.floor(minuteOfDay / 60),
        minuteOfDay % 60,
        timeZone
      );
      const end = new Date(start.valueOf() + durationMinutes * 60000);
      if (start <= now || busy.some((period) => overlapsWithMeetingBuffer(start, end, period))) {
        continue;
      }
      slots.push({ start: start.toISOString(), end: end.toISOString() });
    }
  }
  return slots;
}

export async function getActiveMeetingTimes(env, start, end, excludeBookingId) {
  const buffer = MEETING_BUFFER_MINUTES * 60000;
  const params = new URLSearchParams({
    select: "start_at,end_at",
    status: "in.(pending,confirming,confirmed)",
    start_at: `lt.${new Date(end.valueOf() + buffer).toISOString()}`,
    end_at: `gt.${new Date(start.valueOf() - buffer).toISOString()}`
  });
  if (excludeBookingId) params.set("id", `neq.${excludeBookingId}`);
  return await supabaseRequest(env, `meeting_bookings?${params.toString()}`);
}

export function isMeetingTimeWithinSchedule(
  settings,
  start,
  end,
  durationMinutes = Number(settings.slot_minutes)
) {
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (!Number.isFinite(startDate.valueOf()) || !Number.isFinite(endDate.valueOf()) || endDate <= startDate) {
    return false;
  }
  const local = zonedParts(startDate, settings.timezone);
  if (Number(local.second) !== 0) return false;
  const weekday = new Date(Date.UTC(
    Number(local.year),
    Number(local.month) - 1,
    Number(local.day)
  )).getUTCDay() || 7;
  if (!(settings.weekdays || []).includes(weekday)) return false;

  const opening = minutesOfDay(settings.opening_time);
  const closing = minutesOfDay(settings.closing_time);
  const slotMinutes = Number(settings.slot_minutes);
  const minuteOfDay = Number(local.hour) * 60 + Number(local.minute);
  const localStart = localDateTimeToUtc(
    Number(local.year),
    Number(local.month),
    Number(local.day),
    Number(local.hour),
    Number(local.minute),
    settings.timezone
  );
  return localStart.valueOf() === startDate.valueOf()
    && minuteOfDay >= opening
    && (minuteOfDay - opening) % slotMinutes === 0
    && minuteOfDay + durationMinutes <= closing
    && endDate.valueOf() - startDate.valueOf() === durationMinutes * 60000;
}

export async function isMeetingTimeAvailable(env, settings, start, end, excludeBookingId) {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const durationMinutes = (endDate.valueOf() - startDate.valueOf()) / 60000;
  if (
    startDate <= new Date()
    || !isMeetingTimeWithinSchedule(settings, startDate, endDate, durationMinutes)
  ) {
    return false;
  }
  const buffer = MEETING_BUFFER_MINUTES * 60000;
  const [calendarBusy, activeMeetings] = await Promise.all([
    getCalendarBusyTimes(
      env,
      new Date(startDate.valueOf() - buffer),
      new Date(endDate.valueOf() + buffer)
    ),
    getActiveMeetingTimes(env, startDate, endDate, excludeBookingId)
  ]);
  const busy = [
    ...calendarBusy,
    ...(activeMeetings || []).map((meeting) => ({
      start: meeting.start_at,
      end: meeting.end_at
    }))
  ];
  return !busy.some((period) => overlapsWithMeetingBuffer(startDate, endDate, period));
}

export async function availableMeetingSlots(
  env,
  settings,
  now = new Date(),
  excludeBookingId,
  durationMinutes = Number(settings.slot_minutes)
) {
  const buffer = MEETING_BUFFER_MINUTES * 60000;
  const horizon = new Date(now.valueOf() + 30 * 86400000 + buffer);
  const [calendarBusy, activeMeetings] = await Promise.all([
    getCalendarBusyTimes(env, new Date(now.valueOf() - buffer), horizon),
    getActiveMeetingTimes(env, new Date(now.valueOf() - buffer), horizon, excludeBookingId)
  ]);
  const busy = [
    ...calendarBusy,
    ...(activeMeetings || []).map((meeting) => ({
      start: meeting.start_at,
      end: meeting.end_at
    }))
  ];
  return createAvailableSlots(settings, busy, now, 30, durationMinutes).slice(0, 8);
}

export async function sendAdminNotification(env, booking, settings) {
  if (!env.ADMIN_SITE_URL) {
    throw new Error("The admin dashboard URL is not configured.");
  }
  if (!env.GMAIL_USER || !env.GMAIL_APP_PASSWORD || !env.ADMIN_NOTIFICATION_EMAIL) {
    throw new Error("Admin email notifications are not configured.");
  }
  const date = new Intl.DateTimeFormat("en", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: settings.timezone
  }).format(new Date(booking.start_at));
  const text = [
    `A client requested a meeting and needs your confirmation.`,
    ``,
    `Client: ${booking.name}`,
    `Email: ${booking.email}`,
    `Service: ${booking.service}`,
    `Proposed time: ${date} (${settings.timezone})`,
    `Project details: ${booking.project_summary}`,
    `Review and confirm this request in the admin dashboard: ${env.ADMIN_SITE_URL}`
  ].filter(Boolean).join("\n");
  await sendEmail(env, env.ADMIN_NOTIFICATION_EMAIL, `Meeting approval needed: ${booking.name}`, text);
}

export function buildClientMeetingEmail(env, booking, settings, confirmed) {
  const date = new Intl.DateTimeFormat("en", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: settings.timezone
  }).format(new Date(booking.start_at));
  const whatsapp = confirmed ? getWhatsAppContact(env) : null;
  const text = confirmed
    ? [
      `Your meeting is confirmed.`,
      ``,
      `When: ${date} (${settings.timezone})`,
      `Service: ${booking.service}`,
      booking.meeting_url ? `Join the Google Meet: ${booking.meeting_url}` : "",
      `For meeting details, WhatsApp Haseeb at ${whatsapp.display}: ${whatsapp.url}`,
      `A calendar invitation has also been sent.`
    ].filter(Boolean).join("\n")
    : [
      `We could not confirm the proposed meeting time (${date}, ${settings.timezone}).`,
      `Please reply to this email or contact ${env.ADMIN_NOTIFICATION_EMAIL} to arrange another time.`
    ].join("\n");
  const subject = confirmed ? "Your client meeting is confirmed" : "Update on your meeting request";
  return { subject, text };
}

export async function sendClientMeetingEmail(env, booking, settings, confirmed) {
  const email = buildClientMeetingEmail(env, booking, settings, confirmed);
  await sendEmail(env, booking.email, email.subject, email.text, env.ADMIN_NOTIFICATION_EMAIL);
}
