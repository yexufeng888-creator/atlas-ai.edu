window.ATLAS_SUPABASE_CONFIG = Object.freeze({
    url: 'https://qyxsknignotmouyrhqqw.supabase.co',
    publishableKey: 'sb_publishable_1tXsgDdq0kFMLPiCNE-Ogg_oTYgnRL0',
    // Fill your Cloudflare Turnstile public Site Key (starts with "0x4...") once created in Cloudflare Dashboard.
    // Once set, both Auth/Checkout forms AND the full-site entry Human Gate activate automatically.
    turnstileSiteKey: '0x4AAAAAAGfC-b2ZBeHHZD5Y',
    // Full-site entry human verification settings:
    // - siteGateEnabled: show Cloudflare Turnstile gate whenever opening the website
    // - siteGateMode: 'session' (once per browser tab session; clears when tab/browser closes) | 'always' (every page load)
    siteGateEnabled: true,
    siteGateMode: 'session',
    // Active checkout provider configured on Supabase billing secrets: 'creem' | 'lemonsqueezy'
    billingProvider: 'creem'
});
