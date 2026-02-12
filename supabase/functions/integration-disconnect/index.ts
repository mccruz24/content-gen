import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { supabaseAdmin } from '../_shared/supabase-admin.ts';
import { corsHeaders } from '../_shared/cors.ts';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { platform } = await req.json();
    if (platform !== 'shopify' && platform !== 'meta') {
      return new Response(JSON.stringify({ error: 'Invalid platform' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get the current integration to attempt token revocation
    const { data: integration } = await supabaseAdmin
      .from('user_integrations')
      .select('*')
      .eq('user_id', user.id)
      .eq('platform', platform)
      .single();

    if (integration) {
      // Best-effort token revocation
      try {
        if (platform === 'shopify' && integration.shopify_access_token && integration.shopify_store_domain) {
          await fetch(
            `https://${integration.shopify_store_domain}/admin/api_permissions/current.json`,
            {
              method: 'DELETE',
              headers: {
                'X-Shopify-Access-Token': integration.shopify_access_token,
              },
            }
          );
        } else if (platform === 'meta' && integration.meta_user_access_token) {
          await fetch(
            `https://graph.facebook.com/v21.0/me/permissions?access_token=${integration.meta_user_access_token}`,
            { method: 'DELETE' }
          );
        }
      } catch {
        // Token revocation is best-effort; continue even if it fails
      }

      // Clear tokens and mark disconnected
      const nullFields =
        platform === 'shopify'
          ? {
              shopify_store_domain: null,
              shopify_access_token: null,
              shopify_scope: null,
            }
          : {
              meta_user_access_token: null,
              meta_page_access_token: null,
              meta_page_id: null,
              meta_instagram_account_id: null,
              meta_instagram_username: null,
              meta_token_expires_at: null,
            };

      await supabaseAdmin
        .from('user_integrations')
        .update({
          is_connected: false,
          account_name: null,
          connected_at: null,
          ...nullFields,
        })
        .eq('user_id', user.id)
        .eq('platform', platform);
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
