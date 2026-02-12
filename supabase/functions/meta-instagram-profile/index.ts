import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { supabaseAdmin } from '../_shared/supabase-admin.ts';
import { corsHeaders } from '../_shared/cors.ts';

const GRAPH_API = 'https://graph.facebook.com/v21.0';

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

    // Get Meta integration from DB
    const { data: integration, error: dbError } = await supabaseAdmin
      .from('user_integrations')
      .select('meta_page_access_token, meta_instagram_account_id')
      .eq('user_id', user.id)
      .eq('platform', 'meta')
      .eq('is_connected', true)
      .single();

    if (dbError || !integration) {
      return new Response(JSON.stringify({ error: 'Instagram not connected' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { meta_page_access_token, meta_instagram_account_id } = integration;

    // Fetch Instagram profile and recent media
    const profileRes = await fetch(
      `${GRAPH_API}/${meta_instagram_account_id}` +
        `?fields=id,username,name,profile_picture_url,followers_count,media_count` +
        `&access_token=${meta_page_access_token}`
    );

    if (!profileRes.ok) {
      const errData = await profileRes.json().catch(() => ({}));
      throw new Error(errData.error?.message || 'Failed to fetch Instagram profile');
    }

    const profileData = await profileRes.json();

    // Fetch recent media
    const mediaRes = await fetch(
      `${GRAPH_API}/${meta_instagram_account_id}/media` +
        `?fields=id,caption,media_type,media_url,thumbnail_url,timestamp,permalink` +
        `&limit=12` +
        `&access_token=${meta_page_access_token}`
    );

    let recentMedia: any[] = [];
    if (mediaRes.ok) {
      const mediaData = await mediaRes.json();
      recentMedia = (mediaData.data || []).map((item: any) => ({
        id: item.id,
        caption: item.caption || '',
        mediaType: item.media_type,
        mediaUrl: item.media_url || item.thumbnail_url || '',
        timestamp: item.timestamp,
        permalink: item.permalink,
      }));
    }

    return new Response(
      JSON.stringify({
        profile: {
          id: profileData.id,
          username: profileData.username,
          name: profileData.name,
          profilePicture: profileData.profile_picture_url,
          followersCount: profileData.followers_count,
          mediaCount: profileData.media_count,
        },
        recentMedia,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
