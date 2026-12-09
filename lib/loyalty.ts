import { getSql } from "@/lib/db";
import {
  cleanIranPhone,
  getAppointmentTimestampMs,
  isHaircutService,
} from "@/lib/booking";

export const HAIRCUT_LOYALTY_INTERVAL = 5;

export type LoyaltyTier = "new" | "member" | "vip" | "elite";

export interface LoyaltyStatus {
  /** Paid haircuts already completed (past appointments, excluding free ones). */
  completedHaircuts: number;
  /** Total free haircuts earned at 5 completed haircuts each. */
  freeHaircutsEarned: number;
  /** Free haircuts already redeemed on a booked appointment. */
  freeHaircutsRedeemed: number;
  /** Free haircuts the customer can use on their next haircut booking. */
  creditsRemaining: number;
  /** Paid haircuts still needed before the next free one (0 when a credit is available). */
  haircutsUntilFree: number;
  tier: LoyaltyTier;
  hasFreeHaircut: boolean;
}

export interface BookingLoyaltyDecision {
  free: boolean;
  redeemLoyaltyCredit: boolean;
}

export function calculateLoyalty(input: {
  completedHaircuts: number;
  freeHaircutsRedeemed: number;
}): LoyaltyStatus {
  const completedHaircuts = Math.max(0, Math.floor(input.completedHaircuts));
  const freeHaircutsRedeemed = Math.max(0, Math.floor(input.freeHaircutsRedeemed));
  const freeHaircutsEarned = Math.floor(
    completedHaircuts / HAIRCUT_LOYALTY_INTERVAL
  );
  const creditsRemaining = Math.max(0, freeHaircutsEarned - freeHaircutsRedeemed);
  const remainder = completedHaircuts % HAIRCUT_LOYALTY_INTERVAL;

  return {
    completedHaircuts,
    freeHaircutsEarned,
    freeHaircutsRedeemed,
    creditsRemaining,
    haircutsUntilFree:
      creditsRemaining > 0 ? 0 : HAIRCUT_LOYALTY_INTERVAL - remainder,
    tier:
      completedHaircuts >= 15
        ? "elite"
        : completedHaircuts >= 10
          ? "vip"
          : completedHaircuts >= 5
            ? "member"
            : "new",
    hasFreeHaircut: creditsRemaining > 0,
  };
}

/**
 * Decides whether a new haircut booking should be free.
 * - Birthday: the exact-day free haircut wins and does not consume a loyalty credit.
 * - Loyalty: one free haircut per 5 completed paid haircuts.
 * - Non-haircut services never qualify.
 */
export function resolveBookingLoyalty(input: {
  service: string;
  birthdayToday: boolean;
  creditsRemaining: number;
}): BookingLoyaltyDecision {
  if (!isHaircutService(input.service)) {
    return { free: false, redeemLoyaltyCredit: false };
  }
  if (input.birthdayToday) {
    return { free: true, redeemLoyaltyCredit: false };
  }
  if (input.creditsRemaining > 0) {
    return { free: true, redeemLoyaltyCredit: true };
  }
  return { free: false, redeemLoyaltyCredit: false };
}

let loyaltyInfraEnsured = false;

/**
 * Ensures loyalty columns exist. Safe, idempotent, and cheap after the first call.
 */
export async function ensureLoyaltyInfrastructure(): Promise<void> {
  if (loyaltyInfraEnsured) return;

  const sql = getSql();
  try {
    await sql`
      ALTER TABLE customers
      ADD COLUMN IF NOT EXISTS loyalty_redeemed INTEGER NOT NULL DEFAULT 0
    `;
    await sql`
      ALTER TABLE appointments
      ADD COLUMN IF NOT EXISTS loyalty_free BOOLEAN NOT NULL DEFAULT false
    `;
    await sql`
      ALTER TABLE appointments
      ADD COLUMN IF NOT EXISTS loyalty_redeemed BOOLEAN NOT NULL DEFAULT false
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_appointments_loyalty_free
      ON appointments (phone)
      WHERE loyalty_free = true
    `;
    loyaltyInfraEnsured = true;
  } catch (error) {
    console.error("[Loyalty] Infrastructure setup warning:", error);
  }
}

/**
 * Returns the customer's loyalty position based on completed haircut visits.
 * Only past, booked haircuts count; future bookings and cancelled appointments do not.
 * Free-haircut appointments are excluded so free cuts do not fund the next free cut.
 */
export async function getLoyaltyStatus(
  phone: string,
  now: Date = new Date()
): Promise<LoyaltyStatus> {
  const normalizedPhone = cleanIranPhone(phone);
  await ensureLoyaltyInfrastructure();

  const sql = getSql();
  const [customer] = (await sql`
    SELECT loyalty_redeemed
    FROM customers
    WHERE phone = ${normalizedPhone}
    LIMIT 1
  `) as Array<{ loyalty_redeemed?: number | string }>;

  const rows = (await sql`
    SELECT
      appointment_date::text AS appointment_date,
      appointment_time,
      loyalty_free
    FROM appointments
    WHERE phone = ${normalizedPhone}
      AND status = 'booked'
  `) as Array<{
    appointment_date: string;
    appointment_time: string;
    loyalty_free: boolean;
  }>;

  const nowMs = now.getTime();
  let completedHaircuts = 0;

  for (const row of rows) {
    if (row.loyalty_free) continue;
    const appointmentMs = getAppointmentTimestampMs(
      row.appointment_date,
      row.appointment_time
    );
    if (appointmentMs < nowMs) {
      completedHaircuts += 1;
    }
  }

  return calculateLoyalty({
    completedHaircuts,
    freeHaircutsRedeemed: Number(customer?.loyalty_redeemed ?? 0),
  });
}

export interface FreeAppointmentLoyaltyFlags {
  loyalty_free: boolean;
  loyalty_redeemed: boolean;
}

/**
 * A free appointment is not the same as a redeemed loyalty credit.
 * Birthday free haircuts set loyalty_free=true without consuming a credit, so
 * cancelling one must not refund a loyalty credit the customer still has.
 */
export function releasesLoyaltyCreditOnCancel(
  appointment: FreeAppointmentLoyaltyFlags
): boolean {
  return appointment.loyalty_redeemed === true;
}

/**
 * Refunds a loyalty credit when a booked free haircut is cancelled.
 * Only true when the appointment was paid with a loyalty credit; birthday
 * free haircuts never touch loyalty_redeemed.
 */
export async function releaseLoyaltyCreditForAppointment(
  loyaltyRedeemed: boolean,
  phone: string
): Promise<void> {
  if (!loyaltyRedeemed) return;

  const sql = getSql();
  await sql`
    UPDATE customers
    SET loyalty_redeemed = GREATEST(0, loyalty_redeemed - 1), updated_at = NOW()
    WHERE phone = ${cleanIranPhone(phone)}
  `;
}