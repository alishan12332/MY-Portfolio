function isScheduledMeeting(booking) {
  return booking.status === "confirmed" && booking.client_confirmation_status === "sent";
}

export function countScheduledMeetings(bookings) {
  return bookings.filter(isScheduledMeeting).length;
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
