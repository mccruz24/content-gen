import { supabase } from './supabase';

const POST_IMAGES_BUCKET = 'post-images';
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? '';
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB

function getFileExtension(mimeType: string): string {
  if (mimeType.includes('png')) return 'png';
  if (mimeType.includes('jpeg') || mimeType.includes('jpg')) return 'jpg';
  if (mimeType.includes('webp')) return 'webp';
  if (mimeType.includes('gif')) return 'gif';
  return 'png';
}

function isAlreadyInPostImagesBucket(imageUrl: string): boolean {
  if (!SUPABASE_URL) return false;
  return imageUrl.startsWith(`${SUPABASE_URL}/storage/v1/object/public/${POST_IMAGES_BUCKET}/`);
}

function getStoragePathFromPublicUrl(imageUrl: string): string | null {
  if (!isAlreadyInPostImagesBucket(imageUrl)) return null;

  const prefix = `${SUPABASE_URL}/storage/v1/object/public/${POST_IMAGES_BUCKET}/`;
  const path = imageUrl.slice(prefix.length);
  return path || null;
}

export function isEphemeralImageUrl(imageUrl: string): boolean {
  return imageUrl.startsWith('blob:') || imageUrl.startsWith('data:');
}

function dataUrlToBlob(dataUrl: string): Blob {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Invalid data URL image format');
  }

  const mimeType = match[1];
  const base64 = match[2];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }

  return new Blob([bytes], { type: mimeType });
}

async function imageUrlToBlob(imageUrl: string): Promise<Blob> {
  if (imageUrl.startsWith('data:')) {
    return dataUrlToBlob(imageUrl);
  }

  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch image for upload (${response.status})`);
  }

  return response.blob();
}

async function compressBlobToJpeg(blob: Blob, maxBytes: number): Promise<Blob> {
  if (blob.size <= maxBytes) return blob;

  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;

  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Unable to process image for upload');
  }

  context.drawImage(bitmap, 0, 0);
  bitmap.close();

  const qualities = [0.9, 0.8, 0.7, 0.6, 0.5];
  for (const quality of qualities) {
    const compressed = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(
        (result) => resolve(result),
        'image/jpeg',
        quality
      );
    });

    if (compressed && compressed.size <= maxBytes) {
      return compressed;
    }
  }

  throw new Error('Image is too large to upload. Try a smaller image.');
}

export async function persistPostImage(imageUrl: string): Promise<string> {
  if (!imageUrl || isAlreadyInPostImagesBucket(imageUrl)) {
    return imageUrl;
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const originalBlob = await imageUrlToBlob(imageUrl);
  const uploadBlob = await compressBlobToJpeg(originalBlob, MAX_UPLOAD_BYTES);
  const mimeType = uploadBlob.type || 'image/png';
  const extension = getFileExtension(mimeType);
  const filePath = `${user.id}/${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from(POST_IMAGES_BUCKET)
    .upload(filePath, uploadBlob, {
      contentType: mimeType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Image upload failed: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from(POST_IMAGES_BUCKET)
    .getPublicUrl(filePath);

  return data.publicUrl;
}

export async function deletePostImageByUrl(imageUrl: string): Promise<void> {
  const storagePath = getStoragePathFromPublicUrl(imageUrl);
  if (!storagePath) return;

  const { error } = await supabase.storage
    .from(POST_IMAGES_BUCKET)
    .remove([storagePath]);

  if (error) {
    throw new Error(`Image cleanup failed: ${error.message}`);
  }
}
