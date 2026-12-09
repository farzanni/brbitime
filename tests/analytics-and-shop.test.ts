import { describe, it, expect } from "bun:test";
import { extractPriceNumber } from "@/lib/analytics";
import {
  CURRENT_GALLERY_VERSION,
  DEFAULT_GALLERY,
  resolveGalleryItems,
  safeExternalHref,
  sanitizeGalleryImageUrl,
  sanitizeInstagramHandle,
} from "@/lib/shop";
import { extractUploadedGalleryImageId } from "@/lib/gallery-images";
import { getSlotsForService, isSlotPast } from "@/lib/booking";
import { checkBirthdayStatus } from "@/lib/birthday";

describe("extractPriceNumber", () => {
  it("parses exact Toman strings", () => {
    expect(extractPriceNumber("۱۲۰٬۰۰۰ تومان")).toBe(120000);
    expect(extractPriceNumber("۵۵۰٬۰۰۰ تومان")).toBe(550000);
  });

  it("parses range strings expressed in thousands (هزار تومان)", () => {
    expect(extractPriceNumber("۴۰۰ تا ۵۵۰ هزار تومان")).toBe(475000);
    expect(extractPriceNumber("۱٬۴۰۰ تا ۱٬۸۰۰ هزار تومان")).toBe(1600000);
    expect(extractPriceNumber("۲۵۰ تا ۳۵۰ هزار تومان")).toBe(300000);
  });

  it("handles million unit and empty input safely", () => {
    expect(extractPriceNumber("۲ میلیون تومان")).toBe(2000000);
    expect(extractPriceNumber("")).toBe(0);
  });
});

describe("URL & handle sanitization", () => {
  it("allows http and https URLs while rejecting unsafe schemes", () => {
    expect(safeExternalHref("https://maps.app.goo.gl/U3Qv1DMGiSSPbGyg8")).toBe(
      "https://maps.app.goo.gl/U3Qv1DMGiSSPbGyg8"
    );
    expect(safeExternalHref("http://example.com/map")).toBe("http://example.com/map");
    expect(safeExternalHref("javascript:alert(1)")).toBeNull();
    expect(safeExternalHref("data:text/html,<script>")).toBeNull();
    expect(safeExternalHref("   ")).toBeNull();
  });

  it("strips leading @, URL prefixes, and unsafe characters from Instagram handles", () => {
    expect(sanitizeInstagramHandle("@muucut.ir")).toBe("muucut.ir");
    expect(sanitizeInstagramHandle("https://instagram.com/muucut.ir/")).toBe("muucut.ir");
    expect(sanitizeInstagramHandle("  @@muu_cut/../../  ")).toBe("muu_cut");
  });

  it("allows internal uploaded gallery image paths and http(s) URLs while rejecting unsafe schemes", () => {
    expect(sanitizeGalleryImageUrl("/api/gallery/image/abc123def456")).toBe(
      "/api/gallery/image/abc123def456"
    );
    expect(sanitizeGalleryImageUrl("https://images.unsplash.com/photo-1")).toBe(
      "https://images.unsplash.com/photo-1"
    );
    expect(sanitizeGalleryImageUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeGalleryImageUrl("data:image/png;base64,AAAA")).toBeNull();
    expect(sanitizeGalleryImageUrl("/api/gallery/image/../secret")).toBeNull();

    expect(extractUploadedGalleryImageId("/api/gallery/image/abc123def456")).toBe("abc123def456");
    expect(extractUploadedGalleryImageId("https://images.unsplash.com/photo-1")).toBeNull();
  });
});

describe("resolveGalleryItems", () => {
  it("upgrades untouched legacy 4-item defaults to all curated gallery photos", () => {
    const legacy = [
      { id: "g1", title: "old1", subtitle: "", imageUrl: DEFAULT_GALLERY[10]!.imageUrl, tag: "" },
      { id: "g2", title: "old2", subtitle: "", imageUrl: DEFAULT_GALLERY[11]!.imageUrl, tag: "" },
    ];
    const resolved = resolveGalleryItems(legacy, undefined);
    expect(resolved.length).toBe(DEFAULT_GALLERY.length);
  });

  it("preserves custom legacy items while merging missing curated defaults without duplicates", () => {
    const legacyWithCustom = [
      { id: "custom-1", title: "My Cut", subtitle: "", imageUrl: "/api/gallery/image/custom1234", tag: "جدید" },
      { id: "g1", title: "Custom Salon", subtitle: "", imageUrl: DEFAULT_GALLERY[10]!.imageUrl, tag: "" },
    ];
    const resolved = resolveGalleryItems(legacyWithCustom, 1);
    expect(resolved[0]?.id).toBe("custom-1");
    expect(resolved.length).toBe(DEFAULT_GALLERY.length + 1);
  });

  it("respects deletions and custom ordering once galleryVersion is current", () => {
    const saved = [DEFAULT_GALLERY[0]!];
    expect(resolveGalleryItems(saved, CURRENT_GALLERY_VERSION)).toEqual(saved);
    expect(resolveGalleryItems([], CURRENT_GALLERY_VERSION)).toEqual([]);
  });
});

describe("getSlotsForService & isSlotPast", () => {
  it("allows sequential :40, :45, :50 slots for non-haircut services", () => {
    const slots1 = getSlotsForService("beard", [], [], "2099-01-01");
    expect(slots1[0]?.time).toBe("۰۹:۴۰");
    expect(slots1[0]?.isBooked).toBe(false);

    const slots2 = getSlotsForService(
      "beard",
      [{ time: "۰۹:۴۰", service: "beard" }],
      [],
      "2099-01-01"
    );
    expect(slots2[0]?.time).toBe("۰۹:۴۵");
    expect(slots2[0]?.isBooked).toBe(false);
  });

  it("limits non-haircut slots to :55 after a VIP haircut booking", () => {
    const slots = getSlotsForService(
      "beard",
      [{ time: "۱۰:۰۰", service: "vip" }],
      [],
      "2099-01-01"
    );
    const tenSlot = slots.find((s) => s.hour === "۱۰");
    expect(tenSlot?.time).toBe("۱۰:۵۵");
    expect(tenSlot?.isBooked).toBe(false);

    const slotsAfterVipFilled = getSlotsForService(
      "beard",
      [
        { time: "۱۰:۰۰", service: "vip" },
        { time: "۱۰:۵۵", service: "beard" },
      ],
      [],
      "2099-01-01"
    );
    const tenSlotFull = slotsAfterVipFilled.find((s) => s.hour === "۱۰");
    expect(tenSlotFull?.isBooked).toBe(true);
  });

  it("marks all hours unavailable when all-day block is present", () => {
    const slots = getSlotsForService(
      "haircut",
      [],
      [{ time: "all-day", note: "تعطیل" }],
      "2099-01-01"
    );
    expect(slots.every((s) => s.isUnavailable && s.isBooked)).toBe(true);
    expect(slots[0]?.unavailableNote).toBe("تعطیل");
  });

  it("enforces the 15-minute grace period for haircut slots and end-of-hour for other services", () => {
    const nowAt1615 = { date: "2026-11-26", hour: 16, minute: 15 };
    const nowAt1616 = { date: "2026-11-26", hour: 16, minute: 16 };
    const nowAt1700 = { date: "2026-11-26", hour: 17, minute: 0 };

    expect(isSlotPast("2026-11-26", "۱۶", true, nowAt1615)).toBe(false);
    expect(isSlotPast("2026-11-26", "۱۶", true, nowAt1616)).toBe(true);

    expect(isSlotPast("2026-11-26", "۱۶", false, nowAt1616)).toBe(false);
    expect(isSlotPast("2026-11-26", "۱۶", false, nowAt1700)).toBe(true);
  });
});

describe("checkBirthdayStatus", () => {
  it("grants a free haircut only on the exact birthday, not during a birthday week", () => {
    // 2026-03-21 is 1405-01-01; 2026-03-24 is 1405-01-04.
    const dayBefore = checkBirthdayStatus("1375-01-04", "2026-03-23");
    expect(dayBefore.isRegistered).toBe(true);
    expect(dayBefore.isBirthdayToday).toBe(false);
    expect(dayBefore.freeHaircutEligible).toBe(false);
    expect(dayBefore.discountEligible).toBe(false);
    expect(dayBefore.discountPercent).toBe(0);

    const birthday = checkBirthdayStatus("1375-01-04", "2026-03-24");
    expect(birthday.isBirthdayToday).toBe(true);
    expect(birthday.freeHaircutEligible).toBe(true);
    expect(birthday.discountEligible).toBe(true);
    expect(birthday.discountPercent).toBe(100);

    const dayAfter = checkBirthdayStatus("1375-01-04", "2026-03-25");
    expect(dayAfter.isBirthdayToday).toBe(false);
    expect(dayAfter.freeHaircutEligible).toBe(false);
  });

  it("does not grant anything for a birthday on another date", () => {
    const status = checkBirthdayStatus("1375-06-15", "2026-11-26");
    expect(status.isRegistered).toBe(true);
    expect(status.isBirthdayToday).toBe(false);
    expect(status.freeHaircutEligible).toBe(false);
    expect(status.discountPercent).toBe(0);
  });
});
