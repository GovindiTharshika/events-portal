"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";

const completeProfileSchema = z.object({
  student_id: z.string().trim().min(8, "Please enter a valid Student ID."),
  phone_number: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{8,20}$/, "Please enter a valid phone number.")
    .optional()
    .or(z.literal("")),
  academic_year: z
    .enum(["1st", "2nd", "3rd", "4th"], {
      message: "Please choose a valid academic year.",
    })
    .optional()
    .or(z.literal("")),
});

export function CompleteProfileForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [displayName, setDisplayName] = useState("Student");
  const [studentId, setStudentId] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const loadProfile = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/auth/login");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, student_id, is_admin")
        .eq("id", user.id)
        .maybeSingle();

      if (profile?.is_admin) {
        router.replace("/admin/events");
        return;
      }

      if (profile?.student_id?.trim()) {
        router.replace("/");
        return;
      }

      setDisplayName(
        profile?.full_name?.trim() ||
          user.user_metadata?.full_name ||
          user.email ||
          "Student",
      );
      setStudentId(profile?.student_id ?? "");
      setPhoneNumber(
        typeof user.user_metadata?.phone_number === "string"
          ? user.user_metadata.phone_number
          : "",
      );
      setAcademicYear(
        typeof user.user_metadata?.academic_year === "string"
          ? user.user_metadata.academic_year
          : "",
      );
      setIsFetching(false);
    };

    loadProfile();
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const sliitIdRegex = /^(IT|BM|EN|SH)\d{8}$/i;
    if (!sliitIdRegex.test(studentId.trim())) {
      setError("Invalid SLIIT ID format. Example: IT21000000");
      return;
    }

    const parsed = completeProfileSchema.safeParse({
      student_id: studentId,
      phone_number: phoneNumber,
      academic_year: academicYear,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid profile details.");
      return;
    }

    setIsLoading(true);
    const supabase = createClient();

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/auth/login");
        return;
      }

      const { data: existingProfile, error: existingProfileError } =
        await supabase
          .from("profiles")
          .select("id, is_admin")
          .eq("id", user.id)
          .maybeSingle();

      if (existingProfileError) throw existingProfileError;

      if (existingProfile) {
        const { error: updateError } = await supabase
          .from("profiles")
          .update({ student_id: parsed.data.student_id })
          .eq("id", user.id)
          .select("id")
          .single();

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from("profiles")
          .insert({
            id: user.id,
            email: user.email ?? null,
            full_name:
              (typeof user.user_metadata?.full_name === "string" &&
                user.user_metadata.full_name) ||
              null,
            student_id: parsed.data.student_id,
            is_admin: false,
          })
          .select("id")
          .single();

        if (insertError) throw insertError;
      }

      const { error: metadataError } = await supabase.auth.updateUser({
        data: {
          phone_number: parsed.data.phone_number || null,
          academic_year: parsed.data.academic_year || null,
        },
      });

      if (metadataError) {
        console.error("Failed to update user metadata:", metadataError);
      }

      window.location.href = "/";
    } catch (submitError: unknown) {
      const message = (() => {
        if (submitError && typeof submitError === "object") {
          const maybeError = submitError as {
            message?: string;
            details?: string;
            hint?: string;
            code?: string;
          };

          if (maybeError.code === "23505") {
            return "This Student ID is already linked to another account. Contact the SESC team if it's yours.";
          }

          if (maybeError.message) {
            const context = [
              maybeError.details,
              maybeError.hint,
              maybeError.code,
            ]
              .filter(Boolean)
              .join(" | ");
            return context
              ? `${maybeError.message} (${context})`
              : maybeError.message;
          }
        }

        return submitError instanceof Error
          ? submitError.message
          : "An error occurred";
      })();
      const normalizedMessage = message.toLowerCase();

      if (normalizedMessage.includes("duplicate key")) {
        setError("This Student ID is already in use. Please contact support.");
      } else if (
        normalizedMessage.includes("column") ||
        normalizedMessage.includes("on_conflict") ||
        normalizedMessage.includes("schema")
      ) {
        setError(
          "Database schema mismatch detected for profiles table. Please run the migration SQL shared by the developer.",
        );
      } else {
        setError(message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const years = [
    { value: "1st", label: "1" },
    { value: "2nd", label: "2" },
    { value: "3rd", label: "3" },
    { value: "4th", label: "4" },
  ];

  return (
    <div
      className={cn(
        "w-full animate-pop rounded-[28px] bg-white p-7 shadow-[0_8px_32px_-16px_rgba(17,19,34,.15)] md:p-9",
        className,
      )}
      {...props}
    >
      <div className="mb-6 flex gap-1.5" aria-hidden="true">
        <span className="h-1 flex-1 rounded-full bg-seat-ok" />
        <span className="h-1 flex-1 overflow-hidden rounded-full bg-line">
          <span className="block h-1 animate-grow bg-brand" />
        </span>
      </div>

      <h1 className="text-[30px] font-extrabold leading-tight tracking-[-0.04em] text-brand-ink md:text-[34px]">
        Your details
      </h1>
      <p className="mt-1.5 text-[15px] text-muted-foreground">
        {isFetching
          ? "Loading your account…"
          : `Welcome, ${displayName}. Add your student ID to continue.`}
      </p>
      {!isFetching && (
        <p className="mt-1 text-sm text-muted-foreground">
          Wrong account?{" "}
          <button
            type="button"
            onClick={async () => {
              await createClient().auth.signOut();
              router.push("/auth/login");
              router.refresh();
            }}
            className="font-semibold text-brand underline-offset-4 hover:underline"
          >
            Sign out
          </button>
        </p>
      )}

      {isFetching ? (
        <div className="mt-6 flex flex-col gap-4" aria-busy="true">
          <div className="skeleton h-12 rounded-xl" />
          <div className="skeleton h-12 rounded-xl" />
          <div className="skeleton h-12 rounded-full" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5">
          <div className="grid gap-2">
            <Label htmlFor="student-id">Student ID</Label>
            <Input
              id="student-id"
              placeholder="IT22XXXXXX"
              required
              autoCapitalize="characters"
              className="tabular uppercase placeholder:normal-case"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
            />
          </div>

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-semibold">
              Academic year{" "}
              <span className="font-normal text-subtle">optional</span>
            </legend>
            <div className="grid grid-cols-4 gap-2">
              {years.map((y) => {
                const active = academicYear === y.value;
                return (
                  <label
                    key={y.value}
                    className={cn(
                      "press flex h-12 cursor-pointer items-center justify-center rounded-xl border text-[15px] font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                      active
                        ? "border-2 border-brand bg-brand-tint text-brand"
                        : "border-input text-brand-ink hover:border-brand-ink",
                    )}
                  >
                    <input
                      type="radio"
                      name="academic-year"
                      value={y.value}
                      checked={active}
                      onChange={() => setAcademicYear(y.value)}
                      onClick={() => active && setAcademicYear("")}
                      className="sr-only"
                    />
                    Year {y.label}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-2">
            <Label htmlFor="phone-number">
              Phone <span className="font-normal text-subtle">optional</span>
            </Label>
            <Input
              id="phone-number"
              type="tel"
              inputMode="tel"
              placeholder="07XXXXXXXX"
              className="tabular"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-[#FDECEC] px-3.5 py-2.5 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
            {isLoading ? "Saving…" : "Continue"}
          </Button>
        </form>
      )}
    </div>
  );
}
