import assert from "node:assert/strict";
import test from "node:test";
import {
  getAdsenseReadySiteCount,
  getAdsenseSitePreview
} from "../src/lib/adsense-sites.js";
import { mapGoogleAdSenseSite } from "../supabase/functions/_shared/adsense.js";

test("shows at most two sites in the tracker preview and flags when more exist", () => {
  const sites = ["one", "two", "three"];
  assert.deepEqual(getAdsenseSitePreview([]), { visibleSites: [], hasMore: false });
  assert.deepEqual(getAdsenseSitePreview(sites.slice(0, 2)), {
    visibleSites: ["one", "two"],
    hasMore: false
  });
  assert.deepEqual(getAdsenseSitePreview(sites), {
    visibleSites: ["one", "two"],
    hasMore: true
  });
});

test("returns only a valid non-negative integer from the public count RPC", async () => {
  assert.equal(
    await getAdsenseReadySiteCount({ rpc: async () => ({ data: 4, error: null }) }),
    4
  );
  await assert.rejects(
    getAdsenseReadySiteCount({ rpc: async () => ({ data: -1, error: null }) }),
    /invalid AdSense-ready site count/
  );
  await assert.rejects(
    getAdsenseReadySiteCount({ rpc: async () => ({ data: null, error: new Error("RPC failed") }) }),
    /RPC failed/
  );
});

test("maps AdSense API states into the tracker statuses", () => {
  const states = {
    READY: "ready",
    GETTING_READY: "getting_ready",
    REQUIRES_REVIEW: "requires_review",
    NEEDS_ATTENTION: "needs_attention"
  };
  for (const [state, approvalStatus] of Object.entries(states)) {
    assert.deepEqual(
      mapGoogleAdSenseSite({
        name: "accounts/pub-123/sites/example.com",
        domain: "example.com",
        state
      }),
      {
        website_url: "https://example.com",
        approval_status: approvalStatus,
        google_site_name: "accounts/pub-123/sites/example.com"
      }
    );
  }
});

test("rejects unknown AdSense states and invalid API domains", () => {
  assert.throws(
    () => mapGoogleAdSenseSite({
      name: "accounts/pub-123/sites/example.com",
      domain: "example.com",
      state: "STATE_UNSPECIFIED"
    }),
    /unsupported AdSense site state/
  );
  assert.throws(
    () => mapGoogleAdSenseSite({
      name: "accounts/pub-123/sites/example.com",
      domain: "example.com/path",
      state: "READY"
    }),
    /invalid AdSense site domain/
  );
});
