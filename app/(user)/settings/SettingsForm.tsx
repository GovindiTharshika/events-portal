"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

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
    <form onSubmit={handleSubmit} noValidate className="flex flex-col">
      <div className="fld">
        <label htmlFor="full_name">Full name</label>
        <input
          id="full_name"
          className="inp"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          autoComplete="name"
          maxLength={100}
          aria-invalid={!!nameError}
          aria-describedby={nameError ? "full_name-error" : undefined}
        />
        {nameError && (
          <p id="full_name-error" className="f-err">
            {nameError}
          </p>
        )}
      </div>

      <div className="fld">
        <label htmlFor="phone_number">Phone number</label>
        <input
          id="phone_number"
          className="inp tabular"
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
          <p id="phone_number-error" className="f-err">
            {phoneError}
          </p>
        ) : (
          <p id="phone_number-help" className="text-xs text-faint">
            Used by organisers to reach you about events you register for.
          </p>
        )}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-x-[18px] gap-y-3">
        <button
          type="submit"
          disabled={isPending || unchanged}
          className="btn-fill h-[46px] min-w-[160px] px-[22px]"
        >
          {isPending ? "Saving…" : "Save changes"}
        </button>
        {showBanner && result.ok && (
          <p role="status" className="animate-fade-in text-sm text-mut">
            Saved <span className="text-ok">✓</span>
          </p>
        )}
        {showBanner && !result.ok && (
          <p role="alert" className="animate-fade-in text-sm text-full">
            {result.message}{" "}
            {result.code === "NOT_AUTHENTICATED" && (
              <Link href="/auth/login" className="lnk text-sm">
                Sign in
              </Link>
            )}
          </p>
        )}
      </div>
    </form>
  );
}
