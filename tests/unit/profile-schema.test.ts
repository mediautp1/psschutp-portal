import { describe, expect, it } from "vitest";
import { profileFormSchema } from "@/lib/validation/profile";

const valid = {
  full_name: "Ahmad bin Ali",
  student_id: "22001234",
  programme: "Mechanical Engineering",
  year_of_study: "2",
  phone: "012-345 6789",
  show_phone: true,
  emergency_name: "Siti binti Abu",
  emergency_phone: "019-876 5432",
  pdpa_consent: true,
};

describe("profileFormSchema", () => {
  it("accepts a complete onboarding form", () => {
    expect(profileFormSchema(true).safeParse(valid).success).toBe(true);
  });

  it("requires PDPA consent only for onboarding", () => {
    const noConsent = { ...valid, pdpa_consent: false };
    expect(profileFormSchema(true).safeParse(noConsent).success).toBe(false);
    expect(profileFormSchema(false).safeParse(noConsent).success).toBe(true);
  });

  it("rejects invalid phone numbers and years", () => {
    expect(profileFormSchema(true).safeParse({ ...valid, phone: "12345" }).success).toBe(false);
    expect(profileFormSchema(true).safeParse({ ...valid, year_of_study: "9" }).success).toBe(false);
    expect(profileFormSchema(true).safeParse({ ...valid, student_id: "22 001" }).success).toBe(
      false,
    );
  });
});
