import { supabase } from './supabase';
import { Post, PostStatus } from '../types';

interface DbPost {
  id: string;
  user_id: string;
  product_id: string | null;
  variant_id: string | null;
  image_url: string;
  caption: string;
  status: PostStatus;
  format: '1:1' | '4:5' | '9:16';
  vibe: string | null;
  scheduled_date: string | null;
  created_at: string;
  updated_at: string;
  instagram_media_id: string | null;
  instagram_permalink: string | null;
  error_message: string | null;
  publish_attempts: number;
}

function normalizeStatus(status: PostStatus): PostStatus {
  return status === 'Draft' ? 'Library' : status;
}

export class ScheduledPostsTableMissingError extends Error {
  constructor() {
    super('scheduled_posts table does not exist. Run Supabase migrations.');
    this.name = 'ScheduledPostsTableMissingError';
  }
}

function isMissingScheduledPostsTableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;

  const err = error as { code?: string; message?: string };
  if (err.code === '42P01') return true;

  const message = (err.message || '').toLowerCase();
  return message.includes('scheduled_posts') && message.includes('does not exist');
}

// Convert database row to Post type
function dbToPost(row: DbPost): Post {
  return {
    id: row.id,
    productId: row.product_id || undefined,
    variantId: row.variant_id || undefined,
    imageUrl: row.image_url,
    caption: row.caption,
    status: normalizeStatus(row.status),
    format: row.format,
    vibe: row.vibe as Post['vibe'],
    scheduledDate: row.scheduled_date ? new Date(row.scheduled_date) : undefined,
    createdAt: new Date(row.created_at),
    instagramMediaId: row.instagram_media_id || undefined,
    instagramPermalink: row.instagram_permalink || undefined,
    errorMessage: row.error_message || undefined,
  };
}

// Convert Post to database format
function postToDb(post: Partial<Post> & { userId?: string }) {
  const dbPost: Record<string, unknown> = {};

  if (post.userId) dbPost.user_id = post.userId;
  if (post.productId !== undefined) dbPost.product_id = post.productId || null;
  if (post.variantId !== undefined) dbPost.variant_id = post.variantId || null;
  if (post.imageUrl !== undefined) dbPost.image_url = post.imageUrl;
  if (post.caption !== undefined) dbPost.caption = post.caption;
  if (post.status !== undefined) dbPost.status = normalizeStatus(post.status);
  if (post.format !== undefined) dbPost.format = post.format;
  if (post.vibe !== undefined) dbPost.vibe = post.vibe || null;
  if (post.scheduledDate !== undefined) {
    dbPost.scheduled_date = post.scheduledDate ? post.scheduledDate.toISOString() : null;
  }
  if (post.instagramMediaId !== undefined) dbPost.instagram_media_id = post.instagramMediaId || null;
  if (post.instagramPermalink !== undefined) dbPost.instagram_permalink = post.instagramPermalink || null;
  if (post.errorMessage !== undefined) dbPost.error_message = post.errorMessage || null;

  return dbPost;
}

// Fetch all posts for the current user
export async function fetchPosts(): Promise<Post[]> {
  const { data, error } = await supabase
    .from('scheduled_posts')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    if (isMissingScheduledPostsTableError(error)) {
      throw new ScheduledPostsTableMissingError();
    }
    console.error('Error fetching posts:', error);
    throw error;
  }

  return (data || []).map(dbToPost);
}

// Create a new post
export async function createPost(post: Omit<Post, 'id' | 'createdAt'>): Promise<Post> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const dbData = postToDb({ ...post, userId: user.id });

  const { data, error } = await supabase
    .from('scheduled_posts')
    .insert(dbData)
    .select()
    .single();

  if (error) {
    console.error('Error creating post:', error);
    throw error;
  }

  return dbToPost(data);
}

// Update an existing post
export async function updatePost(id: string, updates: Partial<Post>): Promise<Post> {
  const dbData = postToDb(updates);

  const { data, error } = await supabase
    .from('scheduled_posts')
    .update(dbData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating post:', error);
    throw error;
  }

  return dbToPost(data);
}

// Delete a post
export async function deletePost(id: string): Promise<void> {
  const { error } = await supabase
    .from('scheduled_posts')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting post:', error);
    throw error;
  }
}

// Schedule a post for publishing
export async function schedulePost(id: string, scheduledDate: Date): Promise<Post> {
  return updatePost(id, {
    status: 'Scheduled',
    scheduledDate,
  });
}

// Cancel a scheduled post (revert to Library)
export async function cancelScheduledPost(id: string): Promise<Post> {
  return updatePost(id, {
    status: 'Library',
    scheduledDate: undefined,
  });
}
