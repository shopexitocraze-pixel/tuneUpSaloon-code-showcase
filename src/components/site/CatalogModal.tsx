import { Icon } from "./Icon";
import { useEffect } from "react";

const STYLES = [
  {
    name: "Classic Pompadour",
    description: "Voluminous top swept backwards with tight, faded sides.",
    image: "/img/style-1.jpg",
  },
  {
    name: "Textured Crop",
    description: "Modern look with a blunt fringe and heavy texture on top.",
    image: "/img/style-2.jpg",
  },
  {
    name: "Executive Contour",
    description: "Traditional side part with a clean taper.",
    image: "/img/style-3.jpg",
  },
  {
    name: "Skin Fade & Beard",
    description: "Seamless blend down to the skin with a sharp beard lineup.",
    image: "/img/style-4.jpg",
  },
];

export function CatalogModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div
        className="absolute inset-0 bg-background/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <div className="relative flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-md border border-outline-variant/30 bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-outline-variant/20 px-6 py-4">
          <h2 className="headline-md uppercase text-on-surface italic">Style Catalog</h2>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-on-surface-variant transition-colors hover:bg-surface-low hover:text-on-surface"
          >
            <Icon name="close" className="text-[24px]" />
          </button>
        </div>

        <div className="overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-2">
            {STYLES.map((style) => (
              <div
                key={style.name}
                className="group relative overflow-hidden rounded-sm border border-outline-variant/20 bg-surface-lowest transition-all hover:border-primary/50"
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <div
                    className="h-full w-full bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
                    style={{ backgroundImage: `url('${style.image}')` }}
                  />
                </div>
                <div className="p-4">
                  <h3 className="title-lg text-primary uppercase">{style.name}</h3>
                  <p className="body-md mt-2 text-on-surface-variant">{style.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
