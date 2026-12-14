import sharp from "sharp";
import { createClient } from "./supabase/server";

const MAX_BYTES = 8 * 1024 * 1024;

export async function imageFromForm(
  formData: FormData,
  brandId: string,
  folder: "products" | "lists",
  previousUrl?: string | null,
): Promise<{ url: string | null; error: string | null }> {
  const file = formData.get("image");
  const pasted = String(formData.get("imageUrl") ?? "").trim();

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_BYTES) return { url: null, error: "Image must be under 8 MB." };
    if (!file.type.startsWith("image/")) return { url: null, error: "Choose an image file." };
    try {
      const webp = await sharp(Buffer.from(await file.arrayBuffer()), { failOn: "none" })
        .rotate()
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 78 })
        .toBuffer();
      const path = `${brandId}/${folder}/${crypto.randomUUID()}.webp`;
      const supabase = await createClient();
      const { error } = await supabase.storage.from("catalog").upload(path, webp, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false,
      });
      if (error) return { url: null, error: storageMessage(error.message) };
      if (previousUrl) await removeStoredImage(previousUrl, brandId);
      const { data } = supabase.storage.from("catalog").getPublicUrl(path);
      return { url: data.publicUrl, error: null };
    } catch {
      return { url: null, error: "That image could not be converted." };
    }
  }

  if (!pasted) {
    if (previousUrl) await removeStoredImage(previousUrl, brandId);
    return { url: null, error: null };
  }

  try {
    const url = new URL(pasted);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return { url: null, error: "Image URL must start with http or https." };
    }
    if (previousUrl && previousUrl !== url.toString()) await removeStoredImage(previousUrl, brandId);
    return { url: url.toString(), error: null };
  } catch {
    return { url: null, error: "Enter a valid image URL." };
  }
}

function storageMessage(message: string) {
  if (/bucket|not found|schema cache|row-level security|violates/i.test(message)) {
    return "Run supabase/migrations/20261016233000_catalog_images.sql in the Supabase SQL editor, then upload again.";
  }
  return message.length > 0 && message.length < 180 ? message : "Could not store that image.";
}

async function removeStoredImage(url: string, brandId: string) {
  const marker = `/catalog/${brandId}/`;
  const index = url.indexOf(marker);
  if (index === -1) return;
  const path = decodeURIComponent(url.slice(index + "/catalog/".length).split("?")[0] ?? "");
  if (!path.startsWith(`${brandId}/`)) return;
  const supabase = await createClient();
  await supabase.storage.from("catalog").remove([path]);
}
