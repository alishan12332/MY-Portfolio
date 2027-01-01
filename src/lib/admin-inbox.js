function matchesSearch(item, fields, query) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return true;
  return fields.some((field) => String(item[field] ?? "").toLocaleLowerCase().includes(normalizedQuery));
}

export function filterContactRequests(requests, query, status) {
  return requests.filter((request) => {
    const requestStatus = request.status || "pending";
    return (status === "all" || requestStatus === status)
      && matchesSearch(request, ["name", "email", "service", "message"], query);
  });
}

export function filterMeetingBookings(bookings, query, status) {
  return bookings.filter((booking) => {
    const hasEmailIssue = booking.admin_notification_status === "failed"
      || booking.client_confirmation_status === "failed";
    const matchesStatus = status === "all"
      || (status === "attention" ? hasEmailIssue : booking.status === status);
    return matchesStatus
      && matchesSearch(booking, ["name", "email", "service", "project_summary"], query);
  });
}
