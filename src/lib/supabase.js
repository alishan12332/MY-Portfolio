window.PORTFOLIO_SUPABASE_CONFIG = {
  url: "https://czpeyssdoxhgkykonqjr.supabase.co",
  anonKey: "sb_publishable_Z3-KZL0y6NDJ-RQChT5LSA_1qC0mcXc"
};

window.getPortfolioSupabaseClient = function () {
  const config = window.PORTFOLIO_SUPABASE_CONFIG;
  if (!config?.url || !config?.anonKey || !window.supabase?.createClient) return null;
  if (!window.portfolioSupabaseClient) {
    window.portfolioSupabaseClient = window.supabase.createClient(config.url, config.anonKey);
  }
  return window.portfolioSupabaseClient;
};
