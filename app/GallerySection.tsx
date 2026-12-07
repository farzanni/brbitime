import Image from "next/image";
import { type GalleryItem } from "@/lib/shop";
import { Camera } from "lucide-react";

export default function GallerySection({ gallery }: { gallery: GalleryItem[] }) {
  const visible = (gallery ?? []).filter((item) => !item.hidden);
  if (visible.length === 0) return null;

  return (
    <section className="space-y-5">
      <div className="flex items-center gap-2.5 pb-3 border-b border-white/12">
        <Camera className="h-4.5 w-4.5 text-white" />
        <h2 className="text-base font-black text-white">گالری سالن</h2>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
        {visible.map((item) => (
          <div
            key={item.id}
            className="marble-slab marble-slab-hover group relative aspect-[4/5] overflow-hidden rounded-[26px]"
          >
            <Image
              src={item.imageUrl}
              alt={item.title}
              fill
              unoptimized={
                item.imageUrl.startsWith("/api/gallery/image/") ||
                !item.imageUrl.startsWith("https://images.unsplash.com")
              }
              sizes="(max-width: 640px) 50vw, 25vw"
              className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
            <div className="absolute bottom-3.5 inset-x-3.5 text-center sm:text-right">
              <span className="text-xs font-bold text-white drop-shadow-md">
                {item.title}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
