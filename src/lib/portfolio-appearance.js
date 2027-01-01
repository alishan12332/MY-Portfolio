export const DEFAULT_PORTFOLIO_APPEARANCE = Object.freeze({
  theme_key: "violet",
  hero_image_url: "assets/profile/haseeb-linkedin.png",
  gradient_colors: null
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

export function normalizePortfolioGradientColors(value) {
  if (value === null || value === undefined) return null;
  if (
    !Array.isArray(value)
    || value.length < 2
    || value.length > 3
    || !value.every((color) => typeof color === "string" && /^#[\da-f]{6}$/i.test(color))
  ) {
    throw new Error("Choose two or three valid colors for the custom gradient.");
  }
  return value.map((color) => color.toLowerCase());
}

export async function getPortfolioAppearance(supabase) {
  const { data, error } = await supabase
    .from("portfolio_settings")
    .select("theme_key, hero_image_url, gradient_colors")
    .eq("id", 1)
    .single();

  let appearanceData = data;
  let gradientStorageAvailable = true;
  if (error) {
    const isMissingGradientColumn = error.code === "42703"
      && /portfolio_settings\.gradient_colors/i.test(error.message || "");
    if (!isMissingGradientColumn) throw error;

    const legacyResult = await supabase
      .from("portfolio_settings")
      .select("theme_key, hero_image_url")
      .eq("id", 1)
      .single();
    if (legacyResult.error) throw legacyResult.error;
    appearanceData = legacyResult.data;
    gradientStorageAvailable = false;
  }

  return {
    theme_key: normalizePortfolioTheme(appearanceData?.theme_key),
    hero_image_url: normalizePortfolioImageUrl(appearanceData?.hero_image_url),
    gradient_colors: gradientStorageAvailable
      ? normalizePortfolioGradientColors(appearanceData?.gradient_colors)
      : null,
    gradient_storage_available: gradientStorageAvailable
  };
}

export async function applyPortfolioAppearance(supabase, pageDocument = document) {
  const appearance = await getPortfolioAppearance(supabase);
  if (!appearance.gradient_storage_available) {
    console.warn("Custom portfolio gradients are unavailable until their database migration is applied.");
  }
  const root = pageDocument.documentElement;
  root.dataset.portfolioTheme = appearance.theme_key;
  const customGradientProperties = [
    "--appearance-gradient",
    "--appearance-button-gradient",
    "--appearance-button-hover-gradient",
    "--appearance-progress-gradient",
    "--appearance-orbit-gradient",
    "--site-highlight"
  ];

  if (appearance.gradient_colors) {
    const colorStops = appearance.gradient_colors.join(", ");
    root.style.setProperty("--appearance-gradient", `linear-gradient(100deg, ${colorStops})`);
    root.style.setProperty("--appearance-button-gradient", `linear-gradient(105deg, ${colorStops})`);
    root.style.setProperty("--appearance-button-hover-gradient", `linear-gradient(105deg, ${colorStops})`);
    root.style.setProperty("--appearance-progress-gradient", `linear-gradient(90deg, ${colorStops})`);
    root.style.setProperty("--appearance-orbit-gradient", `linear-gradient(145deg, ${colorStops})`);
    root.style.setProperty("--site-highlight", `linear-gradient(100deg, ${colorStops})`);
  } else {
    customGradientProperties.forEach((property) => root.style.removeProperty(property));
  }

  const heroImage = pageDocument.querySelector("#profile-photo");
  if (heroImage) {
    heroImage.addEventListener("error", () => {
      console.error("The configured portfolio hero image could not be loaded.");
    }, { once: true });
    heroImage.src = new URL(appearance.hero_image_url, pageDocument.location.href).href;
  }
  return appearance;
}
