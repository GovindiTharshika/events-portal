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
  email: string;
  nic: string;
};

export function SettingsForm({
  initialFullName,
  initialPhoneNumber,
  email,
  nic,
}: Props) {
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

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      {showBanner && result.ok && (
        <p
          role="status"
          className="text-sm text-emerald-600 dark:text-emerald-400"
        >
          {result.message}
        </p>
      )}
      {showBanner && !result.ok && (
        <p role="alert" className="text-sm text-destructive">
          {result.message}{" "}
          {result.code === "NOT_AUTHENTICATED" && (
            <Link href="/auth/login" className="underline">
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
          <p id="full_name-error" className="text-sm text-destructive">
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
          maxLength={20}
          aria-invalid={!!phoneError}
          aria-describedby={phoneError ? "phone_number-error" : undefined}
        />
        {phoneError && (
          <p id="phone_number-error" className="text-sm text-destructive">
            {phoneError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email (cannot be changed)</Label>
        <Input id="email" value={email} disabled />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="nic">NIC number (cannot be changed)</Label>
        <Input
          id="nic"
          value={nic}
          placeholder="Not provided yet"
          disabled
          aria-describedby={nic ? undefined : "nic-help"}
        />
        {!nic && (
          <p id="nic-help" className="text-xs text-muted-foreground">
            Added when you register for an industry visit.
          </p>
        )}
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving..." : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
