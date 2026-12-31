import assert from "node:assert/strict";
import test from "node:test";
import {
  getAdsenseReadySiteCount,
  normalizeAdsenseSiteUrl
} from "../src/lib/adsense-sites.js";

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
