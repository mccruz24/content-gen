-- Enable required extensions for scheduling
-- Note: pg_cron requires Supabase Pro plan or self-hosted setup
-- pg_net is used to call HTTP endpoints from within PostgreSQL

-- Enable pg_net extension (for calling edge functions)
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Enable pg_cron extension (for scheduling)
-- This may already be enabled on your Supabase instance
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;

-- Grant usage to postgres role
GRANT USAGE ON SCHEMA cron TO postgres;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA cron TO postgres;

-- Create a function to call the scheduler edge function
CREATE OR REPLACE FUNCTION call_scheduled_posts_publisher()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  supabase_url TEXT;
  service_role_key TEXT;
  request_id BIGINT;
BEGIN
  -- Get the Supabase URL and service role key from vault or settings
  -- These should be stored securely in your Supabase project
  supabase_url := current_setting('app.settings.supabase_url', true);
  service_role_key := current_setting('app.settings.service_role_key', true);

  -- If settings are not available, try to use environment approach
  IF supabase_url IS NULL THEN
    -- Fallback: You'll need to set these in your Supabase project settings
    RAISE NOTICE 'Supabase URL not configured. Please set app.settings.supabase_url';
    RETURN;
  END IF;

  -- Call the edge function using pg_net
  SELECT net.http_post(
    url := supabase_url || '/functions/v1/scheduled-posts-publisher',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || service_role_key
    ),
    body := '{}'::jsonb
  ) INTO request_id;

  RAISE NOTICE 'Scheduler triggered, request_id: %', request_id;
END;
$$;

-- Schedule the cron job to run every minute
-- This checks for posts that are due and publishes them
SELECT cron.schedule(
  'publish-scheduled-posts',  -- job name
  '* * * * *',                -- every minute
  $$SELECT call_scheduled_posts_publisher()$$
);

-- Alternative: Run every 5 minutes to reduce load
-- SELECT cron.schedule(
--   'publish-scheduled-posts',
--   '*/5 * * * *',
--   $$SELECT call_scheduled_posts_publisher()$$
-- );

-- View scheduled jobs (for debugging)
-- SELECT * FROM cron.job;

-- To unschedule:
-- SELECT cron.unschedule('publish-scheduled-posts');

COMMENT ON FUNCTION call_scheduled_posts_publisher IS
'Calls the scheduled-posts-publisher edge function to publish any posts that are due.
This function is called by pg_cron every minute.';
