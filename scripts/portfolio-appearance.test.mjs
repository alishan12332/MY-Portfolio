import test from "node:test";
import assert from "node:assert/strict";
import {
  applyPortfolioAppearance,
  DEFAULT_PORTFOLIO_APPEARANCE,
  getPortfolioAppearance,
  normalizePortfolioGradientColors,
  normalizePortfolioImageUrl,
  normalizePortfolioTheme
} from "../src/lib/portfolio-appearance.js";

test("the default appearance uses the current violet theme and bundled portrait", () => {
  assert.deepEqual(DEFAULT_PORTFOLIO_APPEARANCE, {
    theme_key: "violet",
    hero_image_url: "assets/profile/haseeb-linkedin.png",
    gradient_colors: null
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

test("custom gradients accept two or three hex colors only", () => {
  assert.deepEqual(normalizePortfolioGradientColors(["#12ABef", "#aabbcc"]), ["#12abef", "#aabbcc"]);
  assert.deepEqual(
    normalizePortfolioGradientColors(["#112233", "#445566", "#778899"]),
    ["#112233", "#445566", "#778899"]
  );
  assert.equal(normalizePortfolioGradientColors(null), null);
  assert.throws(() => normalizePortfolioGradientColors(["#112233"]), /two or three valid colors/);
  assert.throws(
    () => normalizePortfolioGradientColors(["#112233", "#445566", "#778899", "#aabbcc"]),
    /two or three valid colors/
  );
  assert.throws(() => normalizePortfolioGradientColors(["red", "#445566"]), /two or three valid colors/);
});

test("legacy appearance settings still load when the gradient migration is pending", async () => {
  const selectedColumns = [];
  const supabase = {
    from: () => ({
      select: (columns) => {
        selectedColumns.push(columns);
        return {
          eq: () => ({
            single: async () => columns.includes("gradient_colors")
              ? {
                data: null,
                error: {
                  code: "42703",
                  message: "column portfolio_settings.gradient_colors does not exist"
                }
              }
              : {
                data: {
                  theme_key: "midnight",
                  hero_image_url: "assets/profile/haseeb-linkedin.png"
                },
                error: null
              }
          })
        };
      }
    })
  };

  const appearance = await getPortfolioAppearance(supabase);

  assert.equal(appearance.theme_key, "midnight");
  assert.equal(appearance.gradient_colors, null);
  assert.equal(appearance.gradient_storage_available, false);
  assert.deepEqual(selectedColumns, [
    "theme_key, hero_image_url, gradient_colors",
    "theme_key, hero_image_url"
  ]);
});

test("applies custom gradient colors to site-wide CSS variables", async () => {
  const styles = new Map();
  const root = {
    dataset: {},
    style: {
      setProperty: (name, value) => styles.set(name, value),
      removeProperty: (name) => styles.delete(name)
    }
  };
  const supabase = {
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => ({
            data: {
              theme_key: "aurora",
              hero_image_url: "assets/profile/haseeb-linkedin.png",
              gradient_colors: ["#123456", "#abcdef"]
            },
            error: null
          })
        })
      })
    })
  };

  const appearance = await applyPortfolioAppearance(supabase, {
    documentElement: root,
    querySelector: () => null,
    location: { href: "https://portfolio.example/" }
  });

  assert.equal(root.dataset.portfolioTheme, "aurora");
  assert.deepEqual(appearance.gradient_colors, ["#123456", "#abcdef"]);
  assert.equal(appearance.gradient_storage_available, true);
  assert.equal(
    styles.get("--appearance-button-gradient"),
    "linear-gradient(105deg, #123456, #abcdef)"
  );
  assert.equal(
    styles.get("--site-highlight"),
    "linear-gradient(100deg, #123456, #abcdef)"
  );
  assert.equal(
    styles.get("--appearance-orbit-gradient"),
    "linear-gradient(145deg, #123456, #abcdef)"
  );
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
