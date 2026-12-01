import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { addGalleryImageFn, getGalleryFn, removeGalleryImageFn } from "@/fns/gallery";
import { queryKeys } from "@/lib/queries";
import { Icon } from "@/components/site/Icon";
import type { GalleryImage } from "@/lib/server/db";
import { useQuery } from "@tanstack/react-query";

export const Route = createFileRoute("/admin/gallery")({
  component: GalleryPage,
});

function GalleryPage() {
  const queryClient = useQueryClient();
  const { data: galleryImages = [] } = useQuery<GalleryImage[]>({
    queryKey: queryKeys.gallery,
    queryFn: () => getGalleryFn(),
  });

  const [newImageUrl, setNewImageUrl] = useState("");
  const [newImageAlt, setNewImageAlt] = useState("");

  const addImage = useMutation({
    mutationFn: (input: { url: string; alt: string }) => addGalleryImageFn({ data: input }),
    onSuccess: () => {
      setNewImageUrl("");
      setNewImageAlt("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.gallery });
    },
    onError: (error) =>
      alert(error instanceof Error ? error.message.slice(0, 200) : "Could not add the image."),
  });

  const removeImage = useMutation({
    mutationFn: (id: string) => removeGalleryImageFn({ data: { id } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.gallery }),
  });

  return (
    <div>
      <div className="mb-6">
        <h1 className="admin-h1">Gallery</h1>
        <p className="admin-muted mt-1">Photos shown in the site gallery grid.</p>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!newImageUrl.trim()) return;
          addImage.mutate({ url: newImageUrl.trim(), alt: newImageAlt.trim() });
        }}
        className="admin-card mb-8 flex flex-col gap-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="imageUrl" className="admin-label">
            Image URL
          </label>
          <input
            id="imageUrl"
            type="url"
            required
            value={newImageUrl}
            onChange={(event) => setNewImageUrl(event.target.value)}
            placeholder="https://example.com/image.jpg"
            className="admin-input"
          />
        </div>
        <div className="flex-1">
          <label htmlFor="imageAlt" className="admin-label">
            Description (Alt Text)
          </label>
          <input
            id="imageAlt"
            type="text"
            value={newImageAlt}
            onChange={(event) => setNewImageAlt(event.target.value)}
            placeholder="Brief description of the style"
            className="admin-input"
          />
        </div>
        <button type="submit" disabled={addImage.isPending} className="admin-btn admin-btn-primary">
          {addImage.isPending ? "Adding…" : "Add Image"}
        </button>
      </form>

      {galleryImages.length === 0 ? (
        <p className="admin-muted italic">No images in gallery.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {galleryImages.map((img) => (
            <div
              key={img.id}
              className="group relative aspect-square overflow-hidden rounded-lg border border-outline-variant/60 bg-surface-lowest"
            >
              <img src={img.url} alt={img.alt} className="h-full w-full object-cover" />
              <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                <button
                  onClick={() => {
                    if (window.confirm("Remove this image from the gallery?")) {
                      removeImage.mutate(img.id);
                    }
                  }}
                  className="rounded-full bg-red-600 p-3 text-white transition-colors hover:bg-red-700"
                  title="Delete Image"
                >
                  <Icon name="delete" className="text-[24px]" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
