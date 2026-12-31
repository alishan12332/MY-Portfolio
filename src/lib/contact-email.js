const CONTACT_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeContactEmail(value) {
  const email = typeof value === "string" ? value.trim() : "";
  if (email.length > 254 || !CONTACT_EMAIL_PATTERN.test(email)) {
    throw new Error("Enter a valid contact email address.");
  }
  return email;
}

export async function getPublicContactEmail(supabase) {
  const { data, error } = await supabase
    .from("portfolio_settings")
    .select("contact_email")
    .eq("id", 1)
    .single();
  if (error) throw error;
  return normalizeContactEmail(data?.contact_email);
}
