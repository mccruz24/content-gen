-- Create scheduled_posts table to persist posts and enable automatic scheduling
CREATE TABLE IF NOT EXISTS scheduled_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id TEXT,
  variant_id TEXT,
  image_url TEXT NOT NULL,
  caption TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Library' CHECK (status IN ('Library', 'Draft', 'Generated', 'Approved', 'Scheduled', 'Posted', 'Failed')),
  format TEXT NOT NULL DEFAULT '1:1' CHECK (format IN ('1:1', '4:5', '9:16')),
  vibe TEXT CHECK (vibe IN ('Lifestyle Shot', 'Product Spotlight', 'Announcement', 'Discount/Offer', 'Testimonial/UGC', 'Behind the Scenes')),
  scheduled_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  instagram_media_id TEXT,
  instagram_permalink TEXT,
  error_message TEXT,
  publish_attempts INTEGER NOT NULL DEFAULT 0
);

-- Create index for efficient scheduler queries
CREATE INDEX idx_scheduled_posts_due ON scheduled_posts (status, scheduled_date)
  WHERE status = 'Scheduled' AND scheduled_date IS NOT NULL;

-- Create index for user queries
CREATE INDEX idx_scheduled_posts_user ON scheduled_posts (user_id, created_at DESC);

-- Enable RLS
ALTER TABLE scheduled_posts ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see their own posts
CREATE POLICY "Users can view own posts" ON scheduled_posts
  FOR SELECT USING (auth.uid() = user_id);

-- Policy: Users can insert their own posts
CREATE POLICY "Users can insert own posts" ON scheduled_posts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own posts
CREATE POLICY "Users can update own posts" ON scheduled_posts
  FOR UPDATE USING (auth.uid() = user_id);

-- Policy: Users can delete their own posts
CREATE POLICY "Users can delete own posts" ON scheduled_posts
  FOR DELETE USING (auth.uid() = user_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_scheduled_posts_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update updated_at
CREATE TRIGGER trigger_scheduled_posts_updated_at
  BEFORE UPDATE ON scheduled_posts
  FOR EACH ROW
  EXECUTE FUNCTION update_scheduled_posts_updated_at();
