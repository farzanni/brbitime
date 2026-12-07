import { describe, expect, it } from "bun:test";
import {
  calculateSmsParts,
  interpolateSmsTemplate,
} from "@/lib/sms-broadcast";
import {
  sanitizeLookupToken,
  sanitizeLookupSpacedToken,
} from "@/lib/sms";
import {
  PREPACKED_SMS_TEMPLATES,
  getSmsTemplateById,
  resolveTemplateSiteFields,
} from "@/lib/sms-templates";
import { DEFAULT_SERVICES, DEFAULT_PRODUCTS, DEFAULT_EVENTS } from "@/lib/shop";

describe("SMS Part Calculation", () => {
  it("calculates Persian single-part message up to 70 chars", () => {
    const text = "سلام علی عزیز، نوبت شما با موفقیت ثبت شد.";
    const result = calculateSmsParts(text);
    expect(result.isPersian).toBe(true);
    expect(result.parts).toBe(1);
    expect(result.charsRemainingInCurrentPart).toBe(70 - text.length);
  });

  it("calculates Persian multi-part message (71+ chars)", () => {
    // 75 Persian characters
    const text = "سلام دوست عزیز، به مناسبت افتتاحیه سالن مو کات تخفیف ویژه برای شما در نظر گرفته‌ایم منتظرتان هستیم.";
    const result = calculateSmsParts(text);
    expect(result.isPersian).toBe(true);
    expect(result.parts).toBe(Math.ceil(text.length / 67));
  });

  it("calculates English single-part message up to 160 chars", () => {
    const text = "Hello your appointment is booked successfully. See you soon!";
    const result = calculateSmsParts(text);
    expect(result.isPersian).toBe(false);
    expect(result.parts).toBe(1);
    expect(result.charsRemainingInCurrentPart).toBe(160 - text.length);
  });

  it("handles empty string safely", () => {
    const result = calculateSmsParts("");
    expect(result.charCount).toBe(0);
    expect(result.parts).toBe(1);
  });
});

describe("SMS Template Interpolation", () => {
  it("replaces customer name when provided and defaults site URL to moocutt.ir", () => {
    const template = "سلام {نام} عزیز، دلتنگتیم! در {سالن} منتظرت هستیم. سایت: {سایت}";
    const output = interpolateSmsTemplate(
      template,
      { phone: "09121111111", name: "محمدرضا" },
      { shopName: "مو کات" }
    );
    expect(output).toBe("سلام محمدرضا عزیز، دلتنگتیم! در مو کات منتظرت هستیم. سایت: moocutt.ir");
  });

  it("falls back gracefully when customer name is empty", () => {
    const template = "سلام {نام} عزیز، به {سالن} خوش آمدید.";
    const output = interpolateSmsTemplate(
      template,
      { phone: "09121111111", name: "" },
      { shopName: "مو کات" }
    );
    expect(output).toBe("سلام و درود، به مو کات خوش آمدید.");
  });

  it("replaces date placeholder", () => {
    const template = "اطلاعیه مهم تاریخ {تاریخ} در {سالن}";
    const output = interpolateSmsTemplate(
      template,
      { phone: "09121111111", name: "رضا" },
      { shopName: "مو کات", persianDate: "۲۰ آبان" }
    );
    expect(output).toBe("اطلاعیه مهم تاریخ ۲۰ آبان در مو کات");
  });

  it("supports English placeholder tags {name}, {shop}, {url}", () => {
    const template = "Dear {name}, visit {shop} at {url}";
    const output = interpolateSmsTemplate(
      template,
      { phone: "09121111111", name: "Ali" },
      { shopName: "MuuCut", shopUrl: "muucut.ir" }
    );
    expect(output).toBe("Dear Ali, visit MuuCut at muucut.ir");
  });
});

describe("Kavenegar Lookup Token Sanitization", () => {
  it("strips spaces, ZWNJ, underscores, and newlines for strict tokens", () => {
    expect(sanitizeLookupToken("پنج‌شنبه ۱۵ آبان")).toBe("پنج.شنبه.۱۵.آبان");
    expect(sanitizeLookupToken("  محمد_رضا \n")).toBe("محمد.رضا");
    expect(sanitizeLookupToken("   ")).toBe("-");
  });

  it("caps spaces cleanly for token10/token20", () => {
    expect(sanitizeLookupSpacedToken("علی رضایی", 5)).toBe("علی رضایی");
    expect(sanitizeLookupSpacedToken("یک دو سه چهار پنج شش هفت", 5)).toBe(
      "یک دو سه چهار پنج شش.هفت"
    );
  });
});

describe("Prepacked SMS Templates Registry", () => {
  const mockShop = {
    name: "مو کات",
    phone: "09376802989",
    address: "تهران، خیابان ولیعصر",
    birthdayPromoText: "۵۰٪ تخفیف ویژه هفته تولد شما",
    services: DEFAULT_SERVICES,
    products: DEFAULT_PRODUCTS,
    events: DEFAULT_EVENTS,
  };

  it("only includes the 3 Kavenegar-approved patterns with unique ids", () => {
    const patternNames = PREPACKED_SMS_TEMPLATES.map((t) => t.defaultPatternName);
    expect(patternNames).toEqual([
      "moocutt-new-followup",
      "moocutt-loyal-club",
      "moocutt-style-profile",
    ]);
    expect(getSmsTemplateById("new-followup")?.recommendedFilter).toBe("new");
    expect(getSmsTemplateById("loyal-club")?.recommendedFilter).toBe("loyal");
    expect(getSmsTemplateById("style-profile")?.recommendedFilter).toBe("has_notes");
    expect(getSmsTemplateById("missing-30")).toBeUndefined();
    expect(getSmsTemplateById("non-existent-custom-template")).toBeUndefined();
  });

  it("resolves shop phone and customer name tokens cleanly for approved patterns", () => {
    const loyalTmpl = getSmsTemplateById("loyal-club")!;
    const resolved = resolveTemplateSiteFields(loyalTmpl, { shop: mockShop });
    expect(resolved.tokensWithSiteFields.token).toBe(mockShop.phone);
    expect(resolved.tokensWithSiteFields.token10).toBe("{نام}");
    expect(resolved.bodyWithSiteFields).toContain(mockShop.phone);

    const styleTmpl = getSmsTemplateById("style-profile")!;
    const resolvedStyle = resolveTemplateSiteFields(styleTmpl, { shop: mockShop });
    expect(resolvedStyle.bodyWithSiteFields).toContain("پرونده سالن مو کات");
    expect(resolvedStyle.tokensWithSiteFields.token).toBe(mockShop.phone);
  });
});
