"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getSql } from "@/lib/db";
import {
  SERVICES,
  TIME_SLOTS,
  iranToday,
  getIranDateTime,
  cleanIranPhone,
  toPersianDigits,
  isHaircutService,
  OTHER_SLOT_MINUTES,
  getSlotsForService,
  isSlotPast,
  formatPersianDate,
} from "@/lib/booking";
import {
  adminPasswordMatches,
  clearAdminSession,
  createAdminSession,
  isAdmin,
} from "@/lib/admin";
import { notifyBooking, notifyCancellation } from "@/lib/notify";
import {
  CURRENT_GALLERY_VERSION,
  DEFAULT_GALLERY,
  GALLERY_CATEGORY_LABELS,
  getShopConfig,
  saveShopConfig,
  safeExternalHref,
  sanitizeGalleryImageUrl,
  sanitizeInstagramHandle,
  type ProductItem,
  type EventItem,
  type GalleryItem,
  type GalleryCategory,
} from "@/lib/shop";
import { deleteGalleryImageByUrl } from "@/lib/gallery-images";
import { parseBirthday, checkBirthdayStatus } from "@/lib/birthday";
import { recordAnalyticsEvent } from "@/lib/analytics";
import { addUnavailableRecords, deleteUnavailableRecord } from "@/lib/unavailable";
import {
  getLoyaltyStatus,
  releaseLoyaltyCreditForAppointment,
  resolveBookingLoyalty,
  type LoyaltyStatus,
} from "@/lib/loyalty";
import { dispatchUpcomingReminders, checkRemindersOpportunistically } from "@/lib/reminders";
import { sendDirectPatternSms, getBarberPhones, SMS_SITE_URL } from "@/lib/sms";
import {
  sendBroadcastCampaign,
  interpolateSmsTemplate,
} from "@/lib/sms-broadcast";
import { getSmsTemplateById, resolveTemplateSiteFields } from "@/lib/sms-templates";


export async function bookAppointment(formData: FormData) {
  const service = String(formData.get("service") ?? "");
  const date = String(formData.get("date") ?? "");
  const time = toPersianDigits(String(formData.get("time") ?? "").trim());
  const name = String(formData.get("name") ?? "").trim();
  const phone = cleanIranPhone(String(formData.get("phone") ?? ""));
  const rawBirthday = String(formData.get("birthday") ?? "").trim();
  const birthday = parseBirthday(rawBirthday)?.normalized ?? null;

  const isHaircut = isHaircutService(service);

  const today = iranToday();
  const maxDate = getIranDateTime(new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)).date;

  const valid =
    SERVICES.some((item) => item.id === service) &&
    TIME_SLOTS.some((slot) => slot === time) &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    date >= today &&
    date <= maxDate &&
    name.length >= 2 &&
    name.length <= 80 &&
    /^09\d{9}$/.test(phone);

  if (!valid) {
    redirect("/?error=invalid");
  }

  if (isHaircut && !time.endsWith(":۰۰")) {
    redirect("/?error=invalid");
  }
  if (!isHaircut && !OTHER_SLOT_MINUTES.some((m) => time.endsWith(m))) {
    redirect("/?error=invalid");
  }

  // Reject slots that have already passed
  if (isSlotPast(date, time, isHaircut)) {
    redirect("/?error=slot-passed");
  }

  const sql = getSql();

  // Validate that the requested slot is currently available
  const [existingAppts, unavailableRows] = await Promise.all([
    sql`
      SELECT appointment_time, service
      FROM appointments
      WHERE appointment_date = ${date}
        AND status = 'booked'
    `,
    sql`
      SELECT time, note
      FROM unavailable_times
      WHERE date = ${date}
    `.catch(() => []),
  ]);

  const availableSlots = getSlotsForService(
    service,
    existingAppts.map((r) => ({
      time: String(r.appointment_time),
      service: String(r.service),
    })),
    unavailableRows.map((r) => ({
      time: String(r.time),
      note: r.note ? String(r.note) : null,
    })),
    date
  );

  const slotStatus = availableSlots.find((s) => s.time === time);
  if (!slotStatus || slotStatus.isBooked || slotStatus.isPassed) {
    if (slotStatus?.isPassed) {
      redirect("/?error=slot-passed");
    }
    redirect("/?error=slot-taken");
  }

  // Loyalty / birthday benefit for this specific booking.
  const loyalty = await getLoyaltyStatus(phone);
  const birthdayToday = Boolean(
    birthday && checkBirthdayStatus(birthday, date).isBirthdayToday
  );
  const bookingLoyalty = resolveBookingLoyalty({
    service,
    birthdayToday,
    creditsRemaining: loyalty.creditsRemaining,
  });

  const publicId = randomUUID();

  try {
    await sql`
      INSERT INTO appointments (
        public_id,
        service,
        appointment_date,
        appointment_time,
        customer_name,
        phone,
        customer_birthday,
        loyalty_free,
        loyalty_redeemed
      )
      VALUES (
        ${publicId},
        ${service},
        ${date},
        ${time},
        ${name},
        ${phone},
        ${birthday || null},
        ${bookingLoyalty.free},
        ${bookingLoyalty.redeemLoyaltyCredit}
      )
    `;
  } catch (error) {
    const dbError = error as { code?: string };

    if (dbError.code === "23505") {
      redirect("/?error=slot-taken");
    }

    throw error;
  }

  if (bookingLoyalty.redeemLoyaltyCredit) {
    await sql`
      UPDATE customers
      SET loyalty_redeemed = loyalty_redeemed + 1, updated_at = NOW()
      WHERE phone = ${phone}
    `;
  }

  after(async () => {
    await Promise.allSettled([
      // Upsert customer CRM record
      sql`
        INSERT INTO customers (
          phone,
          name,
          birthday,
          total_visits,
          last_visit_at,
          updated_at
        )
        VALUES (
          ${phone},
          ${name},
          ${birthday || null},
          1,
          NOW(),
          NOW()
        )
        ON CONFLICT (phone) DO UPDATE
        SET
          name = EXCLUDED.name,
          birthday = COALESCE(customers.birthday, EXCLUDED.birthday),
          total_visits = customers.total_visits + 1,
          last_visit_at = NOW(),
          updated_at = NOW()
      `,
      recordAnalyticsEvent({
        eventName: "booking_success",
        eventData: {
          publicId,
          service,
          date,
          time,
          name,
        },
      }),
      notifyBooking({
        publicId,
        service,
        date,
        time,
        name,
        phone,
      }),
      checkRemindersOpportunistically(),
    ]);
  });

  revalidatePath("/admin");
  redirect(`/success?id=${publicId}`);
}

/** Loyalty status for the booking flow (informational; the server enforces the benefit). */
export async function getCustomerLoyalty(
  rawPhone: string
): Promise<LoyaltyStatus | null> {
  const phone = cleanIranPhone(rawPhone);
  if (!/^09\d{9}$/.test(phone)) return null;
  return getLoyaltyStatus(phone);
}

export async function loginAdmin(formData: FormData) {
  const password = String(formData.get("password") ?? "");

  if (!adminPasswordMatches(password)) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    redirect("/admin?error=login");
  }

  await createAdminSession();
  redirect("/admin");
}

export async function logoutAdmin() {
  await clearAdminSession();
  redirect("/admin");
}

export async function cancelAppointment(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const id = Number(formData.get("id"));

  if (!Number.isInteger(id)) {
    return;
  }

  const sql = getSql();
  const rows = await sql`
    UPDATE appointments
    SET status = 'cancelled'
    WHERE id = ${id}
      AND status = 'booked'
    RETURNING phone, loyalty_free, loyalty_redeemed
  `;

  if (rows && rows.length > 0) {
    const cancelledPhone = String(rows[0].phone);
    const releasesLoyaltyCredit = Boolean(rows[0].loyalty_redeemed);
    after(async () => {
      await Promise.allSettled([
        sql`
          UPDATE customers
          SET total_visits = GREATEST(0, total_visits - 1), updated_at = NOW()
          WHERE phone = ${cancelledPhone}
        `,
        releaseLoyaltyCreditForAppointment(
          releasesLoyaltyCredit,
          cancelledPhone
        ),
        recordAnalyticsEvent({
          eventName: "booking_cancelled",
          eventData: { id, cancelledBy: "admin" },
        }),
      ]);
    });
  }

  revalidatePath("/admin");
}

const PUBLIC_ID_PATTERN =
  /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

/** Customer cancels their own booking via their private success-page link. */
export async function cancelMyBooking(formData: FormData) {
  const publicId = String(formData.get("publicId") ?? "");

  if (!PUBLIC_ID_PATTERN.test(publicId)) {
    redirect("/");
  }

  const sql = getSql();
  const rows = await sql`
    UPDATE appointments
    SET status = 'cancelled'
    WHERE public_id = ${publicId}
      AND status = 'booked'
    RETURNING service, appointment_date::text AS appointment_date, appointment_time, customer_name, phone, loyalty_free, loyalty_redeemed
  `;

  if (rows && rows.length > 0) {
    const appt = rows[0];
    const cancelledPhone = String(appt.phone);
    const releasesLoyaltyCredit = Boolean(appt.loyalty_redeemed);
    after(async () => {
      await Promise.allSettled([
        sql`
          UPDATE customers
          SET total_visits = GREATEST(0, total_visits - 1), updated_at = NOW()
          WHERE phone = ${cancelledPhone}
        `,
        releaseLoyaltyCreditForAppointment(
          releasesLoyaltyCredit,
          cancelledPhone
        ),
        recordAnalyticsEvent({
          eventName: "booking_cancelled",
          eventData: { publicId, cancelledBy: "customer" },
        }),
        notifyCancellation({
          service: String(appt.service),
          date: String(appt.appointment_date),
          time: String(appt.appointment_time),
          name: String(appt.customer_name),
          phone: cancelledPhone,
        }),
      ]);
    });
  }

  revalidatePath("/admin");
  redirect(`/success?id=${publicId}&cancelled=1`);
}

/** Admin: Update General Shop & Content settings */
export async function updateShopSettings(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const instagram = sanitizeInstagramHandle(String(formData.get("instagram") ?? ""));
  const address = String(formData.get("address") ?? "").trim();
  const rawMapUrl = String(formData.get("mapUrl") ?? "").trim();
  const mapUrl = rawMapUrl ? safeExternalHref(rawMapUrl) ?? "" : "";
  const birthdayPromoText = String(formData.get("birthdayPromoText") ?? "").trim();

  await saveShopConfig({
    ...(name && { name }),
    ...(phone && { phone }),
    instagram,
    address,
    mapUrl,
    ...(birthdayPromoText && { birthdayPromoText }),
  });

  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/admin");
  redirect("/admin?tab=content&saved=1");
}

/** Admin: Add or edit a product */
export async function saveProduct(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const id = String(formData.get("id") ?? randomUUID().slice(0, 8));
  const title = String(formData.get("title") ?? "").trim();
  const price = String(formData.get("price") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const tag = String(formData.get("tag") ?? "").trim();

  if (!title || !price) {
    redirect("/admin?tab=content&error=missing-fields");
  }

  const current = await getShopConfig();
  const existingIdx = current.products.findIndex((p) => p.id === id);
  const updatedItem: ProductItem = { id, title, price, description, tag };

  const newProducts = [...current.products];
  if (existingIdx >= 0) {
    newProducts[existingIdx] = updatedItem;
  } else {
    newProducts.push(updatedItem);
  }

  await saveShopConfig({ products: newProducts });
  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/admin");
  redirect("/admin?tab=content&saved=1");
}

/** Admin: Delete product */
export async function deleteProduct(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const id = String(formData.get("id") ?? "");
  const current = await getShopConfig();
  const filtered = current.products.filter((p) => p.id !== id);

  await saveShopConfig({ products: filtered });
  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/admin");
  redirect("/admin?tab=content&saved=1");
}

/** Admin: Add or edit an event */
export async function saveEvent(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const id = String(formData.get("id") ?? randomUUID().slice(0, 8));
  const title = String(formData.get("title") ?? "").trim();
  const date = String(formData.get("date") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const tag = String(formData.get("tag") ?? "").trim();

  if (!title || !date) {
    redirect("/admin?tab=content&error=missing-fields");
  }

  const current = await getShopConfig();
  const existingIdx = current.events.findIndex((e) => e.id === id);
  const updatedItem: EventItem = { id, title, date, description, tag };

  const newEvents = [...current.events];
  if (existingIdx >= 0) {
    newEvents[existingIdx] = updatedItem;
  } else {
    newEvents.push(updatedItem);
  }

  await saveShopConfig({ events: newEvents });
  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/admin");
  redirect("/admin?tab=content&saved=1");
}

/** Admin: Delete event */
export async function deleteEvent(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const id = String(formData.get("id") ?? "");
  const current = await getShopConfig();
  const filtered = current.events.filter((e) => e.id !== id);

  await saveShopConfig({ events: filtered });
  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/admin");
  redirect("/admin?tab=content&saved=1");
}

/** Admin: Add or edit a photo gallery item */
export async function saveGalleryItem(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const rawId = String(formData.get("id") ?? "").trim();
  const id = rawId || randomUUID().slice(0, 8);
  const title = String(formData.get("title") ?? "").trim();
  const subtitle = String(formData.get("subtitle") ?? "").trim();
  const tag = String(formData.get("tag") ?? "").trim();
  const rawCategory = String(formData.get("category") ?? "salon").trim();
  const category: GalleryCategory =
    rawCategory in GALLERY_CATEGORY_LABELS ? (rawCategory as GalleryCategory) : "salon";
  const categoryLabel = String(formData.get("categoryLabel") ?? "").trim();
  const rawBookingService = String(formData.get("bookingService") ?? "").trim();
  const hidden = formData.get("hidden") === "on" || formData.get("hidden") === "true";
  const imageUrl = sanitizeGalleryImageUrl(String(formData.get("imageUrl") ?? ""));

  if (!title) {
    redirect("/admin?tab=gallery&error=missing-fields");
  }
  if (!imageUrl) {
    redirect("/admin?tab=gallery&error=invalid-image");
  }

  const current = await getShopConfig();
  const validServiceIds = new Set(current.services.map((s) => s.id));
  const bookingService =
    rawBookingService === "none" || validServiceIds.has(rawBookingService)
      ? rawBookingService
      : undefined;

  const existingIdx = current.gallery.findIndex((g) => g.id === id);
  const previousImageUrl = existingIdx >= 0 ? current.gallery[existingIdx]?.imageUrl : null;
  const updatedItem: GalleryItem = {
    id,
    title,
    subtitle,
    imageUrl,
    tag,
    category,
    ...(categoryLabel && { categoryLabel }),
    ...(bookingService && { bookingService }),
    ...(hidden && { hidden: true }),
  };

  const newGallery = [...current.gallery];
  if (existingIdx >= 0) {
    newGallery[existingIdx] = updatedItem;
  } else {
    newGallery.unshift(updatedItem);
  }

  await saveShopConfig({ gallery: newGallery, galleryVersion: CURRENT_GALLERY_VERSION });

  if (
    previousImageUrl &&
    previousImageUrl !== imageUrl &&
    !newGallery.some((g) => g.imageUrl === previousImageUrl)
  ) {
    await deleteGalleryImageByUrl(previousImageUrl);
  }

  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/admin");
  redirect("/admin?tab=gallery&saved=1");
}

/** Admin: Toggle visibility of a gallery photo */
export async function toggleGalleryItemVisibility(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const id = String(formData.get("id") ?? "").trim();
  const current = await getShopConfig();
  const newGallery = current.gallery.map((g) =>
    g.id === id ? { ...g, hidden: !g.hidden } : g
  );

  await saveShopConfig({ gallery: newGallery, galleryVersion: CURRENT_GALLERY_VERSION });
  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/admin");
  redirect("/admin?tab=gallery&saved=1");
}

/** Admin: Reorder gallery photos */
export async function moveGalleryItem(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const id = String(formData.get("id") ?? "").trim();
  const direction = String(formData.get("direction") ?? "").trim();
  const current = await getShopConfig();
  const idx = current.gallery.findIndex((g) => g.id === id);

  if (idx >= 0) {
    const targetIdx = direction === "up" ? idx - 1 : direction === "down" ? idx + 1 : -1;
    if (targetIdx >= 0 && targetIdx < current.gallery.length) {
      const reordered = [...current.gallery];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(targetIdx, 0, moved);
      await saveShopConfig({ gallery: reordered, galleryVersion: CURRENT_GALLERY_VERSION });
    }
  }

  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/admin");
  redirect("/admin?tab=gallery&saved=1");
}

/** Admin: Restore any missing curated default photos */
export async function restoreDefaultGallery() {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const current = await getShopConfig();
  const existingIds = new Set(current.gallery.map((g) => g.id));
  const merged = [...current.gallery];
  for (const def of DEFAULT_GALLERY) {
    if (!existingIds.has(def.id)) {
      merged.push(def);
    }
  }

  await saveShopConfig({ gallery: merged, galleryVersion: CURRENT_GALLERY_VERSION });
  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/admin");
  redirect("/admin?tab=gallery&saved=1");
}

/** Admin: Delete a photo gallery item */
export async function deleteGalleryItem(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const id = String(formData.get("id") ?? "").trim();
  const current = await getShopConfig();
  const removed = current.gallery.find((g) => g.id === id);
  const filtered = current.gallery.filter((g) => g.id !== id);

  await saveShopConfig({ gallery: filtered, galleryVersion: CURRENT_GALLERY_VERSION });

  if (removed?.imageUrl && !filtered.some((g) => g.imageUrl === removed.imageUrl)) {
    await deleteGalleryImageByUrl(removed.imageUrl);
  }

  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/admin");
  redirect("/admin?tab=gallery&saved=1");
}

/** Register or update customer from onboarding modal */
export async function registerCustomer(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const phone = cleanIranPhone(String(formData.get("phone") ?? ""));
  const rawBirthday = String(formData.get("birthday") ?? "").trim();
  const birthday = parseBirthday(rawBirthday)?.normalized ?? null;

  if (!/^09\d{9}$/.test(phone) || name.length < 2 || name.length > 80) {
    return { success: false, error: "نام یا شماره همراه معتبر نیست." };
  }

  try {
    const sql = getSql();
    await sql`
      INSERT INTO customers (
        phone,
        name,
        birthday,
        total_visits,
        last_visit_at,
        updated_at
      )
      VALUES (
        ${phone},
        ${name},
        ${birthday || null},
        0,
        NOW(),
        NOW()
      )
      ON CONFLICT (phone) DO UPDATE
      SET
        name = EXCLUDED.name,
        birthday = COALESCE(customers.birthday, EXCLUDED.birthday),
        updated_at = NOW()
    `;

    revalidatePath("/admin");
    return { success: true };
  } catch (error) {
    console.error("[registerCustomer] Error:", error);
    return { success: false, error: "ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید." };
  }
}

/** Admin: Update notes for a customer */
export async function updateCustomerNote(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const phone = String(formData.get("phone") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  if (!phone) {
    redirect("/admin?tab=customers");
  }

  const sql = getSql();
  await sql`
    UPDATE customers
    SET notes = ${notes}, updated_at = NOW()
    WHERE phone = ${phone}
  `;

  revalidatePath("/admin");
  redirect("/admin?tab=customers&saved=1");
}

/** Admin: Add unavailable times (blocked hours or all-day) with optional customer note */
export async function addUnavailableTimes(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const date = String(formData.get("date") ?? "").trim();
  const allDay = formData.get("allDay") === "true" || formData.get("allDay") === "1" || formData.get("allDay") === "on";
  const rawTimes = formData.getAll("times").map(String);
  const singleTime = String(formData.get("time") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    redirect("/admin?tab=schedule&error=invalid-date");
  }

  const timesToBlock: string[] = [];
  if (allDay) {
    timesToBlock.push("all-day");
  } else {
    for (const t of rawTimes) {
      if (t.trim()) timesToBlock.push(t.trim());
    }
    if (singleTime && !timesToBlock.includes(singleTime)) {
      timesToBlock.push(singleTime);
    }
  }

  if (timesToBlock.length === 0) {
    redirect("/admin?tab=schedule&error=no-time");
  }

  await addUnavailableRecords(date, timesToBlock, note);

  revalidatePath("/admin");
  revalidatePath("/");
  redirect("/admin?tab=schedule&saved=1");
}

/** Admin: Delete an unavailable time record */
export async function deleteUnavailableTime(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const id = Number(formData.get("id"));
  if (Number.isInteger(id) && id > 0) {
    await deleteUnavailableRecord(id);
  }

  revalidatePath("/admin");
  revalidatePath("/");
  redirect("/admin?tab=schedule&saved=1");
}

export interface CustomerPortalAppointment {
  id: number;
  public_id: string;
  service: string;
  appointment_date: string;
  appointment_time: string;
  customer_name: string;
  phone: string;
  status: "booked" | "cancelled";
  customer_birthday: string | null;
  loyalty_free: boolean;
  loyalty_redeemed: boolean;
  created_at: string;
}

export interface CustomerPortalData {
  customer: {
    name: string;
    phone: string;
    birthday: string | null;
    total_visits: number;
  } | null;
  appointments: CustomerPortalAppointment[];
  loyalty: LoyaltyStatus | null;
}

/** Get customer appointments and profile details for the portal */
export async function getCustomerPortalData(rawPhone: string): Promise<CustomerPortalData> {
  const phone = cleanIranPhone(rawPhone);
  if (!/^09\d{9}$/.test(phone)) {
    return { customer: null, appointments: [], loyalty: null };
  }

  const loyalty = await getLoyaltyStatus(phone);
  const sql = getSql();
  const [customerRows, appointmentRows] = await Promise.all([
    sql`
      SELECT name, phone, birthday, total_visits
      FROM customers
      WHERE phone = ${phone}
      LIMIT 1
    `,
    sql`
      SELECT
        id,
        public_id,
        service,
        appointment_date::text,
        appointment_time,
        customer_name,
        phone,
        status,
        customer_birthday,
        loyalty_free,
        loyalty_redeemed,
        created_at::text
      FROM appointments
      WHERE phone = ${phone}
      ORDER BY appointment_date DESC, appointment_time DESC
    `,
  ]);

  const customer = customerRows[0]
    ? {
        name: String(customerRows[0].name || ""),
        phone: String(customerRows[0].phone || phone),
        birthday: customerRows[0].birthday ? String(customerRows[0].birthday) : null,
        total_visits: Number(customerRows[0].total_visits || 0),
      }
    : null;

  const appointments: CustomerPortalAppointment[] = (appointmentRows || []).map((row) => ({
    id: Number(row.id),
    public_id: String(row.public_id),
    service: String(row.service),
    appointment_date: String(row.appointment_date),
    appointment_time: String(row.appointment_time),
    customer_name: String(row.customer_name),
    phone: String(row.phone),
    status: row.status === "cancelled" ? "cancelled" : "booked",
    customer_birthday: row.customer_birthday ? String(row.customer_birthday) : null,
    loyalty_free: Boolean(row.loyalty_free),
    loyalty_redeemed: Boolean(row.loyalty_redeemed),
    created_at: String(row.created_at),
  }));

  return { customer, appointments, loyalty };
}

/** Zero-friction appointment cancellation by customer */
export async function cancelCustomerAppointment(publicId: string, rawPhone: string) {
  const phone = cleanIranPhone(rawPhone);
  if (!PUBLIC_ID_PATTERN.test(publicId) || !/^09\d{9}$/.test(phone)) {
    return { success: false, error: "شناسه نوبت یا شماره همراه معتبر نیست." };
  }

  const sql = getSql();

  // Find the appointment first to verify phone match and gather details for alert
  const rows = await sql`
    SELECT id, service, appointment_date::text, appointment_time, customer_name, phone, loyalty_free, loyalty_redeemed
    FROM appointments
    WHERE public_id = ${publicId}
      AND phone = ${phone}
      AND status = 'booked'
    LIMIT 1
  `;

  if (!rows || rows.length === 0) {
    return {
      success: false,
      error: "نوبت پیدا نشد یا قبلاً لغو شده است.",
    };
  }

  const appt = rows[0];
  const releasesLoyaltyCredit = Boolean(appt.loyalty_redeemed);

  // Cancel in Neon DB
  const updatedRows = await sql`
    UPDATE appointments
    SET status = 'cancelled'
    WHERE id = ${appt.id}
      AND status = 'booked'
    RETURNING id
  `;

  revalidatePath("/admin");
  revalidatePath("/my");

  // Alert the barber via SMS & update loyalty counter in background
  if (updatedRows && updatedRows.length > 0) {
    after(async () => {
      await Promise.allSettled([
        sql`
          UPDATE customers
          SET total_visits = GREATEST(0, total_visits - 1), updated_at = NOW()
          WHERE phone = ${String(appt.phone)}
        `,
        releaseLoyaltyCreditForAppointment(
          releasesLoyaltyCredit,
          String(appt.phone)
        ),
        recordAnalyticsEvent({
          eventName: "booking_cancelled",
          eventData: { publicId, cancelledBy: "customer" },
        }),
        notifyCancellation({
          service: String(appt.service),
          date: String(appt.appointment_date),
          time: String(appt.appointment_time),
          name: String(appt.customer_name),
          phone: String(appt.phone),
        }),
      ]);
    });
  }

  return { success: true };
}

/** Update customer name (birthday remains immutable) */
export async function updateCustomerName(rawPhone: string, newName: string) {
  const phone = cleanIranPhone(rawPhone);
  const name = newName.trim();
  if (!/^09\d{9}$/.test(phone) || name.length < 2 || name.length > 80) {
    return { success: false, error: "نام باید بین ۲ تا ۸۰ نویسه باشد." };
  }

  try {
    const sql = getSql();
    await sql`
      UPDATE customers
      SET name = ${name}, updated_at = NOW()
      WHERE phone = ${phone}
    `;

    await sql`
      UPDATE appointments
      SET customer_name = ${name}
      WHERE phone = ${phone}
    `;

    revalidatePath("/admin");
    revalidatePath("/my");
    return { success: true };
  } catch (error) {
    console.error("[updateCustomerName] Error:", error);
    return { success: false, error: "به‌روزرسانی نام انجام نشد. لطفاً دوباره تلاش کنید." };
  }
}

/** Add a birthday to a customer profile that does not have one yet. */
export async function addCustomerBirthday(rawPhone: string, rawBirthday: string) {
  const phone = cleanIranPhone(rawPhone);
  const birthday = parseBirthday(rawBirthday)?.normalized ?? null;
  if (!/^09\d{9}$/.test(phone) || !birthday) {
    return { success: false, error: "تاریخ تولد یا شماره همراه معتبر نیست." };
  }

  try {
    const sql = getSql();
    const rows = await sql`
      UPDATE customers
      SET birthday = ${birthday}, updated_at = NOW()
      WHERE phone = ${phone} AND birthday IS NULL
      RETURNING phone
    `;

    if (rows.length === 0) {
      return { success: false, error: "تاریخ تولد ثبت نشد؛ ممکن است قبلاً ثبت شده باشد." };
    }

    await sql`
      UPDATE appointments
      SET customer_birthday = ${birthday}
      WHERE phone = ${phone} AND customer_birthday IS NULL
    `;
    revalidatePath("/admin");
    revalidatePath("/my");
    return { success: true, birthday };
  } catch (error) {
    console.error("[addCustomerBirthday] Error:", error);
    return { success: false, error: "ثبت تاریخ تولد انجام نشد. لطفاً دوباره تلاش کنید." };
  }
}

/** Admin: Trigger appointment reminders check immediately */
export async function triggerManualReminders() {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const result = await dispatchUpcomingReminders();
  revalidatePath("/admin");
  redirect(`/admin?tab=appointments&reminded=${result.sentCount}`);
}

/** Admin: Send Broadcast SMS to filtered customers (strictly via Kavenegar-approved patterns) */
export async function sendAdminBroadcastSms(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const templateId = String(formData.get("templateId") ?? "").trim();
  const filterName = String(formData.get("filterName") ?? "فیلتر سفارشی").trim();
  const recipientsRaw = String(formData.get("recipients") ?? "[]");

  const tmpl = getSmsTemplateById(templateId);
  if (!tmpl) {
    redirect("/admin?tab=sms&error=invalid-template");
  }

  let parsedRecipients: unknown;
  try {
    parsedRecipients = JSON.parse(recipientsRaw);
  } catch {
    redirect("/admin?tab=sms&error=invalid-recipients");
  }

  if (!Array.isArray(parsedRecipients)) {
    redirect("/admin?tab=sms&error=invalid-recipients");
  }

  const requestedPhones = new Set(
    parsedRecipients
      .filter(
        (item): item is { phone: string } =>
          Boolean(item && typeof item === "object" && typeof (item as { phone?: unknown }).phone === "string")
      )
      .map((item) => cleanIranPhone(item.phone))
      .filter((phone) => /^09\d{9}$/.test(phone))
  );

  if (requestedPhones.size === 0) {
    redirect("/admin?tab=sms&error=no-recipients");
  }

  const sql = getSql();
  const [customerRows, shop] = await Promise.all([
    sql`SELECT phone, name FROM customers` as unknown as Promise<Array<{ phone: string; name: string }>>,
    getShopConfig(),
  ]);

  const recipients = customerRows
    .filter((row) => requestedPhones.has(cleanIranPhone(String(row.phone))))
    .map((row) => ({
      phone: cleanIranPhone(String(row.phone)),
      name: String(row.name || "").trim(),
    }));

  if (recipients.length === 0) {
    redirect("/admin?tab=sms&error=no-recipients");
  }

  const resolved = resolveTemplateSiteFields(tmpl, { shop });
  const patternConfig = {
    templateName: tmpl.defaultPatternName,
    ...resolved.tokensWithSiteFields,
  };

  const logMessage = `[الگوی تأییدشده: ${tmpl.defaultPatternName}] ${resolved.bodyWithSiteFields}`;

  const result = await sendBroadcastCampaign({
    recipients,
    template: logMessage,
    bodyTemplate: resolved.bodyWithSiteFields,
    filterName: `${tmpl.title} • ${filterName}`,
    shopName: shop.name,
    shopUrl: SMS_SITE_URL,
    patternConfig,
  });

  revalidatePath("/admin");
  redirect(`/admin?tab=sms&sent=${result.sent}&failed=${result.failed}`);
}

/** Admin: Send quick test SMS to barber's phone (strictly via Kavenegar-approved patterns) */
export async function sendAdminTestSms(formData: FormData) {
  if (!(await isAdmin())) {
    redirect("/admin");
  }

  const templateId = String(formData.get("templateId") ?? "").trim();
  const rawTargetPhone = String(formData.get("phone") ?? "").trim();
  const defaultBarberPhone = getBarberPhones()[0] || "09376802989";
  const targetPhone = cleanIranPhone(rawTargetPhone || defaultBarberPhone);

  const tmpl = getSmsTemplateById(templateId);
  if (!tmpl) {
    redirect("/admin?tab=sms&error=invalid-template");
  }

  if (!/^09\d{9}$/.test(targetPhone)) {
    redirect(
      `/admin?tab=sms&test_error=${encodeURIComponent("شماره آزمایشی معتبر نیست؛ باید با ۰۹ شروع شود و ۱۱ رقم داشته باشد.")}`
    );
  }

  const shop = await getShopConfig();
  const resolved = resolveTemplateSiteFields(tmpl, { shop });

  const opts = {
    shopName: shop.name,
    persianDate: formatPersianDate(iranToday()),
    shopUrl: SMS_SITE_URL,
  };
  const testRecipient = { phone: targetPhone, name: "مدیر سالن" };
  const t = resolved.tokensWithSiteFields;

  const res = await sendDirectPatternSms(targetPhone, tmpl.defaultPatternName, {
    token: interpolateSmsTemplate(t.token, testRecipient, opts),
    ...(t.token2 && { token2: interpolateSmsTemplate(t.token2, testRecipient, opts) }),
    ...(t.token3 && { token3: interpolateSmsTemplate(t.token3, testRecipient, opts) }),
    ...(t.token10 && { token10: interpolateSmsTemplate(t.token10, testRecipient, opts) }),
    ...(t.token20 && { token20: interpolateSmsTemplate(t.token20, testRecipient, opts) }),
  });

  revalidatePath("/admin");
  if (res.ok) {
    redirect(`/admin?tab=sms&test_sent=1&target=${encodeURIComponent(targetPhone)}`);
  } else {
    redirect(`/admin?tab=sms&test_error=${encodeURIComponent(res.error || "خطای ارسال")}`);
  }
}

export interface AdminAppointmentResult {
  ok: boolean;
  error?: string;
  publicId?: string;
}

/** Admin: Create a custom phone or walk-in reservation from the barber desk */
export async function createAdminAppointment(formData: FormData): Promise<AdminAppointmentResult> {
  if (!(await isAdmin())) {
    return { ok: false, error: "نشست مدیریت پایان یافته است. لطفاً دوباره وارد شوید." };
  }

  const service = String(formData.get("service") ?? "").trim();
  const date = String(formData.get("date") ?? "").trim();
  const time = toPersianDigits(String(formData.get("time") ?? "").trim());
  const name = String(formData.get("name") ?? "").trim();
  const phone = cleanIranPhone(String(formData.get("phone") ?? ""));
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 300);
  const sendSms = formData.get("sendSms") === "true";

  if (!SERVICES.some((item) => item.id === service)) {
    return { ok: false, error: "لطفاً نوع خدمت را انتخاب کنید." };
  }

  const isHaircut = isHaircutService(service);
  if (!TIME_SLOTS.some((slot) => slot === time)) {
    return { ok: false, error: "ساعت انتخاب‌شده معتبر نیست." };
  }
  if (isHaircut && !time.endsWith(":۰۰")) {
    return { ok: false, error: "برای اصلاح مو، فقط ساعت‌های کامل قابل انتخاب‌اند." };
  }
  if (!isHaircut && !OTHER_SLOT_MINUTES.some((m) => time.endsWith(m))) {
    return { ok: false, error: "ساعت انتخاب‌شده برای این خدمت معتبر نیست." };
  }

  const today = iranToday();
  const maxDate = getIranDateTime(new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)).date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today || date > maxDate) {
    return { ok: false, error: "تاریخ باید از امروز تا ۹۰ روز آینده باشد." };
  }

  if (name.length < 2 || name.length > 80) {
    return { ok: false, error: "نام مشتری باید بین ۲ تا ۸۰ نویسه باشد." };
  }

  if (!/^09\d{9}$/.test(phone)) {
    return { ok: false, error: "شماره موبایل معتبر نیست (مثال: 09123456789)." };
  }

  const sql = getSql();

  const [existingAppts, unavailableRows] = await Promise.all([
    sql`
      SELECT appointment_time, service
      FROM appointments
      WHERE appointment_date = ${date}
        AND status = 'booked'
    `,
    sql`
      SELECT time, note
      FROM unavailable_times
      WHERE date = ${date}
    `.catch(() => []),
  ]);

  const availableSlots = getSlotsForService(
    service,
    existingAppts.map((r) => ({
      time: String(r.appointment_time),
      service: String(r.service),
    })),
    unavailableRows.map((r) => ({
      time: String(r.time),
      note: r.note ? String(r.note) : null,
    })),
    date
  );

  const slotStatus = availableSlots.find((s) => s.time === time);
  if (!slotStatus || slotStatus.isBooked) {
    if (slotStatus?.isUnavailable) {
      return { ok: false, error: "این ساعت در لیست زمان‌های عدم حضور مسدود شده است." };
    }
    return { ok: false, error: "این ساعت قبلاً رزرو شده یا ظرفیت آن تکمیل است." };
  }

  // Birthday / loyalty benefit for walk-in and admin bookings too.
  const [customerRow] = (await sql`
    SELECT birthday
    FROM customers
    WHERE phone = ${phone}
    LIMIT 1
  `) as Array<{ birthday: string | null }>;
  const birthdayToday = Boolean(
    customerRow?.birthday &&
      checkBirthdayStatus(String(customerRow.birthday), date).isBirthdayToday
  );
  const loyalty = await getLoyaltyStatus(phone);
  const bookingLoyalty = resolveBookingLoyalty({
    service,
    birthdayToday,
    creditsRemaining: loyalty.creditsRemaining,
  });

  const publicId = randomUUID();

  try {
    await sql`
      INSERT INTO appointments (
        public_id,
        service,
        appointment_date,
        appointment_time,
        customer_name,
        phone,
        customer_birthday,
        loyalty_free,
        loyalty_redeemed
      )
      VALUES (
        ${publicId},
        ${service},
        ${date},
        ${time},
        ${name},
        ${phone},
        ${customerRow?.birthday ? String(customerRow.birthday) : null},
        ${bookingLoyalty.free},
        ${bookingLoyalty.redeemLoyaltyCredit}
      )
    `;
  } catch (error) {
    const dbError = error as { code?: string };
    if (dbError.code === "23505") {
      return { ok: false, error: "این ساعت هم‌اکنون توسط مشتری دیگری رزرو شد." };
    }
    console.error("[createAdminAppointment] Insert error:", error);
    return { ok: false, error: "ثبت نوبت انجام نشد. لطفاً دوباره تلاش کنید." };
  }

  if (bookingLoyalty.redeemLoyaltyCredit) {
    await sql`
      UPDATE customers
      SET loyalty_redeemed = loyalty_redeemed + 1, updated_at = NOW()
      WHERE phone = ${phone}
    `;
  }

  after(async () => {
    await Promise.allSettled([
      sql`
        INSERT INTO customers (
          phone,
          name,
          notes,
          total_visits,
          last_visit_at,
          updated_at
        )
        VALUES (
          ${phone},
          ${name},
          ${notes || null},
          1,
          NOW(),
          NOW()
        )
        ON CONFLICT (phone) DO UPDATE
        SET
          name = EXCLUDED.name,
          notes = COALESCE(NULLIF(${notes}, ''), customers.notes),
          total_visits = customers.total_visits + 1,
          last_visit_at = NOW(),
          updated_at = NOW()
      `,
      recordAnalyticsEvent({
        eventName: "booking_success",
        eventData: {
          publicId,
          service,
          date,
          time,
          name,
          source: "admin_desk",
        },
      }),
      ...(sendSms
        ? [
            notifyBooking({
              publicId,
              service,
              date,
              time,
              name,
              phone,
              notifyBarber: false,
            }),
          ]
        : []),
    ]);
  });

  revalidatePath("/admin");
  revalidatePath("/");
  return { ok: true, publicId };
}



