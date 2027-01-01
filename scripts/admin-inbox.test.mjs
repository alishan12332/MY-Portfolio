import test from "node:test";
import assert from "node:assert/strict";
import {
  filterContactRequests,
  filterMeetingBookings
} from "../src/lib/admin-inbox.js";

test("contact inbox filters by status and searches message text case-insensitively", () => {
  const requests = [
    { status: "pending", name: "Sam", email: "sam@example.com", service: "Web", message: "Portfolio refresh" },
    { status: "sent", name: "Lee", email: "lee@example.com", service: "QA", message: "Testing help" }
  ];

  assert.deepEqual(filterContactRequests(requests, "  PORTFOLIO ", "pending"), [requests[0]]);
  assert.deepEqual(filterContactRequests(requests, "missing", "all"), []);
});

test("meeting inbox filters delivery issues and searches project details", () => {
  const bookings = [
    {
      status: "confirmed",
      admin_notification_status: "sent",
      client_confirmation_status: "failed",
      name: "Ari",
      email: "ari@example.com",
      service: "Web",
      project_summary: "Shop redesign"
    },
    {
      status: "pending",
      admin_notification_status: "sent",
      client_confirmation_status: "pending",
      name: "Bo",
      email: "bo@example.com",
      service: "QA",
      project_summary: "Mobile app checks"
    }
  ];

  assert.deepEqual(filterMeetingBookings(bookings, "SHOP", "attention"), [bookings[0]]);
  assert.deepEqual(filterMeetingBookings(bookings, "bo@example.com", "pending"), [bookings[1]]);
});
