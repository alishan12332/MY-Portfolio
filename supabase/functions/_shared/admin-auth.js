export async function isPortfolioAdmin(env, authorization) {
  const response = await fetch(
    `${env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/rpc/is_portfolio_admin`,
    {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: authorization,
        "Content-Type": "application/json"
      },
      body: "{}"
    }
  );
  if (!response.ok) throw new Error("Could not verify admin access.");
  return await response.json() === true;
}
