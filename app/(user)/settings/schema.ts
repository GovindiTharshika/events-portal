import { z } from "zod";

export const PHONE_REGEX = /^\+?[0-9]{9,15}$/;
export const normalizeName = (v: string) => v.trim().replace(/\s+/g, " ");
export const normalizePhone = (v: string) => v.trim().replace(/[\s\-()]/g, "");

export const profileSettingsSchema = z.object({
  full_name: z
    .string()
    .transform(normalizeName)
    .pipe(
      z
        .string()
        .min(2, "Enter your full name (at least 2 characters).")
        .max(100, "Full name must be 100 characters or fewer."),
    ),
  phone_number: z
    .string()
    .transform(normalizePhone)
    .pipe(
      z
        .string()
        .min(1, "Phone number is required.")
        .regex(
          PHONE_REGEX,
          "Enter a valid phone number, e.g. 0771234567 or +94771234567.",
        ),
    ),
});

export type ProfileSettingsValues = z.infer<typeof profileSettingsSchema>;
export type ProfileSettingsFieldErrors = Partial<
  Record<keyof ProfileSettingsValues, string[]>
>;

export type UpdateProfileSettingsResult =
  | { ok: true; message: string; values: ProfileSettingsValues }
  | {
      ok: false;
      code:
        | "INVALID_INPUT"
        | "NOT_AUTHENTICATED"
        | "PROFILE_NOT_FOUND"
        | "UPDATE_FAILED";
      message: string;
      fieldErrors?: ProfileSettingsFieldErrors;
    };
