export function buildContactAcceptanceEmail(request) {
  return {
    subject: "Your HaseebTech request has been accepted",
    text: [
      `Hi ${request.name},`,
      "",
      `Thanks for contacting HaseebTech about ${request.service}. I've accepted your request.`,
      "For meeting details and next steps, contact me on WhatsApp at 03062393383:",
      "https://wa.me/923062393383",
      "",
      "Regards,",
      "HaseebTech"
    ].join("\n")
  };
}
