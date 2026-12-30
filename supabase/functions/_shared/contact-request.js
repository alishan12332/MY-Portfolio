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
    subject: "Your contact request has been approved",
    text: [
      `Hi ${request.name},`,
      "",
      "Your contact request has been approved.",
      "You're receiving this email because you submitted a contact request on HaseebTech.",
      "",
      `WhatsApp number: ${whatsapp.display}`,
      `WhatsApp: ${whatsapp.url}`,
      "",
      "Regards,",
      "HaseebTech"
    ].join("\n"),
    html: [
      `<p>Hi ${escapeHtml(request.name)},</p>`,
      "<p>Your contact request has been approved.</p>",
      "<p>You're receiving this email because you submitted a contact request on HaseebTech.</p>",
      `<p>WhatsApp number: ${escapeHtml(whatsapp.display)}</p>`,
      `<p><a href="${escapeHtml(whatsapp.url)}">Open WhatsApp chat</a></p>`,
      "<p>Regards,<br>HaseebTech</p>"
    ].join("\n")
  };
}
