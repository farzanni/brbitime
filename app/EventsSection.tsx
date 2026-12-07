import { type EventItem } from "@/lib/shop";
import { Tag, Clock, ArrowLeft, Sparkles } from "lucide-react";

export default function EventsSection({ events }: { events: EventItem[] }) {
  if (!events || events.length === 0) return null;

  return (
    <div className="space-y-6">
      {/* Editorial Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#d4b982]/15">
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#d4b982]/30 bg-[#d4b982]/10 text-[#e7cfa0] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
            aria-hidden="true"
          >
            <Tag className="h-4.5 w-4.5" />
          </div>
          <div>
            <span className="block text-[11px] font-semibold text-[#d4b982]">
              پیشنهادهای اختصاصی
            </span>
            <h2 className="text-lg sm:text-xl font-black text-[#f8f5ee]">
              تخفیف‌ها و رویدادهای ویژه
            </h2>
          </div>
        </div>
        <p className="text-xs text-[#9e9a92]">
          جشنواره‌های فصلی و مزایای اعضای سالن
        </p>
      </div>

      {/* Grid of Luxury Event Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {events.map((event) => (
          <article
            key={event.id}
            className="luxury-card luxury-card-hover group relative flex flex-col justify-between overflow-hidden rounded-3xl p-5 sm:p-6"
          >
            {/* Top subtle gold sheen */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px hairline-gold opacity-60 group-hover:opacity-100 transition-opacity"
              aria-hidden="true"
            />

            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                {event.tag ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#d4b982]/35 bg-[#d4b982]/12 px-2.5 py-0.5 text-[11px] font-bold text-[#e7cfa0]">
                    <Sparkles className="h-3 w-3 text-[#d4b982]" aria-hidden="true" />
                    {event.tag}
                  </span>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-1.5 text-[11px] text-[#a39f96] font-medium">
                  <Clock className="h-3.5 w-3.5 text-[#d4b982]/80" aria-hidden="true" />
                  <span>{event.date}</span>
                </div>
              </div>

              <div>
                <h3 className="text-base font-black text-[#f8f5ee] group-hover:text-[#e7cfa0] transition">
                  {event.title}
                </h3>
                {event.description && (
                  <p className="mt-2 text-xs text-[#a8a49c] leading-relaxed line-clamp-3">
                    {event.description}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-white/[0.07] flex items-center justify-between">
              <a
                href="#booking"
                aria-label={`رزرو با این تخفیف: ${event.title}`}
                className="inline-flex items-center gap-2 text-xs font-bold text-[#d4b982] group-hover:text-[#f0dcaf] transition"
              >
                <span>رزرو با این تخفیف</span>
                <ArrowLeft
                  className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1"
                  aria-hidden="true"
                />
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
