import { type EventItem } from "@/lib/shop";
import { Tag, Clock, ArrowLeft, Sparkles } from "lucide-react";

export default function EventsSection({ events }: { events: EventItem[] }) {
  if (!events || events.length === 0) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-white/12">
        <div className="flex items-center gap-3.5">
          <div
            className="carrara-surface flex h-11 w-11 items-center justify-center rounded-2xl"
            aria-hidden="true"
          >
            <Tag className="h-5 w-5 text-black" />
          </div>
          <div>
            <span className="block text-[11px] font-semibold tracking-wide text-zinc-400">
              مزایای اختصاصی سالن
            </span>
            <h2 className="text-lg sm:text-xl font-black text-white">
              تخفیف‌ها و رویدادهای ویژه
            </h2>
          </div>
        </div>
        <p className="text-xs text-zinc-400">
          پیشنهادهای فصلی و جشنواره‌های ویژه اعضای سالن
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {events.map((event) => (
          <article
            key={event.id}
            className="marble-slab marble-slab-hover group relative flex flex-col justify-between overflow-hidden rounded-[26px] p-5 sm:p-6"
          >
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px hairline-vein opacity-60 group-hover:opacity-100 transition-opacity"
              aria-hidden="true"
            />

            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                {event.tag ? (
                  <span className="carrara-surface inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black text-black">
                    <Sparkles className="h-3 w-3 text-black" aria-hidden="true" />
                    {event.tag}
                  </span>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 font-medium">
                  <Clock className="h-3.5 w-3.5 text-zinc-300" aria-hidden="true" />
                  <span>{event.date}</span>
                </div>
              </div>

              <div>
                <h3 className="text-base font-black text-white group-hover:text-zinc-100 transition">
                  {event.title}
                </h3>
                {event.description && (
                  <p className="mt-2 text-xs text-zinc-400 leading-relaxed line-clamp-3">
                    {event.description}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-white/[0.08] flex items-center justify-between">
              <a
                href="#booking"
                aria-label={`رزرو با این تخفیف: ${event.title}`}
                className="inline-flex items-center gap-2 text-xs font-black text-white group-hover:text-zinc-200 transition"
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
