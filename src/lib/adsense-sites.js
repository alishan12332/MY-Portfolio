export const ADSENSE_SITE_STATUSES = [
  { value: "ready", label: "Ready to show ads" },
  { value: "getting_ready", label: "Getting ready" },
  { value: "requires_review", label: "Requires review" },
  { value: "needs_attention", label: "Needs attention" }
];

export function getAdsenseSitePreview(sites) {
  return {
    visibleSites: sites.slice(0, 2),
    hasMore: sites.length > 2
  };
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
