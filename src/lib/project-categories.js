export function countProjectCategories(categories) {
  const counts = { all: categories.length, web: 0, mobile: 0, adsense: 0 };
  for (const category of categories) {
    if (Object.hasOwn(counts, category) && category !== "all") counts[category] += 1;
  }
  return counts;
}
