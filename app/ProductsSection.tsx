import { type ProductItem } from "@/lib/shop";
import { ShoppingBag, CheckCircle2 } from "lucide-react";

export default function ProductsSection({ products }: { products: ProductItem[] }) {
  if (!products || products.length === 0) return null;

  return (
    <div className="space-y-6">
      {/* Editorial Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#d4b982]/15">
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#d4b982]/30 bg-[#d4b982]/10 text-[#e7cfa0] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
            aria-hidden="true"
          >
            <ShoppingBag className="h-4.5 w-4.5" />
          </div>
          <div>
            <span className="block text-[11px] font-semibold text-[#d4b982]">
              منتخب مراقبت و استایل
            </span>
            <h2 className="text-lg sm:text-xl font-black text-[#f8f5ee]">
              محصولات تخصصی سالن
            </h2>
          </div>
        </div>
        <p className="text-xs text-[#9e9a92]">
          محصولات اورجینال حالت‌دهی و مراقبت مو — عرضه حضوری در سالن
        </p>
      </div>

      {/* Grid of Apothecary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {products.map((product) => (
          <article
            key={product.id}
            className="luxury-card luxury-card-hover group relative flex flex-col justify-between overflow-hidden rounded-3xl p-5 sm:p-6"
          >
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px hairline-gold opacity-50 group-hover:opacity-100 transition-opacity"
              aria-hidden="true"
            />

            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                {product.tag ? (
                  <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-semibold text-[#e6e1d6]">
                    {product.tag}
                  </span>
                ) : (
                  <span />
                )}
                <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-400/90 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  موجود در سالن
                </span>
              </div>

              <div>
                <h3 className="text-base font-black text-[#f8f5ee] group-hover:text-[#e7cfa0] transition">
                  {product.title}
                </h3>
                {product.description && (
                  <p className="mt-2 text-xs text-[#a8a49c] leading-relaxed line-clamp-3">
                    {product.description}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-white/[0.07] flex items-center justify-between">
              <span className="text-xs text-[#9e9a92]">قیمت حضوری</span>
              <span className="font-mono text-sm sm:text-base font-black text-[#e7cfa0]">
                {product.price}
              </span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
