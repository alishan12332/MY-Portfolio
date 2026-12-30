import { getWhatsAppContact } from "./whatsapp.js";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

export function buildContactAcceptanceEmail(request, env) {
  const whatsapp = getWhatsAppContact(env);
  return {
    subject: "Your HaseebTech request has been accepted",
    text: [
      `Hi ${request.name},`,
      "",
      `Thanks for contacting HaseebTech about ${request.service}. I've accepted your request.`,
      `For meeting details and next steps, contact me on WhatsApp at ${whatsapp.display}:`,
      whatsapp.url,
      "",
      "Regards,",
      "HaseebTech"
    ].join("\n"),
    html: [
      `<p>Hi ${escapeHtml(request.name)},</p>`,
      `<p>Thanks for contacting HaseebTech about ${escapeHtml(request.service)}. I've accepted your request.</p>`,
      `<p>For meeting details and next steps, contact me on WhatsApp at <a href="${whatsapp.url}">${whatsapp.display}</a>.</p>`,
      "<p>Regards,<br>HaseebTech</p>"
    ].join("\n")
  };
}
