import assert from "node:assert/strict";
import test from "node:test";
import { countScheduledMeetings, getMeetingStatusLabel } from "../meeting-metrics.js";

test("counts only scheduled meetings whose client confirmation email was sent", () => {
  const bookings = [
    { status: "confirmed", client_confirmation_status: "sent" },
    { status: "confirmed", client_confirmation_status: "failed" },
    { status: "confirmed", client_confirmation_status: "pending" },
    { status: "declined", client_confirmation_status: "sent" },
    { status: "completed", client_confirmation_status: "sent" }
  ];

  assert.equal(countScheduledMeetings(bookings), 1);
  assert.equal(countScheduledMeetings([]), 0);
  assert.equal(getMeetingStatusLabel(bookings[0]), "Scheduled");
  assert.equal(getMeetingStatusLabel(bookings[1]), "Confirmation email failed");
  assert.equal(getMeetingStatusLabel(bookings[2]), "Confirmation email pending");
});
