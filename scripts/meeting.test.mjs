import assert from "node:assert/strict";
import test from "node:test";
import {
  createAvailableSlots,
  isMeetingTimeWithinSchedule,
  buildClientMeetingEmail,
  parseLocalDateTime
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
  const longerDay = { ...settings, closing_time: "14:00:00" };
  const slots = createAvailableSlots(
    longerDay,
    [{ start: "2026-01-05T05:30:00.000Z", end: "2026-01-05T06:00:00.000Z" }],
    new Date("2026-01-05T03:00:00.000Z"),
    1
  );

  assert.equal(slots[0].start, "2026-01-05T04:00:00.000Z");
  assert.equal(
    slots.find((slot) => new Date(slot.start).valueOf() > Date.parse("2026-01-05T06:00:00.000Z")).start,
    "2026-01-05T07:00:00.000Z"
  );
  assert.ok(!slots.some((slot) => {
    const start = new Date(slot.start).valueOf();
    return start > Date.parse("2026-01-05T04:00:00.000Z")
      && start < Date.parse("2026-01-05T07:00:00.000Z");
  }));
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

test("supports longer individual meetings while preserving the normal start-time grid", () => {
  assert.equal(isMeetingTimeWithinSchedule(
    settings,
    "2026-01-05T04:00:00.000Z",
    "2026-01-05T05:00:00.000Z",
    60
  ), true);
  assert.equal(isMeetingTimeWithinSchedule(
    settings,
    "2026-01-05T04:00:00.000Z",
    "2026-01-05T05:30:00.000Z",
    90
  ), false);
});

test("parses admin-selected local meeting times in the configured timezone", () => {
  assert.equal(
    parseLocalDateTime("2026-01-05T09:00", "Asia/Karachi").toISOString(),
    "2026-01-05T04:00:00.000Z"
  );
  assert.equal(parseLocalDateTime("2026-02-30T09:00", "Asia/Karachi"), null);
});

test("includes the environment WhatsApp contact only in confirmed meeting emails", () => {
  const env = {
    WHATSAPP_NUMBER: "923001234567",
    ADMIN_NOTIFICATION_EMAIL: "admin@example.com"
  };
  const booking = {
    email: "client@example.com",
    start_at: "2027-01-04T04:00:00.000Z",
    service: "Web development",
    meeting_url: "https://meet.google.com/test"
  };

  const confirmed = buildClientMeetingEmail(env, booking, settings, true);
  assert.match(confirmed.text, /\+923001234567/);
  assert.match(confirmed.text, /https:\/\/wa\.me\/923001234567/);

  const declined = buildClientMeetingEmail(env, booking, settings, false);
  assert.doesNotMatch(declined.text, /923001234567|wa\.me/);
});
