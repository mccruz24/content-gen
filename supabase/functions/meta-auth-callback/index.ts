import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { supabaseAdmin } from '../_shared/supabase-admin.ts';
import { verifyState } from '../_shared/state-jwt.ts';

const GRAPH_API = 'https://graph.facebook.com/v21.0';

serve(async (req) => {
  const frontendUrl = Deno.env.get('FRONTEND_URL') || 'http://localhost:3000';

  try {
    const url = new URL(req.url);
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    const errorParam = url.searchParams.get('error');

    // User denied permissions
    if (errorParam) {
      return Response.redirect(
        `${frontendUrl}?oauth=meta&status=error&message=${encodeURIComponent('Permission denied by user')}#/integrations`,
        302
      );
    }

    if (!code || !state) {
      return Response.redirect(
        `${frontendUrl}?oauth=meta&status=error&message=${encodeURIComponent('Missing parameters')}#/integrations`,
        302
      );
    }

    // Verify state JWT to get user_id
    const statePayload = await verifyState(state);
    const userId = statePayload.user_id;
    if (!userId) throw new Error('Invalid state: missing user_id');

    const appId = Deno.env.get('META_APP_ID');
    const appSecret = Deno.env.get('META_APP_SECRET');
    if (!appId || !appSecret) throw new Error('Meta app credentials not configured');

    const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/meta-auth-callback`;

    // Step 1: Exchange code for short-lived token
    const tokenUrl =
      `${GRAPH_API}/oauth/access_token` +
      `?client_id=${appId}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&client_secret=${appSecret}` +
      `&code=${code}`;

    const tokenRes = await fetch(tokenUrl);
    if (!tokenRes.ok) {
      const errData = await tokenRes.json().catch(() => ({}));
      throw new Error(errData.error?.message || 'Failed to exchange code for token');
    }
    const tokenData = await tokenRes.json();
    const shortLivedToken = tokenData.access_token;

    // Step 2: Exchange for long-lived token (60 days)
    const longLivedUrl =
      `${GRAPH_API}/oauth/access_token` +
      `?grant_type=fb_exchange_token` +
      `&client_id=${appId}` +
      `&client_secret=${appSecret}` +
      `&fb_exchange_token=${shortLivedToken}`;

    const longLivedRes = await fetch(longLivedUrl);
    if (!longLivedRes.ok) {
      const errData = await longLivedRes.json().catch(() => ({}));
      throw new Error(errData.error?.message || 'Failed to get long-lived token');
    }
    const longLivedData = await longLivedRes.json();
    const longLivedToken = longLivedData.access_token;
    const expiresIn = longLivedData.expires_in || 5184000; // Default 60 days

    // Step 3: Get user's Facebook Pages with Instagram accounts
    const pagesRes = await fetch(
      `${GRAPH_API}/me/accounts?access_token=${longLivedToken}&fields=id,name,access_token,instagram_business_account`
    );
    if (!pagesRes.ok) {
      const errData = await pagesRes.json().catch(() => ({}));
      throw new Error(errData.error?.message || 'Failed to fetch Facebook Pages');
    }
    const pagesData = await pagesRes.json();

    // Find the first page with an Instagram Business Account
    const pageWithIg = pagesData.data?.find(
      (page: any) => page.instagram_business_account?.id
    );

    if (!pageWithIg) {
      return Response.redirect(
        `${frontendUrl}?oauth=meta&status=error&message=${encodeURIComponent(
          'No Instagram Business Account found. Please link an Instagram Business or Creator account to your Facebook Page first.'
        )}#/integrations`,
        302
      );
    }

    const pageId = pageWithIg.id;
    const pageAccessToken = pageWithIg.access_token;
    const igAccountId = pageWithIg.instagram_business_account.id;

    // Step 4: Get Instagram account details
    const igRes = await fetch(
      `${GRAPH_API}/${igAccountId}?fields=id,username,name,profile_picture_url,followers_count&access_token=${pageAccessToken}`
    );
    if (!igRes.ok) {
      const errData = await igRes.json().catch(() => ({}));
      throw new Error(errData.error?.message || 'Failed to fetch Instagram profile');
    }
    const igData = await igRes.json();

    // Step 5: Store everything in the database
    const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

    const { error: dbError } = await supabaseAdmin
      .from('user_integrations')
      .upsert(
        {
          user_id: userId,
          platform: 'meta',
          is_connected: true,
          account_name: igData.username || igData.name || 'Instagram',
          connected_at: new Date().toISOString(),
          meta_user_access_token: longLivedToken,
          meta_page_access_token: pageAccessToken,
          meta_page_id: pageId,
          meta_instagram_account_id: igAccountId,
          meta_instagram_username: igData.username,
          meta_token_expires_at: tokenExpiresAt,
        },
        { onConflict: 'user_id,platform' }
      );

    if (dbError) throw new Error(`Database error: ${dbError.message}`);

    return Response.redirect(
      `${frontendUrl}?oauth=meta&status=success#/integrations`,
      302
    );
  } catch (err) {
    console.error('Meta callback error:', err);
    return Response.redirect(
      `${frontendUrl}?oauth=meta&status=error&message=${encodeURIComponent(err.message)}#/integrations`,
      302
    );
  }
});
