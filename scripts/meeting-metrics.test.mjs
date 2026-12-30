import assert from "node:assert/strict";
import test from "node:test";
import { countConfirmedMeetings } from "../meeting-metrics.js";

test("counts only confirmed meetings whose client confirmation email was sent", () => {
  const bookings = [
    { status: "confirmed", client_confirmation_status: "sent" },
    { status: "confirmed", client_confirmation_status: "failed" },
    { status: "confirmed", client_confirmation_status: "pending" },
    { status: "declined", client_confirmation_status: "sent" },
    { status: "completed", client_confirmation_status: "sent" }
  ];

  assert.equal(countConfirmedMeetings(bookings), 1);
  assert.equal(countConfirmedMeetings([]), 0);
});
