"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

import { createClient } from "@/lib/supabase/client";

export function SignOutButton() {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const signOut = async () => {
    setIsSigningOut(true);
    await createClient().auth.signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={isSigningOut}
      className="press inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-input bg-white text-[15px] font-semibold text-destructive disabled:opacity-60"
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      {isSigningOut ? "Signing out…" : "Sign out"}
    </button>
  );
}
