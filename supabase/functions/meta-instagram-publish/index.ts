import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { supabaseAdmin } from '../_shared/supabase-admin.ts';
import { corsHeaders } from '../_shared/cors.ts';

const GRAPH_API = 'https://graph.facebook.com/v21.0';
const CONTAINER_MAX_POLLS = 8;
const CONTAINER_POLL_MS = 1500;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function extractGraphErrorMessage(errData: any, fallback: string): string {
  const graphError = errData?.error;
  if (!graphError) return fallback;
  const code = graphError.code ? ` code=${graphError.code}` : '';
  const subcode = graphError.error_subcode ? ` subcode=${graphError.error_subcode}` : '';
  const type = graphError.type ? ` type=${graphError.type}` : '';
  const message = graphError.message || fallback;
  return `${message}${code}${subcode}${type}`;
}

async function waitForContainerReady(creationId: string, accessToken: string): Promise<void> {
  for (let attempt = 0; attempt < CONTAINER_MAX_POLLS; attempt += 1) {
    const statusRes = await fetch(
      `${GRAPH_API}/${creationId}?fields=status_code&access_token=${accessToken}`
    );

    if (statusRes.ok) {
      const statusData = await statusRes.json();
      const status = statusData.status_code;
      if (status === 'FINISHED' || status === 'PUBLISHED') {
        return;
      }
      if (status === 'ERROR' || status === 'EXPIRED') {
        throw new Error(`Instagram media processing failed with status: ${status}`);
      }
    }

    await sleep(CONTAINER_POLL_MS);
  }

  throw new Error('Instagram media processing timed out. Please try again.');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    const requestBody = await req.json().catch(() => ({}));
    const imageUrl = requestBody?.imageUrl;
    const caption = requestBody?.caption;
    const bodyToken = requestBody?.authToken;

    if (!imageUrl || !caption) {
      return new Response(
        JSON.stringify({ error: 'Missing imageUrl or caption' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!authHeader && !bodyToken) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const tokenSource = bodyToken || authHeader || '';
    const token = `${tokenSource}`.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return new Response(JSON.stringify({ error: 'Missing bearer token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token);
    if (userError || !user) {
      return new Response(JSON.stringify({ error: userError?.message || 'Unauthorized' }), {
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

    // Step 1: Create media container
    const containerRes = await fetch(
      `${GRAPH_API}/${meta_instagram_account_id}/media`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_url: imageUrl,
          caption,
          access_token: meta_page_access_token,
        }),
      }
    );

    if (!containerRes.ok) {
      const errData = await containerRes.json().catch(() => ({}));
      throw new Error(extractGraphErrorMessage(errData, 'Failed to create media container'));
    }

    const containerData = await containerRes.json();
    const creationId = containerData.id;
    if (!creationId) {
      throw new Error('Instagram creation ID is missing');
    }

    await waitForContainerReady(creationId, meta_page_access_token);
    // Step 2: Publish the container (retry for temporary propagation delays)
    let mediaId = '';
    let lastPublishError = '';
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const publishRes = await fetch(
        `${GRAPH_API}/${meta_instagram_account_id}/media_publish`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            creation_id: creationId,
            access_token: meta_page_access_token,
          }),
        }
      );

      if (!publishRes.ok) {
        const errData = await publishRes.json().catch(() => ({}));
        lastPublishError = extractGraphErrorMessage(errData, 'Failed to publish media');
      } else {
        const publishData = await publishRes.json();
        mediaId = publishData.id || '';
        if (mediaId) break;
        lastPublishError = 'Media ID is not available yet';
      }

      await sleep(1200);
    }

    if (!mediaId) {
      throw new Error(lastPublishError || 'Failed to publish media');
    }

    // Get permalink of the published post
    let permalink = '';
    try {
      const permalinkRes = await fetch(
        `${GRAPH_API}/${mediaId}?fields=permalink&access_token=${meta_page_access_token}`
      );
      if (permalinkRes.ok) {
        const permalinkData = await permalinkRes.json();
        permalink = permalinkData.permalink || '';
      }
    } catch {
      // Non-critical, continue without permalink
    }

    return new Response(
      JSON.stringify({ success: true, mediaId, permalink }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
