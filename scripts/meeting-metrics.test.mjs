import assert from "node:assert/strict";
import test from "node:test";
import {
  canDeleteRepliedContactRequest,
  canDeleteCompletedMeeting,
  countPendingReviews,
  countScheduledMeetings,
  getMeetingStatusLabel
} from "../src/lib/meeting-metrics.js";
import { countProjectCategories } from "../src/lib/project-categories.js";

test("counts replied contact requests and scheduled meetings only after email is sent", () => {
  const contactRequests = [
    { status: "sent" },
    { status: "pending" },
    { status: "sending" },
    { status: "failed" }
  ];
  const bookings = [
    { status: "confirmed", client_confirmation_status: "sent" },
    { status: "confirmed", client_confirmation_status: "failed" },
    { status: "confirmed", client_confirmation_status: "pending" },
    { status: "declined", client_confirmation_status: "sent" },
    { status: "completed", client_confirmation_status: "sent" },
    { status: "pending" }
  ];

  assert.equal(countScheduledMeetings(contactRequests, bookings), 2);
  assert.equal(countScheduledMeetings([], []), 0);
  assert.equal(countPendingReviews(contactRequests, bookings), 2);
  assert.equal(countPendingReviews([], []), 0);
  assert.equal(getMeetingStatusLabel(bookings[0]), "Scheduled");
  assert.equal(getMeetingStatusLabel(bookings[1]), "Confirmation email failed");
  assert.equal(getMeetingStatusLabel(bookings[2]), "Confirmation email pending");
  assert.equal(canDeleteCompletedMeeting(bookings[4]), true);
  assert.equal(canDeleteCompletedMeeting(bookings[0]), false);
  assert.equal(canDeleteRepliedContactRequest(contactRequests[0]), true);
  assert.equal(canDeleteRepliedContactRequest(contactRequests[1]), false);
});

test("counts projects by platform and AdSense category", () => {
  assert.deepEqual(
    countProjectCategories(["web", "mobile", "web", "adsense"]),
    { all: 4, web: 2, mobile: 1, adsense: 1 }
  );
  assert.deepEqual(
    countProjectCategories(["web", "mobile"]),
    { all: 2, web: 1, mobile: 1, adsense: 0 }
  );
});
