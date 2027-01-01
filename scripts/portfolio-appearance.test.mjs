import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_PORTFOLIO_APPEARANCE,
  normalizePortfolioImageUrl,
  normalizePortfolioTheme
} from "../src/lib/portfolio-appearance.js";

test("the default appearance uses the current violet theme and bundled portrait", () => {
  assert.deepEqual(DEFAULT_PORTFOLIO_APPEARANCE, {
    theme_key: "violet",
    hero_image_url: "assets/profile/haseeb-linkedin.png"
  });
});

test("only supported portfolio themes are accepted", () => {
  for (const theme of [
    "violet",
    "ocean",
    "emerald",
    "sunset",
    "aurora",
    "cyberpunk",
    "sakura",
    "midnight"
  ]) {
    assert.equal(normalizePortfolioTheme(theme), theme);
  }
  assert.throws(() => normalizePortfolioTheme("unknown"), /available portfolio themes/);
});

test("hero images accept safe web URLs and site-relative image paths", () => {
  assert.equal(
    normalizePortfolioImageUrl("https://images.example.com/portrait.webp"),
    "https://images.example.com/portrait.webp"
  );
  assert.equal(
    normalizePortfolioImageUrl("assets/profile/portrait.webp"),
    "assets/profile/portrait.webp"
  );
  assert.throws(() => normalizePortfolioImageUrl("javascript:alert(1)"), /HTTP or HTTPS/);
  assert.throws(() => normalizePortfolioImageUrl(""), /valid hero image/);
});
