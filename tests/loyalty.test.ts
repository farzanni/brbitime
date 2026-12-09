import { describe, expect, it } from "bun:test";
import {
  calculateLoyalty,
  releasesLoyaltyCreditOnCancel,
  resolveBookingLoyalty,
  type LoyaltyTier,
} from "../lib/loyalty";

describe("calculateLoyalty", () => {
  it("tracks progress toward the first free haircut", () => {
    expect(calculateLoyalty({ completedHaircuts: 0, freeHaircutsRedeemed: 0 })).toMatchObject({
      completedHaircuts: 0,
      freeHaircutsEarned: 0,
      creditsRemaining: 0,
      haircutsUntilFree: 5,
      tier: "new",
      hasFreeHaircut: false,
    });

    expect(
      calculateLoyalty({ completedHaircuts: 4, freeHaircutsRedeemed: 0 })
    ).toMatchObject({
      freeHaircutsEarned: 0,
      creditsRemaining: 0,
      haircutsUntilFree: 1,
      tier: "new",
    });
  });

  it("grants one credit per 5 completed paid haircuts", () => {
    const status = calculateLoyalty({ completedHaircuts: 5, freeHaircutsRedeemed: 0 });
    expect(status.freeHaircutsEarned).toBe(1);
    expect(status.creditsRemaining).toBe(1);
    expect(status.haircutsUntilFree).toBe(0);
    expect(status.hasFreeHaircut).toBe(true);
    expect(status.tier).toBe("member");
  });

  it("does not let a free haircut fund the next free haircut", () => {
    const status = calculateLoyalty({ completedHaircuts: 5, freeHaircutsRedeemed: 1 });
    expect(status.freeHaircutsEarned).toBe(1);
    expect(status.creditsRemaining).toBe(0);
    expect(status.haircutsUntilFree).toBe(5);
  });

  it("accumulates multiple credits and higher tiers", () => {
    const vip = calculateLoyalty({ completedHaircuts: 10, freeHaircutsRedeemed: 1 });
    expect(vip.freeHaircutsEarned).toBe(2);
    expect(vip.creditsRemaining).toBe(1);
    expect(vip.tier).toBe("vip");

    const elite = calculateLoyalty({ completedHaircuts: 15, freeHaircutsRedeemed: 1 });
    expect(elite.freeHaircutsEarned).toBe(3);
    expect(elite.creditsRemaining).toBe(2);
    expect(elite.tier).toBe("elite");
  });

  it("never reports negative credits", () => {
    const status = calculateLoyalty({ completedHaircuts: 3, freeHaircutsRedeemed: 2 });
    expect(status.creditsRemaining).toBe(0);
    expect(status.haircutsUntilFree).toBe(2);
  });

  it("labels tiers deterministically", () => {
    const tiers: Array<[number, LoyaltyTier]> = [
      [0, "new"],
      [4, "new"],
      [5, "member"],
      [9, "member"],
      [10, "vip"],
      [14, "vip"],
      [15, "elite"],
    ];
    for (const [completed, tier] of tiers) {
      expect(calculateLoyalty({ completedHaircuts: completed, freeHaircutsRedeemed: 0 }).tier).toBe(tier);
    }
  });
});

describe("resolveBookingLoyalty", () => {
  it("never makes a non-haircut service free", () => {
    expect(
      resolveBookingLoyalty({ service: "beard", birthdayToday: false, creditsRemaining: 2 })
    ).toEqual({ free: false, redeemLoyaltyCredit: false });
  });

  it("redeems a loyalty credit on a paid haircut when one is available", () => {
    expect(
      resolveBookingLoyalty({ service: "haircut", birthdayToday: false, creditsRemaining: 1 })
    ).toEqual({ free: true, redeemLoyaltyCredit: true });
  });

  it("prioritizes the exact-birthday free haircut without consuming a credit", () => {
    expect(
      resolveBookingLoyalty({ service: "haircut", birthdayToday: true, creditsRemaining: 1 })
    ).toEqual({ free: true, redeemLoyaltyCredit: false });
  });

  it("charges a haircut when no credit or birthday benefit applies", () => {
    expect(
      resolveBookingLoyalty({ service: "haircut", birthdayToday: false, creditsRemaining: 0 })
    ).toEqual({ free: false, redeemLoyaltyCredit: false });
  });
});

describe("loyalty cancellation refunds", () => {
  it("does not refund a loyalty credit when a birthday-free appointment is cancelled", () => {
    expect(
      releasesLoyaltyCreditOnCancel({ loyalty_free: true, loyalty_redeemed: false })
    ).toBe(false);
  });

  it("refunds a loyalty credit when a loyalty-free appointment is cancelled", () => {
    expect(
      releasesLoyaltyCreditOnCancel({ loyalty_free: true, loyalty_redeemed: true })
    ).toBe(true);
  });

  it("does nothing for a paid appointment", () => {
    expect(
      releasesLoyaltyCreditOnCancel({ loyalty_free: false, loyalty_redeemed: false })
    ).toBe(false);
  });
});