function isScheduledMeeting(booking) {
  return booking.status === "confirmed" && booking.client_confirmation_status === "sent";
}

export function canDeleteCompletedMeeting(booking) {
  return booking.status === "completed";
}

export function canDeleteRepliedContactRequest(request) {
  return request.status === "sent";
}

export function countScheduledMeetings(contactRequests, bookings) {
  const repliedRequests = contactRequests.filter((request) => request.status === "sent").length;
  const confirmedBookings = bookings.filter(isScheduledMeeting).length;
  return repliedRequests + confirmedBookings;
}

export function countPendingReviews(contactRequests, bookings) {
  const pendingRequests = contactRequests.filter((request) => request.status === "pending").length;
  const pendingBookings = bookings.filter((booking) => booking.status === "pending").length;
  return pendingRequests + pendingBookings;
}

export function getMeetingStatusLabel(booking) {
  if (isScheduledMeeting(booking)) return "Scheduled";
  if (booking.status === "confirmed") {
    return booking.client_confirmation_status === "failed"
      ? "Confirmation email failed"
      : "Confirmation email pending";
  }

  return {
    pending: "Needs admin approval",
    confirming: "Confirmation in progress",
    declined: "Declined",
    completed: "Completed"
  }[booking.status] || booking.status;
}
