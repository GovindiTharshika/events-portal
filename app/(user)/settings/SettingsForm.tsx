"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateProfileSettings } from "./actions";
import type { UpdateProfileSettingsResult } from "./schema";

type Props = {
  initialFullName: string;
  initialPhoneNumber: string;
};

export function SettingsForm({ initialFullName, initialPhoneNumber }: Props) {
  const [isPending, startTransition] = useTransition();
  const [fullName, setFullName] = useState(initialFullName);
  const [phoneNumber, setPhoneNumber] = useState(initialPhoneNumber);
  const [result, setResult] = useState<UpdateProfileSettingsResult | null>(
    null,
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setResult(null);
    startTransition(async () => {
      const r = await updateProfileSettings({
        full_name: fullName,
        phone_number: phoneNumber,
      });
      setResult(r);
      if (r.ok) {
        setFullName(r.values.full_name);
        setPhoneNumber(r.values.phone_number);
      }
    });
  };

  const fieldErrors = result && !result.ok ? result.fieldErrors : undefined;
  const nameError = fieldErrors?.full_name?.[0];
  const phoneError = fieldErrors?.phone_number?.[0];
  const showBanner = result && (result.ok || result.code !== "INVALID_INPUT");
  const unchanged =
    fullName.trim() === initialFullName.trim() &&
    phoneNumber.trim() === initialPhoneNumber.trim() &&
    !result;

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {showBanner && result.ok && (
        <p
          role="status"
          className="animate-pop rounded-2xl bg-[#E9F5EC] px-4 py-3 text-sm font-semibold text-seat-ok"
        >
          {result.message}
        </p>
      )}
      {showBanner && !result.ok && (
        <p
          role="alert"
          className="animate-pop rounded-2xl bg-[#FDECEC] px-4 py-3 text-sm font-medium text-[#8A1C1C]"
        >
          {result.message}{" "}
          {result.code === "NOT_AUTHENTICATED" && (
            <Link href="/auth/login" className="font-semibold underline">
              Sign in
            </Link>
          )}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="full_name">Full name</Label>
        <Input
          id="full_name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          autoComplete="name"
          maxLength={100}
          aria-invalid={!!nameError}
          aria-describedby={nameError ? "full_name-error" : undefined}
        />
        {nameError && (
          <p id="full_name-error" className="text-sm font-medium text-destructive">
            {nameError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="phone_number">Phone number</Label>
        <Input
          id="phone_number"
          type="tel"
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
          autoComplete="tel"
          inputMode="tel"
          placeholder="07XXXXXXXX"
          maxLength={20}
          aria-invalid={!!phoneError}
          aria-describedby={phoneError ? "phone_number-error" : "phone_number-help"}
        />
        {phoneError ? (
          <p id="phone_number-error" className="text-sm font-medium text-destructive">
            {phoneError}
          </p>
        ) : (
          <p id="phone_number-help" className="text-[13px] text-subtle">
            Used by organisers to reach you about events you register for.
          </p>
        )}
      </div>

      <Button
        type="submit"
        size="lg"
        disabled={isPending || unchanged}
        className="mt-1 w-full sm:w-auto sm:self-end"
      >
        {isPending ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}
