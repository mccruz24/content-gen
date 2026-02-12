import { supabase } from './supabase';

export interface PostPersistenceHealthResult {
  ok: boolean;
  checks: {
    postsTable: { ok: boolean; message: string };
    storageUpload: { ok: boolean; message: string };
  };
}

const POST_IMAGES_BUCKET = 'post-images';

function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: string; message?: string };
  return err.code === '42P01' || (err.message || '').toLowerCase().includes('scheduled_posts');
}

export async function runPostPersistenceHealthCheck(): Promise<PostPersistenceHealthResult> {
  const postsTableCheck = { ok: false, message: '' };
  const storageUploadCheck = { ok: false, message: '' };

  const { error: postsError } = await supabase
    .from('scheduled_posts')
    .select('id', { head: true, count: 'exact' })
    .limit(1);

  if (!postsError) {
    postsTableCheck.ok = true;
    postsTableCheck.message = 'scheduled_posts table is accessible.';
  } else if (isMissingTableError(postsError)) {
    postsTableCheck.message = 'scheduled_posts table is missing. Run migrations.';
  } else {
    postsTableCheck.message = `Table check failed: ${postsError.message}`;
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    storageUploadCheck.message = 'Not authenticated.';
    return {
      ok: false,
      checks: {
        postsTable: postsTableCheck,
        storageUpload: storageUploadCheck,
      },
    };
  }

  const testPath = `${user.id}/health-check-${Date.now()}.png`;
  const pngHeader = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const testBlob = new Blob([pngHeader], { type: 'image/png' });

  const { error: uploadError } = await supabase.storage
    .from(POST_IMAGES_BUCKET)
    .upload(testPath, testBlob, {
      contentType: 'image/png',
      upsert: false,
    });

  if (uploadError) {
    storageUploadCheck.message = `Storage upload check failed: ${uploadError.message}`;
  } else {
    const { error: deleteError } = await supabase.storage
      .from(POST_IMAGES_BUCKET)
      .remove([testPath]);

    if (deleteError) {
      storageUploadCheck.message = `Storage cleanup check failed: ${deleteError.message}`;
    } else {
      storageUploadCheck.ok = true;
      storageUploadCheck.message = 'Storage upload/delete policies are working.';
    }
  }

  return {
    ok: postsTableCheck.ok && storageUploadCheck.ok,
    checks: {
      postsTable: postsTableCheck,
      storageUpload: storageUploadCheck,
    },
  };
}
