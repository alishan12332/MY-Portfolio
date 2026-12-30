export function countConfirmedMeetings(bookings) {
  return bookings.filter(
    (booking) => booking.status === "confirmed" && booking.client_confirmation_status === "sent"
  ).length;
}
