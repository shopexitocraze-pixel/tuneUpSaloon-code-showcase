import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { getGalleryFn } from "@/fns/gallery";
import { queryKeys } from "@/lib/queries";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { GalleryImage } from "@/lib/server/db";

export function GalleryModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: images = [] } = useQuery<GalleryImage[]>({
    queryKey: queryKeys.gallery,
    queryFn: () => getGalleryFn(),
    enabled: isOpen,
  });

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      void queryClient.invalidateQueries({ queryKey: queryKeys.gallery });
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen, queryClient]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div
        className="absolute inset-0 bg-background/90 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <div className="relative flex max-h-full w-full max-w-6xl flex-col overflow-hidden rounded-md border border-outline-variant/30 bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-outline-variant/20 px-6 py-4">
          <h2 className="headline-md uppercase italic text-on-surface">Full Portfolio</h2>
          <button
            onClick={onClose}
            aria-label="Close gallery"
            className="rounded-full p-2 text-on-surface-variant transition-colors hover:bg-surface-low hover:text-on-surface"
          >
            <Icon name="close" className="text-[24px]" />
          </button>
        </div>

        <div className="overflow-y-auto p-6">
          {images.length === 0 ? (
            <p className="body-md py-8 text-center italic text-on-surface-variant">
              No images in the gallery yet.
            </p>
          ) : (
            <div className="columns-2 gap-4 md:columns-3 lg:columns-4">
              {images.map((img) => (
                <div
                  key={img.id}
                  className="group relative mb-4 overflow-hidden rounded-sm border border-outline-variant/20"
                >
                  <img
                    src={img.url}
                    alt={img.alt}
                    className="w-full object-cover grayscale transition-all duration-700 group-hover:scale-105 group-hover:grayscale-0"
                    loading="lazy"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
