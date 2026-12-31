export const ADSENSE_SITE_STATUSES = [
  { value: "ready", label: "Ready to show ads" },
  { value: "getting_ready", label: "Getting ready" },
  { value: "requires_review", label: "Requires review" },
  { value: "needs_attention", label: "Needs attention" }
];

export function normalizeAdsenseSiteUrl(value) {
  let url;
  try {
    url = new URL(String(value).trim());
  } catch {
    throw new Error("Enter a valid website URL.");
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Use a website URL that starts with http:// or https://.");
  }
  return url.origin;
}

export async function getAdsenseReadySiteCount(supabase) {
  const { data, error } = await supabase.rpc("get_adsense_ready_site_count");
  if (error) throw error;
  const count = Number(data);
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new Error("Supabase returned an invalid AdSense-ready site count.");
  }
  return count;
}
