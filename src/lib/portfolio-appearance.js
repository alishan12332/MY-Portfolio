export const DEFAULT_PORTFOLIO_APPEARANCE = Object.freeze({
  theme_key: "violet",
  hero_image_url: "assets/profile/haseeb-linkedin.png"
});

export const PORTFOLIO_THEME_KEYS = Object.freeze([
  "violet",
  "ocean",
  "emerald",
  "sunset",
  "aurora",
  "cyberpunk",
  "sakura",
  "midnight"
]);

export function normalizePortfolioTheme(value) {
  if (!PORTFOLIO_THEME_KEYS.includes(value)) {
    throw new Error("Choose one of the available portfolio themes.");
  }
  return value;
}

export function normalizePortfolioImageUrl(value) {
  const imageUrl = typeof value === "string" ? value.trim() : "";
  if (!imageUrl || imageUrl.length > 2048) {
    throw new Error("Choose a valid hero image.");
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(imageUrl, "https://portfolio.example");
  } catch {
    throw new Error("Choose a valid hero image URL.");
  }
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("Hero images must use HTTP or HTTPS.");
  }
  return imageUrl;
}

export async function getPortfolioAppearance(supabase) {
  const { data, error } = await supabase
    .from("portfolio_settings")
    .select("theme_key, hero_image_url")
    .eq("id", 1)
    .single();
  if (error) throw error;

  return {
    theme_key: normalizePortfolioTheme(data?.theme_key),
    hero_image_url: normalizePortfolioImageUrl(data?.hero_image_url)
  };
}

export async function applyPortfolioAppearance(supabase, pageDocument = document) {
  const appearance = await getPortfolioAppearance(supabase);
  pageDocument.documentElement.dataset.portfolioTheme = appearance.theme_key;

  const heroImage = pageDocument.querySelector("#profile-photo");
  if (heroImage) {
    heroImage.addEventListener("error", () => {
      console.error("The configured portfolio hero image could not be loaded.");
    }, { once: true });
    heroImage.src = new URL(appearance.hero_image_url, pageDocument.location.href).href;
  }
  return appearance;
}
