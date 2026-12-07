import Image from "next/image";
import { type GalleryItem } from "@/lib/shop";
import { Camera } from "lucide-react";

export default function GallerySection({ gallery }: { gallery: GalleryItem[] }) {
  const visible = (gallery ?? []).filter((item) => !item.hidden);
  if (visible.length === 0) return null;

  return (
    <section className="space-y-5">
      <div className="flex items-center gap-2.5 pb-3 border-b border-[#d4b982]/15">
        <Camera className="h-4.5 w-4.5 text-[#d4b982]" />
        <h2 className="text-base font-black text-[#f8f5ee]">گالری سالن</h2>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
        {visible.map((item) => (
          <div
            key={item.id}
            className="group relative aspect-[4/5] overflow-hidden rounded-3xl bg-[#121215] border border-[#d4b982]/15 transition-all duration-300 hover:border-[#d4b982]/45 hover:shadow-[0_14px_35px_rgba(0,0,0,0.65)]"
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
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0b]/90 via-transparent to-transparent" />
            <div className="absolute bottom-3.5 inset-x-3.5 text-center sm:text-right">
              <span className="text-xs font-bold text-[#f8f5ee] group-hover:text-[#e7cfa0] transition drop-shadow-md">
                {item.title}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
