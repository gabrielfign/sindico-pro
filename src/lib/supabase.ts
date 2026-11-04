import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

/** Server-side client with service role (full access — for API routes only). */
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

/** Client-side / public client (RLS-restricted). */
export const supabaseClient = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Upload a file to Supabase Storage.
 * Bucket "uploads" must be created in Supabase dashboard.
 */
export async function uploadFile(
  bucket: string,
  path: string,
  file: Blob | Buffer,
  contentType: string
): Promise<string> {
  const { data, error } = await supabaseAdmin.storage
    .from(bucket)
    .upload(path, file, {
      contentType,
      upsert: false,
    });

  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  const { data: urlData } = supabaseAdmin.storage
    .from(bucket)
    .getPublicUrl(data.path);

  return urlData.publicUrl;
}

/**
 * Delete a file from Supabase Storage.
 */
export async function deleteFile(
  bucket: string,
  path: string
): Promise<void> {
  const { error } = await supabaseAdmin.storage.from(bucket).remove([path]);
  if (error) {
    throw new Error(`Delete failed: ${error.message}`);
  }
}

/**
 * Generate a unique file path to avoid collisions.
 */
export function generateFilePath(
  orgId: string,
  propertyId: string,
  fileName: string
): string {
  const timestamp = Date.now();
  const safe = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${orgId}/${propertyId}/${timestamp}-${safe}`;
}
