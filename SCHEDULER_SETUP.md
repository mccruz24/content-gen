# Scheduled Posts Publisher Setup

This document explains how to set up automatic publishing of scheduled Instagram posts.

## How It Works

1. When a user schedules a post, it's saved to the `scheduled_posts` table with `status = 'Scheduled'` and a `scheduled_date`
2. A cron job runs every minute (or your preferred interval)
3. The cron job calls the `scheduled-posts-publisher` edge function
4. The edge function queries for posts where `scheduled_date <= now()` and `status = 'Scheduled'`
5. For each due post, it publishes to Instagram using the user's connected Meta account
6. The post status is updated to `'Posted'` (success) or `'Failed'` (after 3 attempts)

## Setup Steps

### 1. Run Database Migrations

Apply the migrations to create the `scheduled_posts` table and cron configuration:

```bash
npx supabase db push
```

Or if using Supabase CLI:

```bash
supabase db push
```

### 2. Deploy the Edge Function

Deploy the scheduler function:

```bash
npx supabase functions deploy scheduled-posts-publisher
```

### 3. Configure Cron Job

#### Option A: Supabase Dashboard (Recommended for hosted)

1. Go to your Supabase Dashboard
2. Navigate to **Database** → **Extensions** and enable `pg_cron` and `pg_net`
3. Go to **SQL Editor** and run:

```sql
-- Set your project URL and service role key
ALTER DATABASE postgres SET app.settings.supabase_url = 'https://YOUR_PROJECT_REF.supabase.co';
ALTER DATABASE postgres SET app.settings.service_role_key = 'YOUR_SERVICE_ROLE_KEY';

-- Verify the cron job is scheduled
SELECT * FROM cron.job;
```

#### Option B: External Cron Service

If pg_cron is not available, use an external cron service like:
- [cron-job.org](https://cron-job.org)
- [EasyCron](https://www.easycron.com)
- GitHub Actions scheduled workflow

Configure it to call:
```
POST https://YOUR_PROJECT_REF.supabase.co/functions/v1/scheduled-posts-publisher
Headers:
  Authorization: Bearer YOUR_SERVICE_ROLE_KEY
  Content-Type: application/json
```

#### Option C: GitHub Actions (Free)

Create `.github/workflows/scheduler.yml`:

```yaml
name: Publish Scheduled Posts

on:
  schedule:
    - cron: '* * * * *'  # Every minute
  workflow_dispatch:  # Manual trigger

jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - name: Call scheduler
        run: |
          curl -X POST \
            "${{ secrets.SUPABASE_URL }}/functions/v1/scheduled-posts-publisher" \
            -H "Authorization: Bearer ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}" \
            -H "Content-Type: application/json"
```

Add secrets in GitHub repository settings:
- `SUPABASE_URL`: Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: Your service role key (from Supabase Dashboard → Settings → API)

### 4. Test the Scheduler

You can manually trigger the scheduler to test:

```bash
curl -X POST \
  "https://YOUR_PROJECT_REF.supabase.co/functions/v1/scheduled-posts-publisher" \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json"
```

## Troubleshooting

### Posts not publishing

1. **Check Meta integration**: Ensure the user has connected their Instagram account
2. **Check image URL**: The image must be publicly accessible (Instagram fetches it)
3. **Check logs**: View edge function logs in Supabase Dashboard → Functions → Logs

### Cron not running

1. Verify pg_cron extension is enabled: `SELECT * FROM pg_extension WHERE extname = 'pg_cron';`
2. Check job status: `SELECT * FROM cron.job;`
3. View job history: `SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;`

### Rate limiting

Instagram has rate limits. The scheduler:
- Processes max 10 posts per run
- Adds 1-second delay between posts
- Retries failed posts up to 3 times

## Monitoring

View scheduled posts status:

```sql
-- Pending scheduled posts
SELECT * FROM scheduled_posts
WHERE status = 'Scheduled'
ORDER BY scheduled_date;

-- Failed posts
SELECT * FROM scheduled_posts
WHERE status = 'Failed'
ORDER BY updated_at DESC;

-- Recent publish activity
SELECT * FROM scheduled_posts
WHERE status IN ('Posted', 'Failed')
ORDER BY updated_at DESC
LIMIT 20;
```

## Timezone Handling

All dates are stored in UTC. The scheduler compares against UTC time. When users schedule posts:
- Frontend should convert local time to UTC before saving
- Display should convert UTC back to user's local timezone
