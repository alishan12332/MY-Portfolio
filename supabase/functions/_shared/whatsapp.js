export function getWhatsAppContact(env) {
  const rawNumber = String(env.WHATSAPP_NUMBER || "").trim();
  if (!/^\+?[\d\s().-]+$/.test(rawNumber)) {
    throw new Error("WhatsApp contact is not configured.");
  }
  const number = rawNumber.replace(/\D/g, "");
  if (!/^\d{8,15}$/.test(number)) throw new Error("WhatsApp contact is not configured.");

  return {
    display: `+${number}`,
    url: `https://wa.me/${number}`
  };
}
