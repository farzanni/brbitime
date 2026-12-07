import { type ProductItem } from "@/lib/shop";
import { ShoppingBag, CheckCircle2 } from "lucide-react";

export default function ProductsSection({ products }: { products: ProductItem[] }) {
  if (!products || products.length === 0) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-white/12">
        <div className="flex items-center gap-3.5">
          <div
            className="carrara-surface flex h-11 w-11 items-center justify-center rounded-2xl"
            aria-hidden="true"
          >
            <ShoppingBag className="h-5 w-5 text-black" />
          </div>
          <div>
            <span className="block text-[11px] font-semibold tracking-wide text-zinc-400">
              مجموعه مراقبت و استایل
            </span>
            <h2 className="text-lg sm:text-xl font-black text-white">
              محصولات تخصصی سالن
            </h2>
          </div>
        </div>
        <p className="text-xs text-zinc-400">
          محصولات اورجینال حالت‌دهی و مراقبت مو — عرضه حضوری در سالن
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {products.map((product) => (
          <article
            key={product.id}
            className="marble-slab marble-slab-hover group relative flex flex-col justify-between overflow-hidden rounded-[26px] p-5 sm:p-6"
          >
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px hairline-vein opacity-55 group-hover:opacity-100 transition-opacity"
              aria-hidden="true"
            />

            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                {product.tag ? (
                  <span className="inline-flex items-center rounded-full border border-white/20 bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-bold text-white">
                    {product.tag}
                  </span>
                ) : (
                  <span />
                )}
                <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-400 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  موجود در سالن
                </span>
              </div>

              <div>
                <h3 className="text-base font-black text-white group-hover:text-zinc-200 transition">
                  {product.title}
                </h3>
                {product.description && (
                  <p className="mt-2 text-xs text-zinc-400 leading-relaxed line-clamp-3">
                    {product.description}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-xs text-zinc-400">قیمت حضوری</span>
              <span className="font-mono text-sm sm:text-base font-black text-white">
                {product.price}
              </span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
