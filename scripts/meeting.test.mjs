import assert from "node:assert/strict";
import test from "node:test";
import {
  createAvailableSlots,
  isMeetingTimeWithinSchedule,
  sendClientMeetingEmail
} from "../supabase/functions/_shared/meeting.js";

const settings = {
  timezone: "Asia/Karachi",
  weekdays: [1, 2, 3, 4, 5],
  opening_time: "09:00:00",
  closing_time: "10:00:00",
  slot_minutes: 30
};

test("creates slots in the configured local timezone", () => {
  const slots = createAvailableSlots(
    settings,
    [],
    new Date("2026-01-05T03:00:00.000Z"),
    1
  );

  assert.deepEqual(slots, [
    { start: "2026-01-05T04:00:00.000Z", end: "2026-01-05T04:30:00.000Z" },
    { start: "2026-01-05T04:30:00.000Z", end: "2026-01-05T05:00:00.000Z" }
  ]);
});

test("excludes busy calendar intervals", () => {
  const slots = createAvailableSlots(
    settings,
    [{ start: "2026-01-05T04:30:00.000Z", end: "2026-01-05T05:00:00.000Z" }],
    new Date("2026-01-05T03:00:00.000Z"),
    1
  );

  assert.deepEqual(slots, [
    { start: "2026-01-05T04:00:00.000Z", end: "2026-01-05T04:30:00.000Z" }
  ]);
});

test("skips weekends and moves to the next configured workday", () => {
  const slots = createAvailableSlots(
    settings,
    [],
    new Date("2026-01-09T12:00:00.000Z"),
    4
  );

  assert.equal(slots[0].start, "2026-01-12T04:00:00.000Z");
});

test("accepts only aligned slots during configured work hours", () => {
  assert.equal(isMeetingTimeWithinSchedule(
    settings,
    "2026-01-05T04:00:00.000Z",
    "2026-01-05T04:30:00.000Z"
  ), true);
  assert.equal(isMeetingTimeWithinSchedule(
    settings,
    "2026-01-05T04:15:00.000Z",
    "2026-01-05T04:45:00.000Z"
  ), false);
  assert.equal(isMeetingTimeWithinSchedule(
    settings,
    "2026-01-10T04:00:00.000Z",
    "2026-01-10T04:30:00.000Z"
  ), false);
});

test("includes the WhatsApp contact only in confirmed meeting emails", async () => {
  const originalFetch = globalThis.fetch;
  let emailPayload;
  globalThis.fetch = async (_url, options) => {
    emailPayload = JSON.parse(options.body);
    return new Response(null, { status: 202 });
  };

  try {
    const env = {
      RESEND_API_KEY: "test-key",
      RESEND_FROM_EMAIL: "Portfolio <onboarding@resend.dev>",
      ADMIN_NOTIFICATION_EMAIL: "admin@example.com"
    };
    const booking = {
      email: "client@example.com",
      start_at: "2027-01-04T04:00:00.000Z",
      service: "Web development",
      meeting_url: "https://meet.google.com/test"
    };
    await sendClientMeetingEmail(env, booking, settings, true);
    assert.match(emailPayload.text, /03062393383/);
    assert.match(emailPayload.text, /https:\/\/wa\.me\/923062393383/);

    emailPayload = undefined;
    await sendClientMeetingEmail(env, booking, settings, false);
    assert.doesNotMatch(emailPayload.text, /03062393383|wa\.me/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
