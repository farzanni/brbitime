import { getSql } from "@/lib/db";

const GALLERY_IMAGE_PREFIX = "/api/gallery/image/";
const GALLERY_IMAGE_ID_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;

export const ALLOWED_GALLERY_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

export const MAX_GALLERY_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function ensureGalleryImagesTable(): Promise<void> {
  const sql = getSql();
  await sql`
    CREATE TABLE IF NOT EXISTS gallery_images (
      id TEXT PRIMARY KEY,
      mime_type TEXT NOT NULL,
      data BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

export async function saveGalleryImage(
  id: string,
  mimeType: string,
  buffer: Buffer
): Promise<string> {
  if (!GALLERY_IMAGE_ID_REGEX.test(id)) {
    throw new Error("Invalid gallery image id");
  }
  if (!ALLOWED_GALLERY_MIME_TYPES.has(mimeType)) {
    throw new Error("Unsupported image type");
  }
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_GALLERY_IMAGE_BYTES) {
    throw new Error("Image size out of bounds");
  }

  await ensureGalleryImagesTable();
  const sql = getSql();
  const base64 = buffer.toString("base64");

  await sql`
    INSERT INTO gallery_images (id, mime_type, data)
    VALUES (${id}, ${mimeType}, decode(${base64}, 'base64'))
    ON CONFLICT (id) DO UPDATE
    SET mime_type = ${mimeType}, data = decode(${base64}, 'base64')
  `;

  return `${GALLERY_IMAGE_PREFIX}${id}`;
}

export async function getGalleryImage(
  id: string
): Promise<{ mimeType: string; data: Buffer } | null> {
  if (!GALLERY_IMAGE_ID_REGEX.test(id)) {
    return null;
  }

  try {
    await ensureGalleryImagesTable();
    const sql = getSql();
    const rows = (await sql`
      SELECT mime_type, encode(data, 'base64') AS data_base64
      FROM gallery_images
      WHERE id = ${id}
      LIMIT 1
    `) as Array<{ mime_type: string; data_base64: string }>;

    if (!rows || rows.length === 0 || !rows[0]?.data_base64) {
      return null;
    }

    return {
      mimeType: rows[0].mime_type,
      data: Buffer.from(rows[0].data_base64, "base64"),
    };
  } catch {
    return null;
  }
}

export function extractUploadedGalleryImageId(imageUrl?: string | null): string | null {
  if (!imageUrl || !imageUrl.startsWith(GALLERY_IMAGE_PREFIX)) {
    return null;
  }
  const id = imageUrl.slice(GALLERY_IMAGE_PREFIX.length);
  return GALLERY_IMAGE_ID_REGEX.test(id) ? id : null;
}

export async function deleteGalleryImageByUrl(imageUrl?: string | null): Promise<void> {
  const id = extractUploadedGalleryImageId(imageUrl);
  if (!id) return;

  try {
    const sql = getSql();
    await sql`DELETE FROM gallery_images WHERE id = ${id}`;
  } catch {
    // Non-critical cleanup
  }
}
