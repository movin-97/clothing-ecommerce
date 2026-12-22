// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM
// Supabase Storage Architecture & Client Utilities (Elavin Fashion Hub)
// ==============================================================================

import { getSupabaseBrowserClient } from './client';

export const STORAGE_BUCKETS = {
  PRODUCT_MEDIA: 'product-media',
  BRAND_ASSETS: 'brand-assets',
  USER_UPLOADS: 'user-uploads',
  SYSTEM_EXPORTS: 'system-exports',
} as const;

export type StorageBucket = (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS];

export type PublicStorageBucket =
  | typeof STORAGE_BUCKETS.PRODUCT_MEDIA
  | typeof STORAGE_BUCKETS.BRAND_ASSETS;

export type PrivateStorageBucket =
  | typeof STORAGE_BUCKETS.USER_UPLOADS
  | typeof STORAGE_BUCKETS.SYSTEM_EXPORTS;

export interface StorageBucketConfig {
  readonly id: StorageBucket;
  readonly isPublic: boolean;
  readonly maxSizeBytes: number;
  readonly allowedMimeTypes: readonly string[];
}

export const STORAGE_CONFIG: Record<StorageBucket, StorageBucketConfig> = {
  [STORAGE_BUCKETS.PRODUCT_MEDIA]: {
    id: STORAGE_BUCKETS.PRODUCT_MEDIA,
    isPublic: true,
    maxSizeBytes: 10 * 1024 * 1024, // 10 MB
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
  },
  [STORAGE_BUCKETS.BRAND_ASSETS]: {
    id: STORAGE_BUCKETS.BRAND_ASSETS,
    isPublic: true,
    maxSizeBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimeTypes: ['image/svg+xml', 'image/png', 'image/webp'],
  },
  [STORAGE_BUCKETS.USER_UPLOADS]: {
    id: STORAGE_BUCKETS.USER_UPLOADS,
    isPublic: false,
    maxSizeBytes: 8 * 1024 * 1024, // 8 MB
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  },
  [STORAGE_BUCKETS.SYSTEM_EXPORTS]: {
    id: STORAGE_BUCKETS.SYSTEM_EXPORTS,
    isPublic: false,
    maxSizeBytes: 25 * 1024 * 1024, // 25 MB
    allowedMimeTypes: ['application/pdf', 'text/csv', 'application/json'],
  },
};

/**
 * Validates a file against bucket constraints before uploading.
 */
export function validateStorageUpload(
  bucket: StorageBucket,
  file: File | Blob
): { valid: boolean; error?: string } {
  if (bucket === STORAGE_BUCKETS.SYSTEM_EXPORTS) {
    return {
      valid: false,
      error:
        'Direct client-side uploads to system-exports are prohibited. Invoices and manifests must be generated via trusted server operations.',
    };
  }

  const config = STORAGE_CONFIG[bucket];
  if (!config) {
    return { valid: false, error: `Unknown storage bucket: ${bucket}` };
  }

  if (file.size > config.maxSizeBytes) {
    const maxMb = Math.round(config.maxSizeBytes / (1024 * 1024));
    return {
      valid: false,
      error: `File size exceeds the ${maxMb} MB limit for ${bucket}.`,
    };
  }

  if (!file.type || !config.allowedMimeTypes.includes(file.type)) {
    return {
      valid: false,
      error: `File type '${file.type || 'unknown'}' is not permitted in ${bucket}. Allowed: ${config.allowedMimeTypes.join(', ')}`,
    };
  }

  return { valid: true };
}

/**
 * Validates that a storage object path does not contain traversal segments or unsafe characters.
 */
function assertSafeStoragePath(path: string): void {
  const trimmed = path.trim();
  if (
    !trimmed ||
    trimmed.startsWith('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('\0') ||
    trimmed.split('/').some((seg) => seg === '..' || seg === '.')
  ) {
    throw new Error('Invalid storage object path.');
  }
}

/**
 * Generates an optimized public URL for assets in public Supabase storage buckets.
 */
export function getStoragePublicUrl(
  bucket: PublicStorageBucket,
  path: string
): string {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    // If Supabase client not initialized, return original path or placeholder
    return path.startsWith('http') ? path : `/images/${path}`;
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

/**
 * Generates a temporary signed URL for private bucket objects (user-uploads, system-exports).
 */
export async function createStorageSignedUrl(
  bucket: PrivateStorageBucket,
  path: string,
  expiresInSeconds = 3600
): Promise<string | null> {
  assertSafeStoragePath(path);
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresInSeconds);

  if (error || !data) {
    console.error(`[Storage] Signed URL generation for ${bucket}/${path} failed:`, error?.message);
    return null;
  }

  return data.signedUrl;
}

/**
 * Uploads a file to a specified Supabase storage bucket with pre-flight constraint validation.
 */
export async function uploadStorageFile(
  bucket: StorageBucket,
  path: string,
  file: File | Blob,
  options?: { contentType?: string; upsert?: boolean }
): Promise<{ path: string; publicUrl?: string } | null> {
  assertSafeStoragePath(path);
  const validation = validateStorageUpload(bucket, file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    throw new Error('Supabase client is not available.');
  }

  const { data, error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: options?.contentType ?? file.type,
    upsert: options?.upsert ?? false,
  });

  if (error || !data) {
    console.error(`[Storage] Upload to ${bucket}/${path} failed:`, error?.message);
    throw new Error(error?.message ?? 'Storage upload failed.');
  }

  let publicUrl: string | undefined;
  if (bucket === STORAGE_BUCKETS.PRODUCT_MEDIA || bucket === STORAGE_BUCKETS.BRAND_ASSETS) {
    publicUrl = getStoragePublicUrl(bucket, data.path);
  }

  return {
    path: data.path,
    publicUrl,
  };
}
