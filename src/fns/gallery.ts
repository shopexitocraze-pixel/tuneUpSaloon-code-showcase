import { createServerFn } from "@tanstack/react-start";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { adminMiddleware } from "@/lib/server/middleware";
import { gallery, toGalleryImage, type GalleryImage } from "@/lib/server/db";
import { DEFAULT_GALLERY } from "@/lib/server/galleryDefaults";

const addImageInput = z.object({
  url: z.string().url("Enter a valid image URL"),
  alt: z.string().trim().max(200).default("Gallery image"),
});

const removeImageInput = z.object({
  id: z.string().min(1),
});

export const getGalleryFn = createServerFn({ method: "GET" }).handler(async () => {
  const docs = await (await gallery()).find({}, { sort: { addedAt: 1 } }).toArray();
  if (docs.length === 0) return DEFAULT_GALLERY;
  return docs.map(toGalleryImage);
});

export const addGalleryImageFn = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(addImageInput)
  .handler(async ({ data }): Promise<GalleryImage> => {
    const addedAt = Date.now();
    const result = await (await gallery()).insertOne({ url: data.url, alt: data.alt, addedAt });
    return { id: result.insertedId.toHexString(), url: data.url, alt: data.alt, addedAt };
  });

export const removeGalleryImageFn = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(removeImageInput)
  .handler(async ({ data }) => {
    if (!ObjectId.isValid(data.id)) return { removed: false };
    const result = await (await gallery()).deleteOne({ _id: new ObjectId(data.id) });
    return { removed: result.deletedCount > 0 };
  });
