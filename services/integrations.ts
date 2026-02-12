import { supabase } from './supabase';
import { IntegrationStatus, BrandGuidelines } from '../types';

const FUNCTIONS_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;

function isInvalidJwtError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { message?: string };
  return (err.message || '').toLowerCase().includes('invalid jwt');
}

function normalizeAccessToken(token: string): string {
  return token.replace(/^Bearer\s+/i, '').trim();
}

async function getValidUserAccessToken(): Promise<string> {
  let { data: { session } } = await supabase.auth.getSession();
  let token = session?.access_token ? normalizeAccessToken(session.access_token) : '';

  if (!token) {
    const { data, error } = await supabase.auth.refreshSession();
    if (error || !data.session?.access_token) {
      throw new Error('No active session. Please sign in again.');
    }
    token = normalizeAccessToken(data.session.access_token);
  }

  const { error: userError } = await supabase.auth.getUser(token);
  if (userError) {
    const { data, error } = await supabase.auth.refreshSession();
    if (error || !data.session?.access_token) {
      throw new Error('Session invalid. Please sign in again.');
    }
    token = normalizeAccessToken(data.session.access_token);
    const { error: secondError } = await supabase.auth.getUser(token);
    if (secondError) {
      throw new Error('Session invalid. Please sign out and sign in again.');
    }
  }

  return token;
}

async function extractInvokeErrorMessage(error: any): Promise<string> {
  if (!error) return 'Unknown error';

  const context = error.context;
  if (context && typeof context === 'object' && typeof context.text === 'function') {
    try {
      const response = context as Response;
      const raw = await response.text();
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          const message = parsed?.error || parsed?.message || raw;
          return `${message} (HTTP ${response.status})`;
        } catch {
          return `${raw} (HTTP ${response.status})`;
        }
      }
      return `HTTP ${response.status}`;
    } catch {
      // Fall through to generic message
    }
  }

  return error.message || 'Unknown error';
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  let { data: { session } } = await supabase.auth.getSession();
  let accessToken = session?.access_token;

  if (!accessToken) {
    const { data, error } = await supabase.auth.refreshSession();
    if (error || !data.session?.access_token) {
      throw new Error('Session expired. Please sign in again.');
    }
    session = data.session;
    accessToken = session.access_token;
  }

  // Validate token with auth server to prevent sending stale/invalid JWTs.
  accessToken = normalizeAccessToken(accessToken);
  let { error: userError } = await supabase.auth.getUser(accessToken);
  if (userError) {
    const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError || !refreshed.session?.access_token) {
      if (isInvalidJwtError(userError)) {
        await supabase.auth.signOut();
      }
      throw new Error('Session expired. Please sign in again.');
    }
    accessToken = normalizeAccessToken(refreshed.session.access_token);
    const { error: secondUserError } = await supabase.auth.getUser(accessToken);
    if (secondUserError) {
      if (isInvalidJwtError(secondUserError)) {
        await supabase.auth.signOut();
      }
      throw new Error('Session invalid. Please sign in again.');
    }
  }

  return {
    'Authorization': `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };
}

// --- Integration Status (direct Supabase query via RLS) ---

export async function fetchIntegrationStatus(): Promise<{
  shopify: IntegrationStatus;
  meta: IntegrationStatus;
}> {
  const { data, error } = await supabase
    .from('user_integrations')
    .select('platform, is_connected, account_name, connected_at');

  if (error) throw error;

  const result = {
    shopify: { isConnected: false } as IntegrationStatus,
    meta: { isConnected: false } as IntegrationStatus,
  };

  for (const row of data || []) {
    const platform = row.platform as 'shopify' | 'meta';
    result[platform] = {
      isConnected: row.is_connected,
      accountName: row.account_name || undefined,
      connectedAt: row.connected_at ? new Date(row.connected_at) : undefined,
    };
  }

  return result;
}

// --- Shopify ---

export async function startShopifyAuth(shop: string): Promise<string> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${FUNCTIONS_URL}/shopify-auth-start`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ shop }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to start Shopify auth');
  return data.authUrl;
}

export async function fetchShopifyProducts(limit = 50) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${FUNCTIONS_URL}/shopify-products`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ limit }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to fetch products');
  return data.products;
}

// --- Meta / Instagram ---

export async function startMetaAuth(): Promise<string> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${FUNCTIONS_URL}/meta-auth-start`, {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to start Meta auth');
  return data.authUrl;
}

export async function fetchInstagramProfile() {
  const headers = await getAuthHeaders();
  const res = await fetch(`${FUNCTIONS_URL}/meta-instagram-profile`, {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to fetch Instagram profile');
  return data;
}

export async function publishToInstagram(imageUrl: string, caption: string) {
  let token = await getValidUserAccessToken();

  const invokeOnce = async (accessToken: string) =>
    supabase.functions.invoke('meta-instagram-publish', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: { imageUrl, caption, authToken: accessToken },
    });

  let { data, error } = await invokeOnce(token);

  if (error && `${error.message || ''}`.toLowerCase().includes('jwt')) {
    const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
    if (!refreshError && refreshed.session?.access_token) {
      token = normalizeAccessToken(refreshed.session.access_token);
      const retried = await invokeOnce(token);
      data = retried.data;
      error = retried.error;
    }
  }

  if (error) {
    const reason = await extractInvokeErrorMessage(error);
    if (reason.toLowerCase().includes('invalid jwt')) {
      throw new Error('Instagram publish failed: Invalid JWT. Please reconnect Instagram in Integrations.');
    }
    throw new Error(`Instagram publish failed: ${reason}`);
  }

  if (data?.error) {
    if (`${data.error}`.toLowerCase().includes('invalid jwt')) {
      throw new Error('Instagram publish failed: Invalid JWT. Please reconnect Instagram in Integrations.');
    }
    throw new Error(`Instagram publish failed: ${data.error}`);
  }

  return data;
}

// --- Disconnect ---

export async function disconnectIntegration(platform: 'shopify' | 'meta') {
  const headers = await getAuthHeaders();
  const res = await fetch(`${FUNCTIONS_URL}/integration-disconnect`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ platform }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to disconnect');
  return data;
}

// --- Brand Identity Persistence ---

export async function fetchBrandIdentity(): Promise<BrandGuidelines | null> {
  const { data, error } = await supabase
    .from('brand_identity')
    .select('*')
    .single();

  if (error) {
    // No brand identity found - return null so we use empty defaults
    if (error.code === 'PGRST116') return null;
    console.error('Error fetching brand identity:', error);
    return null;
  }

  if (!data) return null;

  // Map database columns to BrandGuidelines type
  return {
    storeName: data.store_name || '',
    websiteUrl: data.website_url || '',
    socialMediaUrl: data.social_media_url || '',
    language: data.language || 'English',
    useEmojis: data.use_emojis ?? true,
    primaryColor: data.primary_color || '#6366f1',
    accentColor: data.accent_color || '#f43f5e',
    brandFonts: data.brand_fonts || [],
    visualAesthetic: data.visual_aesthetic || 'Minimal',
    mainProducts: data.main_products || '',
    missionStatement: data.mission_statement || '',
    uniqueValueClaims: data.unique_value_claims || '',
    toneOfVoice: data.tone_of_voice || '',
    wordsToUse: data.words_to_use || '',
    avoidWords: data.avoid_words || '',
    goodCopyExamples: data.good_copy_examples || '',
    badCopyExamples: data.bad_copy_examples || '',
  };
}

export async function saveBrandIdentity(brand: BrandGuidelines): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const brandData = {
    user_id: user.id,
    store_name: brand.storeName,
    website_url: brand.websiteUrl,
    social_media_url: brand.socialMediaUrl,
    language: brand.language,
    use_emojis: brand.useEmojis,
    primary_color: brand.primaryColor,
    accent_color: brand.accentColor,
    brand_fonts: brand.brandFonts,
    visual_aesthetic: brand.visualAesthetic,
    main_products: brand.mainProducts,
    mission_statement: brand.missionStatement,
    unique_value_claims: brand.uniqueValueClaims,
    tone_of_voice: brand.toneOfVoice,
    words_to_use: brand.wordsToUse,
    avoid_words: brand.avoidWords,
    good_copy_examples: brand.goodCopyExamples,
    bad_copy_examples: brand.badCopyExamples,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from('brand_identity')
    .upsert(brandData, { onConflict: 'user_id' });

  if (error) {
    console.error('Error saving brand identity:', error);
    throw error;
  }
}
