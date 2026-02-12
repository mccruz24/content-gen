import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { supabaseAdmin } from '../_shared/supabase-admin.ts';
import { verifyState } from '../_shared/state-jwt.ts';

const encoder = new TextEncoder();

async function verifyHmac(
  query: URLSearchParams,
  secret: string
): Promise<boolean> {
  const hmac = query.get('hmac');
  if (!hmac) return false;

  // Build the message from all params except hmac
  const params = new URLSearchParams();
  for (const [key, value] of query.entries()) {
    if (key !== 'hmac') params.set(key, value);
  }
  // Sort alphabetically
  const sorted = new URLSearchParams([...params.entries()].sort());
  const message = sorted.toString();

  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, encoder.encode(message))
  );

  const computed = Array.from(signature)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return computed === hmac;
}

serve(async (req) => {
  const frontendUrl = Deno.env.get('FRONTEND_URL') || 'http://localhost:3000';

  try {
    const url = new URL(req.url);
    const query = url.searchParams;

    const code = query.get('code');
    const shop = query.get('shop');
    const state = query.get('state');

    if (!code || !shop || !state) {
      return Response.redirect(
        `${frontendUrl}?oauth=shopify&status=error&message=${encodeURIComponent('Missing parameters')}#/integrations`,
        302
      );
    }

    // Verify HMAC
    const shopifySecret = Deno.env.get('SHOPIFY_API_SECRET');
    if (!shopifySecret) throw new Error('SHOPIFY_API_SECRET not configured');

    const hmacValid = await verifyHmac(query, shopifySecret);
    if (!hmacValid) {
      return Response.redirect(
        `${frontendUrl}?oauth=shopify&status=error&message=${encodeURIComponent('Invalid HMAC signature')}#/integrations`,
        302
      );
    }

    // Verify state JWT to get user_id
    const statePayload = await verifyState(state);
    const userId = statePayload.user_id;
    if (!userId) throw new Error('Invalid state: missing user_id');

    // Exchange authorization code for access token
    const tokenResponse = await fetch(
      `https://${shop}/admin/oauth/access_token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: Deno.env.get('SHOPIFY_API_KEY'),
          client_secret: shopifySecret,
          code,
        }),
      }
    );

    if (!tokenResponse.ok) {
      const errText = await tokenResponse.text();
      throw new Error(`Token exchange failed: ${errText}`);
    }

    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;
    const scope = tokenData.scope;

    // Upsert into user_integrations
    const { error: dbError } = await supabaseAdmin
      .from('user_integrations')
      .upsert(
        {
          user_id: userId,
          platform: 'shopify',
          is_connected: true,
          account_name: shop,
          connected_at: new Date().toISOString(),
          shopify_store_domain: shop,
          shopify_access_token: accessToken,
          shopify_scope: scope,
        },
        { onConflict: 'user_id,platform' }
      );

    if (dbError) throw new Error(`Database error: ${dbError.message}`);

    return Response.redirect(
      `${frontendUrl}?oauth=shopify&status=success#/integrations`,
      302
    );
  } catch (err) {
    console.error('Shopify callback error:', err);
    return Response.redirect(
      `${frontendUrl}?oauth=shopify&status=error&message=${encodeURIComponent(err.message)}#/integrations`,
      302
    );
  }
});
