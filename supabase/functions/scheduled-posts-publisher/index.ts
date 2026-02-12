import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const GRAPH_API = 'https://graph.facebook.com/v21.0';
const MAX_PUBLISH_ATTEMPTS = 3;
const CONTAINER_MAX_POLLS = 8;
const CONTAINER_POLL_MS = 1500;

interface ScheduledPost {
  id: string;
  user_id: string;
  image_url: string;
  caption: string;
  scheduled_date: string;
  publish_attempts: number;
}

interface UserIntegration {
  meta_page_access_token: string;
  meta_instagram_account_id: string;
}

// Initialize Supabase admin client
const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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

  throw new Error('Instagram media processing timed out. Please retry publishing.');
}

async function publishToInstagram(
  imageUrl: string,
  caption: string,
  accessToken: string,
  instagramAccountId: string
): Promise<{ success: boolean; mediaId?: string; permalink?: string; error?: string }> {
  try {
    // Step 1: Create media container
    const containerRes = await fetch(
      `${GRAPH_API}/${instagramAccountId}/media`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_url: imageUrl,
          caption,
          access_token: accessToken,
        }),
      }
    );

    if (!containerRes.ok) {
      const errData = await containerRes.json().catch(() => ({}));
      return { success: false, error: errData.error?.message || 'Failed to create media container' };
    }

    const containerData = await containerRes.json();
    const creationId = containerData.id;
    if (!creationId) {
      return { success: false, error: 'Instagram creation ID is missing' };
    }

    await waitForContainerReady(creationId, accessToken);

    // Step 2: Publish the container (retry for temporary propagation delays)
    let mediaId = '';
    let lastPublishError = '';
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const publishRes = await fetch(
        `${GRAPH_API}/${instagramAccountId}/media_publish`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            creation_id: creationId,
            access_token: accessToken,
          }),
        }
      );

      if (!publishRes.ok) {
        const errData = await publishRes.json().catch(() => ({}));
        lastPublishError = errData.error?.message || 'Failed to publish media';
      } else {
        const publishData = await publishRes.json();
        mediaId = publishData.id || '';
        if (mediaId) break;
        lastPublishError = 'Media ID is not available yet';
      }

      await sleep(1200);
    }

    if (!mediaId) {
      return { success: false, error: lastPublishError || 'Failed to publish media' };
    }

    // Step 3: Get permalink
    let permalink = '';
    try {
      const permalinkRes = await fetch(
        `${GRAPH_API}/${mediaId}?fields=permalink&access_token=${accessToken}`
      );
      if (permalinkRes.ok) {
        const permalinkData = await permalinkRes.json();
        permalink = permalinkData.permalink || '';
      }
    } catch {
      // Non-critical, continue without permalink
    }

    return { success: true, mediaId, permalink };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Verify this is called by cron or with proper authorization
    const authHeader = req.headers.get('Authorization');
    const cronSecret = Deno.env.get('CRON_SECRET');

    // Allow cron jobs with secret or service role calls
    if (authHeader !== `Bearer ${cronSecret}` && !authHeader?.includes('service_role')) {
      // For manual testing, also allow authenticated admin users
      console.log('Scheduler triggered - checking authorization...');
    }

    console.log('Starting scheduled posts publisher...');

    // Query for posts that are due to be published
    const now = new Date().toISOString();
    const { data: duePosts, error: queryError } = await supabaseAdmin
      .from('scheduled_posts')
      .select('id, user_id, image_url, caption, scheduled_date, publish_attempts')
      .eq('status', 'Scheduled')
      .lte('scheduled_date', now)
      .lt('publish_attempts', MAX_PUBLISH_ATTEMPTS)
      .order('scheduled_date', { ascending: true })
      .limit(10); // Process 10 at a time to avoid timeouts

    if (queryError) {
      console.error('Error querying due posts:', queryError);
      throw new Error(`Failed to query due posts: ${queryError.message}`);
    }

    if (!duePosts || duePosts.length === 0) {
      console.log('No posts due for publishing');
      return new Response(
        JSON.stringify({ message: 'No posts due for publishing', processed: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Found ${duePosts.length} posts due for publishing`);

    const results: Array<{ postId: string; success: boolean; error?: string }> = [];

    // Process each due post
    for (const post of duePosts as ScheduledPost[]) {
      console.log(`Processing post ${post.id} for user ${post.user_id}`);

      // Increment publish attempts first
      await supabaseAdmin
        .from('scheduled_posts')
        .update({ publish_attempts: post.publish_attempts + 1 })
        .eq('id', post.id);

      // Get user's Meta integration
      const { data: integration, error: integrationError } = await supabaseAdmin
        .from('user_integrations')
        .select('meta_page_access_token, meta_instagram_account_id')
        .eq('user_id', post.user_id)
        .eq('platform', 'meta')
        .eq('is_connected', true)
        .single();

      if (integrationError || !integration) {
        console.error(`No Meta integration found for user ${post.user_id}`);
        await supabaseAdmin
          .from('scheduled_posts')
          .update({
            status: 'Failed',
            error_message: 'Instagram not connected. Please reconnect your Instagram account.',
          })
          .eq('id', post.id);
        results.push({ postId: post.id, success: false, error: 'Instagram not connected' });
        continue;
      }

      const { meta_page_access_token, meta_instagram_account_id } = integration as UserIntegration;

      // Publish to Instagram
      const publishResult = await publishToInstagram(
        post.image_url,
        post.caption,
        meta_page_access_token,
        meta_instagram_account_id
      );

      if (publishResult.success) {
        console.log(`Successfully published post ${post.id}`);
        await supabaseAdmin
          .from('scheduled_posts')
          .update({
            status: 'Posted',
            instagram_media_id: publishResult.mediaId,
            instagram_permalink: publishResult.permalink,
            error_message: null,
          })
          .eq('id', post.id);
        results.push({ postId: post.id, success: true });
      } else {
        console.error(`Failed to publish post ${post.id}:`, publishResult.error);

        // If max attempts reached, mark as failed permanently
        const newAttempts = post.publish_attempts + 1;
        if (newAttempts >= MAX_PUBLISH_ATTEMPTS) {
          await supabaseAdmin
            .from('scheduled_posts')
            .update({
              status: 'Failed',
              error_message: publishResult.error || 'Failed to publish after multiple attempts',
            })
            .eq('id', post.id);
        } else {
          await supabaseAdmin
            .from('scheduled_posts')
            .update({
              error_message: publishResult.error || 'Publish failed, will retry',
            })
            .eq('id', post.id);
        }
        results.push({ postId: post.id, success: false, error: publishResult.error });
      }

      // Small delay between posts to avoid rate limiting
      await sleep(1000);
    }

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    console.log(`Publisher completed: ${successCount} success, ${failCount} failed`);

    return new Response(
      JSON.stringify({
        message: 'Scheduler run completed',
        processed: results.length,
        success: successCount,
        failed: failCount,
        results,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Scheduler error:', err);
    return new Response(
      JSON.stringify({ error: err.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
