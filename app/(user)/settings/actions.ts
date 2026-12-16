"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import {
  profileSettingsSchema,
  type UpdateProfileSettingsResult,
} from "./schema";

const text = (v: unknown) => (typeof v === "string" ? v : "");

export async function updateProfileSettings(input: {
  full_name: string;
  phone_number: string;
}): Promise<UpdateProfileSettingsResult> {
  const source = input as Record<string, unknown> | null;
  const raw = {
    full_name: text(source?.full_name),
    phone_number: text(source?.phone_number),
  };

  const parsed = profileSettingsSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      code: "INVALID_INPUT",
      message: "Please fix the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false,
      code: "NOT_AUTHENTICATED",
      message: "Your session has expired. Please sign in again.",
    };
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      phone_number: parsed.data.phone_number,
    })
    .eq("id", user.id)
    .select("id");

  if (error) {
    console.error("[settings] profile update failed", { code: error.code });
    return {
      ok: false,
      code: "UPDATE_FAILED",
      message: "We couldn't save your changes. Please try again.",
    };
  }
  if (!data || data.length === 0) {
    return {
      ok: false,
      code: "PROFILE_NOT_FOUND",
      message:
        "We couldn't find your profile. Please complete your profile first.",
    };
  }

  revalidatePath("/settings");
  return {
    ok: true,
    message: "Your profile has been updated.",
    values: parsed.data,
  };
}
