import assert from "node:assert/strict";
import test from "node:test";
import {
  getAdsenseReadySiteCount,
  normalizeAdsenseSiteUrl
} from "../src/lib/adsense-sites.js";
import { mapGoogleAdSenseSite } from "../supabase/functions/_shared/adsense.js";

test("normalizes site URLs to their origin", () => {
  assert.equal(
    normalizeAdsenseSiteUrl("  https://Example.com/blog/page?ref=portfolio  "),
    "https://example.com"
  );
});

test("rejects malformed, non-web, and credential-bearing site URLs", () => {
  for (const value of ["not a URL", "ftp://example.com", "https://user:pass@example.com"]) {
    assert.throws(() => normalizeAdsenseSiteUrl(value), /valid website URL|Use a website URL/);
  }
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
